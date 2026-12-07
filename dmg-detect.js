/*! dmg-detect.js - Game Boy DMG cartridge detector (research prototype).
 * Public API: DMGDetect.detectCartridge(imageData, options) -> result   (see README / docs/API.md)
 * Contains code from Need4INK/dmg-collection (index.html: CORE section and makeFit/CART_REF), unchanged except where marked [new].
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DMGDetect = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
// ==== Core helpers + detectCore: verbatim from Need4INK/dmg-collection index.html (CORE START..END) ====
// CORE START
function boxBlur(a,w,h,r){const t=new Float32Array(a.length),n=2*r+1;
 for(let y=0;y<h;y++){const o=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[o+Math.min(w-1,Math.max(0,x))];
  for(let x=0;x<w;x++){t[o+x]=s/n;s+=a[o+Math.min(w-1,x+r+1)]-a[o+Math.max(0,x-r)];}}
 for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];
  for(let y=0;y<h;y++){a[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}}
function otsu(D){let mx=0;for(const v of D)if(v>mx)mx=v;if(mx<=0)return 0;const H=new Float64Array(256);
 for(const v of D)H[Math.min(255,(v/mx*255)|0)]++;const N=D.length;let sum=0;for(let i=0;i<256;i++)sum+=i*H[i];
 let sB=0,wB=0,best=-1,th=0;for(let i=0;i<256;i++){wB+=H[i];if(!wB)continue;const wF=N-wB;if(!wF)break;sB+=i*H[i];
  const v=wB*wF*(sB/wB-(sum-sB)/wF)**2;if(v>best){best=v;th=i;}}return (th+1)/255*mx;}
function morph(m,w,h,dil){const o=new Uint8Array(m.length);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=m[y*w+x];let v=c;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const yy=y+dy,xx=x+dx;const p=(yy<0||yy>=h||xx<0||xx>=w)?c:m[yy*w+xx];if(dil?p:!p)v=dil?1:0;}
 o[y*w+x]=v;}return o;}
function largest(m,w,h){const lab=new Int32Array(m.length),st=new Int32Array(m.length);let best=0,bestL=0,L=0;
 for(let i=0;i<m.length;i++){if(!m[i]||lab[i])continue;L++;let sp=0,n=0;st[sp++]=i;lab[i]=L;
  while(sp){const p=st[--sp];n++;const x=p%w,y=(p/w)|0;
   if(x>0&&m[p-1]&&!lab[p-1]){lab[p-1]=L;st[sp++]=p-1}
   if(x<w-1&&m[p+1]&&!lab[p+1]){lab[p+1]=L;st[sp++]=p+1}
   if(y>0&&m[p-w]&&!lab[p-w]){lab[p-w]=L;st[sp++]=p-w}
   if(y<h-1&&m[p+w]&&!lab[p+w]){lab[p+w]=L;st[sp++]=p+w}}
  if(n>best){best=n;bestL=L}}return {lab,L:bestL,area:best};}
function hull(P){P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];
 for(const p of P){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
 for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
 lo.pop();up.pop();return lo.concat(up);}
function area4(a,b,c,d){return Math.abs(a[0]*b[1]-b[0]*a[1]+b[0]*c[1]-c[0]*b[1]+c[0]*d[1]-d[0]*c[1]+d[0]*a[1]-a[0]*d[1])/2}
function order(Q){const cx=Q.reduce((s,p)=>s+p[0],0)/4,cy=Q.reduce((s,p)=>s+p[1],0)/4;
 Q=Q.slice().sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
 let s=0,m=Infinity;Q.forEach((p,i)=>{if(p[0]+p[1]<m){m=p[0]+p[1];s=i}});return Q.slice(s).concat(Q.slice(0,s));}
function refine(Q,P){const lines=[];
 for(let k=0;k<4;k++){const a=Q[k],b=Q[(k+1)%4];let ux=b[0]-a[0],uy=b[1]-a[1];const L=Math.hypot(ux,uy);ux/=L;uy/=L;
  let ln={px:a[0],py:a[1],ux,uy};
  for(let it=0;it<3;it++){const tol=it?Math.max(1.5,L*.015):Math.max(3,L*.05);let n=0,mx=0,my=0;const S=[];
   for(const p of P){const t=(p[0]-a[0])*ux+(p[1]-a[1])*uy;if(t<L*.15||t>L*.85)continue;
    const dd=Math.abs(-(p[0]-ln.px)*ln.uy+(p[1]-ln.py)*ln.ux);if(dd<=tol){S.push(p);mx+=p[0];my+=p[1];n++}}
   if(n<6)break;mx/=n;my/=n;let sxx=0,sxy=0,syy=0;for(const p of S){const dx=p[0]-mx,dy=p[1]-my;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy}
   const th=.5*Math.atan2(2*sxy,sxx-syy);let vx=Math.cos(th),vy=Math.sin(th);if(vx*ux+vy*uy<0){vx=-vx;vy=-vy}
   ln={px:mx,py:my,ux:vx,uy:vy};}
  lines.push(ln);}
 const diag=Math.hypot(Q[0][0]-Q[2][0],Q[0][1]-Q[2][1]);
 return Q.map((q,k)=>{const l1=lines[(k+3)%4],l2=lines[k];const cr=l1.ux*l2.uy-l1.uy*l2.ux;if(Math.abs(cr)<1e-6)return q;
  const t=((l2.px-l1.px)*l2.uy-(l2.py-l1.py)*l2.ux)/cr;const p=[l1.px+t*l1.ux,l1.py+t*l1.uy];
  return Math.hypot(p[0]-q[0],p[1]-q[1])>diag*.1?q:p;});}
function detectCore(d,w,h){const N=w*h,R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N);
 for(let i=0;i<N;i++){R[i]=d[i*4];G[i]=d[i*4+1];B[i]=d[i*4+2]}
 const br=Math.max(1,Math.round(Math.min(w,h)/150));boxBlur(R,w,h,br);boxBlur(G,w,h,br);boxBlur(B,w,h,br);
 const m=Math.max(2,Math.round(Math.min(w,h)*.03)),rs=[],gs=[],bs=[];
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)if(x<m||y<m||x>=w-m||y>=h-m){const i=y*w+x;rs.push(R[i]);gs.push(G[i]);bs.push(B[i])}
 const med=a=>{a.sort((p,q)=>p-q);return a[a.length>>1]};const r0=med(rs),g0=med(gs),b0=med(bs);
 const D=new Float32Array(N);for(let i=0;i<N;i++)D[i]=Math.hypot(R[i]-r0,G[i]-g0,B[i]-b0);
 const th=Math.max(18,otsu(D));let M=new Uint8Array(N);for(let i=0;i<N;i++)M[i]=D[i]>th?1:0;
 M=morph(morph(M,w,h,1),w,h,0);M=morph(morph(M,w,h,0),w,h,1);
 const c=largest(M,w,h);if(c.area<N*.03||c.area>N*.97)return null;
 const P=[];for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(c.lab[y*w+x]===c.L){if(a<0)a=x;b=x}if(a>=0){P.push([a,y]);if(b!==a)P.push([b,y])}}
 for(let x=0;x<w;x++){let a=-1,b=-1;for(let y=0;y<h;y++)if(c.lab[y*w+x]===c.L){if(a<0)a=y;b=y}if(a>=0){P.push([x,a]);if(b!==a)P.push([x,b])}}
 let Hl=hull(P);if(Hl.length<4)return null;if(Hl.length>60){const s=[];for(let i=0;i<60;i++)s.push(Hl[Math.floor(i*Hl.length/60)]);Hl=s}
 let best=0,Q=null;const n=Hl.length;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++)for(let l=k+1;l<n;l++){const A=area4(Hl[i],Hl[j],Hl[k],Hl[l]);if(A>best){best=A;Q=[Hl[i],Hl[j],Hl[k],Hl[l]]}}
 if(!Q||best<N*.02)return null;const F=refine(order(Q),P);
 const cx=F.reduce((a,p)=>a+p[0],0)/4,cy=F.reduce((a,p)=>a+p[1],0)/4;
 const inC=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<w&&y<h&&c.lab[y*w+x]===c.L};
 const sc=F.map(p=>{let k=0,n=0;for(const f of [.05,.065,.08])for(const o of [-.02,0,.02]){
   const x=p[0]+(cx-p[0])*f+(cy-p[1])*o,y=p[1]+(cy-p[1])*f-(cx-p[0])*o;n++;if(inC(x,y))k++}return k/n});
 const lo=sc.indexOf(Math.min(...sc)),rest=sc.filter((v,i)=>i!==lo);
 const cut=sc[lo]<.5&&Math.min(...rest)>.75?lo:-1;return {q:F,cut};}
function homog(s,d){const A=[],B=[];
 for(let i=0;i<4;i++){const [x,y]=s[i],[u,v]=d[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);B.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);B.push(v)}
 for(let c=0;c<8;c++){let p=c;for(let r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];[B[c],B[p]]=[B[p],B[c]];
  for(let r=0;r<8;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let k=c;k<8;k++)A[r][k]-=f*A[c][k];B[r]-=f*B[c]}}
 return B.map((b,i)=>b/A[i][i]);}
function warp(s,sw,sh,Q,W,Hh,out,fast){const H=homog([[0,0],[W,0],[W,Hh],[0,Hh]],Q),o=out,off=fast?[.5]:[.25,.75],n=off.length*off.length;
 for(let v=0;v<Hh;v++)for(let u=0;u<W;u++){let r=0,g=0,b=0;
  for(const oy of off)for(const ox of off){const U=u+ox,V=v+oy,z=H[6]*U+H[7]*V+1;
   let x=(H[0]*U+H[1]*V+H[2])/z-.5,y=(H[3]*U+H[4]*V+H[5])/z-.5;if(x<-1||y<-1||x>sw||y>sh){r+=24;g+=26;b+=22;continue}x=Math.max(0,Math.min(sw-1.001,x));y=Math.max(0,Math.min(sh-1.001,y));
   const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*sw+x0)*4,j=i+sw*4;
   r+=(s[i]*(1-fx)+s[i+4]*fx)*(1-fy)+(s[j]*(1-fx)+s[j+4]*fx)*fy;
   g+=(s[i+1]*(1-fx)+s[i+5]*fx)*(1-fy)+(s[j+1]*(1-fx)+s[j+5]*fx)*fy;
   b+=(s[i+2]*(1-fx)+s[i+6]*fx)*(1-fy)+(s[j+2]*(1-fx)+s[j+6]*fx)*fy;}
  const k=(v*W+u)*4;o[k]=r/n;o[k+1]=g/n;o[k+2]=b/n;o[k+3]=255}}

// ==== Matcher: adapted from Need4INK/dmg-collection index.html (makeFit + CART_REF). Changes marked [new]. ====
const CART_REF={p:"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",f:"3lhuzSIkUYZQRm/HyK9fMkYeBaAUzVGGDs5/STZ0hSVeGkqwFM11hcIz8zRGHi97jo9uzQhSk8Y0IX1VIMvGTUab2srKhfAoMshHwlZFIskcopPGNCHuUl6XPScIz8ZrCM/ayryxRsietl44QB+4v1Ic5oJMHQeUWBsEpizJxk0oI8dHWBv+yW6+hxnkV2AsKCPnfBajksw6IKBaLMn+yV4aElIiJCW3njmoKsKwXzI0Ibi/MsiafjQhubm2NUbIRMX+yaaLb8dAnG7NWBvsXnCURshKxCPDJk2FJf4pt8UOUSLJTB0wdTJLkswyyEykLMl8W+aqb8dGHlCMlI5GyCIkLI1MHVlWQB/FcV4aWlDSWqgqCM8opW6+/skun2EmCM/Ed5K4/slWRW/HUhycckYenJBMHQSmUhySzOypXjgun6U8DlHwKCzJ62R0QBkoOiAGmthZbs2ettrKqjf+ySDLAL40IelwZmxhJhwl6HYazOpqPkn+yTogDXD+KSLJRh7rZF6XYSYooIUlLiJ8WxrML3tAH7bLKCMKgmJDPScoIwiOjo+FJXaTYSbmLZPG6lbMKSIkJ6vSWoQrdpNvxxTNyF8IzwOsLEzayiDLwoNMHVKAXhonq/ZU8Cg6IAWgDs6XrhTNMW/cgvAoLiJ/SUCctsuyiW7NHCWYihaj/smUjpLMQB/gpkYecKMcJZyQRMVuzTLIT5I+xhRGRptuzWqV/smSuG7N3liTxiIkC3w4x7i//qZGyIy59C5eGgOsuIg9Jy4iE0wsyVtKLiJ7YW5BhSUuIri/UMO2y1BGkswiJHWFOiAbHFgburOkOG7NvLEiyRRQ/slYG6NINJ5GyCbKm3ggy6FU6IAWOrpePSd0QIUlaL+3xUrEb8fCsEbIWBt9VSbK53wazCilmLeHGbyxhCsIz7utQB+hVPZUb8csyf/DAH2lPIRnhSUiJDFvGHk9J/p9pTwyyAG4OiDBiciv8zRsa6U8kjsiyVxEk8YuInGdLiIQXjQhKpkMe9rKSsS3xRwlmn7cgqgq+n1uzW5Bk8Y0IZuWqrRGyEwdCoIoI3WFWJgiyTLIArLMW6gqej9vx2SWpTxGHnd5NJ49J0Ye6HbmqpLMMsjFcUya/skgy6NILMl6ZyDLf0nyqBkoUhydbCIkk8Y6IN24CiiSzA=="};
function makeFit(REF,homog){
 const b64=s=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return new DataView(u.buffer)};
 const PTS=[],FLAT=[];{const d=b64(REF.p);for(let o=0;o<d.byteLength;o+=6){const a=d.getUint8(o+4)/255*2*Math.PI-Math.PI;PTS.push([d.getUint16(o,true)/50000-.1,d.getUint16(o+2,true)/50000-.1,Math.cos(a),Math.sin(a),d.getUint8(o+5)/255])}
  const f=b64(REF.f);for(let o=0;o<f.byteLength;o+=4)FLAT.push([f.getUint16(o,true)/50000-.1,f.getUint16(o+2,true)/50000-.1])}
 const R=1132/994;const T={};const tm=(k,t0)=>{T[k]=(T[k]||0)+Date.now()-t0};
 let UPSIDES=false,SWEEP=0,SMIN=.25,NPK=3,OFFS=[-5,0,5],SCL=1.15,STEP=.045,DIL=.025,SLVS=[180,300],NPRE=12,SQ=[1,.72],LAM=1,USEOFF=false,SLV=260;const FL=new Float32Array(FLAT.flatMap(p=>[p[0],p[1]*R]));
 // points: canonical X=u, Y=v*R (cart width = 1); n normal; w weight. Sorted strongest first, then spread out.
 const all=PTS.map(p=>({x:p[0],y:p[1]*R,nx:p[2],ny:p[3]/1,w:p[4]}));
 function subset(n){const step=all.length/n,o=[];for(let i=0;i<n;i++)o.push(all[Math.floor(i*step)]);return o}
 const shuf=all; // stored already shuffled
 const sub=n=>shuf.slice(0,n);
 function pack(ps,ow=1){const n=ps.length,a=new Float32Array(n*5);ps.forEach((p,i)=>{const out=p.x<.03||p.x>.97||p.y<.03||p.y>R-.03;a[i*5]=p.x;a[i*5+1]=p.y;a[i*5+2]=p.nx;a[i*5+3]=p.ny;a[i*5+4]=p.w*(out?ow:1)});return a}
 const P150=pack(sub(160)),P400=pack(sub(450)),P700=pack(sub(700)),PALL=pack(shuf.slice(0,1400));let OWF=+((typeof process!=='undefined'&&process.env&&process.env.OWF)||.35);const P400o=pack(sub(450),OWF),P700o=pack(sub(700),OWF),P400i=pack(sub(450),0),P700i=pack(sub(700),0);let RLOG=[],RIDGE=1,RK=+((typeof process!=='undefined'&&process.env&&process.env.RK)||2),RIMA=0,RS=+((typeof process!=='undefined'&&process.env&&process.env.RS)||.075),TMODE=(typeof process!=='undefined'&&process.env&&process.env.TMODE)||'',TS=+((typeof process!=='undefined'&&process.env&&process.env.TS)||.035),TU0=+((typeof process!=='undefined'&&process.env&&process.env.TU0)||0),TU1=+((typeof process!=='undefined'&&process.env&&process.env.TU1)||.85),SHARP=+((typeof process!=='undefined'&&process.env&&process.env.SHARP)||.8),SNAPN=+((typeof process!=='undefined'&&process.env&&process.env.SNAPN)||2),BCOST=+((typeof process!=='undefined'&&process.env&&process.env.BCOST)||1.5),INNER=false,MODE=(typeof process!=='undefined'&&process.env&&process.env.MODE)||'snap';
 function level(g,w,h,r=1){const b=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,n=0;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h){s+=g[Y*w+X];n++}}b[y*w+x]=s/n}
  const ax=new Float32Array(w*h),ay=new Float32Array(w*h),m=new Float32Array(w*h),mn=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
   const gx=(b[i-w+1]+2*b[i+1]+b[i+w+1]-b[i-w-1]-2*b[i-1]-b[i+w-1])/8,gy=(b[i+w-1]+2*b[i+w]+b[i+w+1]-b[i-w-1]-2*b[i-w]-b[i-w+1])/8;
   ax[i]=gx;ay[i]=gy;m[i]=Math.hypot(gx,gy)}
  const smp=[];for(let i=0;i<m.length;i+=7)smp.push(m[i]);smp.sort((a,b)=>a-b);const k=smp[(smp.length*.9)|0]+.5;
  for(let i=0;i<m.length;i++){const d=m[i]+k;ax[i]/=d;ay[i]/=d;mn[i]=m[i]/d}
  return {w,h,ax,ay,mn,g}}
 // resample to a fixed working size (longest side WS) so the search grid and pyramid never depend on the photo's size
 function rs(g,w,h,W,H){const o=new Float32Array(W*H),fx=w/W,fy=h/H;for(let y=0;y<H;y++){const sy=Math.min(h-1.001,Math.max(0,(y+.5)*fy-.5)),y0=sy|0,ty=sy-y0;
   for(let x=0;x<W;x++){const sx=Math.min(w-1.001,Math.max(0,(x+.5)*fx-.5)),x0=sx|0,tx=sx-x0,i=y0*w+x0;o[y*W+x]=(g[i]*(1-tx)+g[i+1]*tx)*(1-ty)+(g[i+w]*(1-tx)+g[i+w+1]*tx)*ty}}return o}
 function prep(g,w,h,WS=1024){const k=WS/Math.max(w,h);const W=Math.round(w*k),H=Math.round(h*k);const L=prep0(rs(g,w,h,W,H),W,H);L.k=k;return L}
 function prep0(g,w,h){const L=[level(g,w,h)];let G=g,W=w,H=h;
  while(Math.max(W,H)>180){const W2=W>>1,H2=H>>1,o=new Float32Array(W2*H2);
   for(let y=0;y<H2;y++)for(let x=0;x<W2;x++){const i=2*y*W+2*x;o[y*W2+x]=(G[i]+G[i+1]+G[i+W]+G[i+W+1])/4}
   G=o;W=W2;H=H2;L.push(level(G,W,H))}
  return L}
 function coarse(L,r){const i=L.findIndex(l=>Math.max(l.w,l.h)<=260);const l=L[i];return {l:Object.assign(level(l.g,l.w,l.h,r),{}),sc:2**i}}
 // value of one point at pixel (x,y) with normal (nx,ny)
 function samp(l,x,y,nx,ny){if(x<1||y<1||x>=l.w-2||y>=l.h-2)return 0;const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*l.w+x0,w=l.w;
  const gx=(l.ax[i]*(1-fx)+l.ax[i+1]*fx)*(1-fy)+(l.ax[i+w]*(1-fx)+l.ax[i+w+1]*fx)*fy,gy=(l.ay[i]*(1-fx)+l.ay[i+1]*fx)*(1-fy)+(l.ay[i+w]*(1-fx)+l.ay[i+w+1]*fx)*fy;
  return Math.abs(gx*nx+gy*ny)}
 function mag(l,x,y){if(x<0||y<0||x>=l.w-1||y>=l.h-1)return .5;const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*l.w+x0,w=l.w;
  return (l.mn[i]*(1-fx)+l.mn[i+1]*fx)*(1-fy)+(l.mn[i+w]*(1-fx)+l.mn[i+w+1]*fx)*fy}
 const OFF=.03;
 function pv(l,x,y,nx,ny,d){return USEOFF?samp(l,x,y,nx,ny)-.5*(mag(l,x+nx*d,y+ny*d)+mag(l,x-nx*d,y-ny*d)):samp(l,x,y,nx,ny)}
 // similarity pose score (coarse search): cart width s px, angle a, top-left corner at (tx,ty) — centre-based
 function simScore(l,P,cx,cy,s,ca,sa){let v=0,W=0;const n=P.length/5;
  for(let i=0;i<n;i++){const X=P[i*5]-.5,Y=P[i*5+1]-R/2,nx=P[i*5+2],ny=P[i*5+3],w=P[i*5+4];
   const x=cx+s*(ca*X-sa*Y),y=cy+s*(sa*X+ca*Y);v+=w*pv(l,x,y,ca*nx-sa*ny,sa*nx+ca*ny,Math.max(1.2,s*OFF));W+=w}
  let f=0;const m=FL.length/2;for(let i=0;i<m;i++){const X=FL[i*2]-.5,Y=FL[i*2+1]-R/2;f+=mag(l,cx+s*(ca*X-sa*Y),cy+s*(sa*X+ca*Y))}
  return v/W-LAM*f/m}
 function quadScore(l,P,Q,sc){const H=homog([[0,0],[1,0],[1,R],[0,R]],Q.map(q=>[q[0]*sc,q[1]*sc]));let v=0,W=0;const n=P.length/5,e=.004;
  for(let i=0;i<n;i++){const X=P[i*5],Y=P[i*5+1],nx=P[i*5+2],ny=P[i*5+3],w=P[i*5+4];
   const z=H[6]*X+H[7]*Y+1,x=(H[0]*X+H[1]*Y+H[2])/z,y=(H[3]*X+H[4]*Y+H[5])/z;
   const X2=X-ny*e,Y2=Y+nx*e,z2=H[6]*X2+H[7]*Y2+1,tx=(H[0]*X2+H[1]*Y2+H[2])/z2-x,ty=(H[3]*X2+H[4]*Y2+H[5])/z2-y,tl=Math.hypot(tx,ty)||1;
   v+=w*pv(l,x,y,ty/tl,-tx/tl,Math.max(1.2,tl/e*OFF));W+=w}
  let f=0;const m=FL.length/2;for(let i=0;i<m;i++){const X=FL[i*2],Y=FL[i*2+1],z=H[6]*X+H[7]*Y+1;f+=mag(l,(H[0]*X+H[1]*Y+H[2])/z,(H[3]*X+H[4]*Y+H[5])/z)}
  return v/W-LAM*f/m-(RIMON&&RIMW?RIMW*rimPen(l,H):0)}
 // rim: points just inside the cart's outer edge. Their grey must match the cart's plastic (median of the plain-plastic points);
 // an outline placed on the cart's own shadow puts the rim in the dark shadow instead.
 // rim pairs: a point just inside the outer edge and one a little further in (same side, same light).
 // On the true edge both are plastic; an outline pushed onto the cart's shadow or side wall makes the outer one darker.
 const RIM=[];
 for(const d of [.012,.03,.05]){
  for(let v=.2;v<=.95;v+=.03)if(v<.38||v>.45){RIM.push(d,v*R,.09,v*R,1-d,v*R,1-.09,v*R)}
  for(let u=.08;u<=.92;u+=.03){if(u<.36||u>.64)RIM.push(u,R-d,u,R-.115);if(u<=.85&&d<.04)RIM.push(u,d,u,.045)}}
 function gat(l,x,y){x=Math.max(0,Math.min(l.w-1.001,x));y=Math.max(0,Math.min(l.h-1.001,y));const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*l.w+x0,w=l.w;
  return (l.g[i]*(1-fx)+l.g[i+1]*fx)*(1-fy)+(l.g[i+w]*(1-fx)+l.g[i+w+1]*fx)*fy}
 const hp=(l,H,X,Y)=>{const z=H[6]*X+H[7]*Y+1;return gat(l,(H[0]*X+H[1]*Y+H[2])/z,(H[3]*X+H[4]*Y+H[5])/z)};
 function rimPen(l,H){let p=0;const n=RIM.length/4;
  for(let i=0;i<n;i++){const d=hp(l,H,RIM[i*4+2],RIM[i*4+3])-hp(l,H,RIM[i*4],RIM[i*4+1]);p+=Math.min(1.5,Math.max(0,(d>0?d:-.8*d)-RT0)/50)}
  return p/n}
 let RIMW=2,RIMON=false,RIMEN=false,RT0=12;
 // Snap the outline onto the cart's face edges: going outward from plain plastic, the first strong line is the face edge
 // (then come the crease, side wall, shadow or background). Per side: many samples -> straight line fit; corners = line crossings.
 function snap(L,Q0){const l=L[0],H=homog([[0,0],[1,0],[1,R],[0,R]],Q0),st=.0015;
  const at=(u,v)=>hp(l,H,u,v*R);
  // profile from (u0,v0) stepping (du,dv) n times; returns offset (in steps) of first sustained departure from the plastic, or -1
  const first=(u0,v0,du,dv,n)=>{const p=[];for(let i=0;i<n;i++)p.push(at(u0+du*i,v0+dv*i));const ref=p.slice(0,8).sort((a,b)=>a-b)[4],dev=p.slice(0,8).map(x=>Math.abs(x-ref)).sort((a,b)=>a-b)[4];
   const T=Math.max(12,4*dev+4);
   // a real edge is a sharp step (within ~1% of the cart width); light falling off across the plastic is gradual
   const step=i=>{let m=0;for(let j=Math.max(3,i-3);j<=Math.min(n-4,i+2);j++)m=Math.max(m,Math.abs(p[j+3]-p[j-3]));return m};
   for(let i=8;i<n-3;i++)if(Math.abs(p[i]-ref)>T&&Math.abs(p[i+1]-ref)>T&&Math.abs(p[i+2]-ref)>T){if(step(i)>T*SHARP)return i;
    // gradual drift: re-base the plastic reference here and keep going outward
    }return -1};
  const fitLine=(pts)=>{ // pts [t, x]: x = a + b t, robust (2 rounds of trimmed least squares)
   let use=pts;for(let r=0;r<3;r++){const n=use.length;if(n<6)return null;let st=0,sx=0,stt=0,stx=0;for(const [t,x] of use){st+=t;sx+=x;stt+=t*t;stx+=t*x}
    const b=(n*stx-st*sx)/(n*stt-st*st||1e-9),a=(sx-b*st)/n;const res=use.map(([t,x])=>Math.abs(x-a-b*t)).sort((p,q)=>p-q),cut=Math.max(.004,res[(n*.6)|0]*2);
    const nu=use.filter(([t,x])=>Math.abs(x-a-b*t)<=cut);if(r===2||nu.length===use.length)return {a,b,n:nu.length};use=nu}return null};
  const vs=[],us=[];for(let v=.2;v<=.95;v+=.01)if(v<.38||v>.46)vs.push(v);for(let u=.08;u<=.92;u+=.01)us.push(u);
  const sides={};
  {const p=[];for(const v of vs){const i=first(.92,v,st,0,100);if(i>0)p.push([v,.92+i*st-st])}sides.R=p.length>vs.length*.5?fitLine(p):null}
  // [new] the STL shells show the lower ~60% of each side is a rounded bevel (~1.8 mm): its crease reads as the edge there.
  // Only the square upper part (v .20-.38, below the grip grooves) gives the true outline: offset-only fit, slope from the frame.
  if(UPSIDES){const off=(u0,du)=>{const p=[];for(let v=.2;v<=.381;v+=.01){const i=first(u0,v,du,0,100);if(i>0)p.push(u0+(i-1)*du)}if(p.length<10)return null;p.sort((x,y)=>x-y);const m=p[p.length>>1],q=p.filter(x=>Math.abs(x-m)<.008);return q.length>=8?{a:q.reduce((t,x)=>t+x,0)/q.length,b:0,n:q.length}:null};
   sides.R=off(.92,st);}
  {const p=[];for(const v of vs){const i=first(.08,v,-st,0,100);if(i>0)p.push([v,.08-i*st+st])}sides.L=p.length>vs.length*.5?fitLine(p):null}
  if(UPSIDES){const p=[];for(let v=.2;v<=.381;v+=.01){const i=first(.08,v,-st,0,100);if(i>0)p.push(.08-(i-1)*st)}if(p.length>=10){p.sort((x,y)=>x-y);const m=p[p.length>>1],q=p.filter(x=>Math.abs(x-m)<.008);sides.L=q.length>=8?{a:q.reduce((t,x)=>t+x,0)/q.length,b:0,n:q.length}:null}else sides.L=null}
  {const p=[],uu=us.filter(u=>u<.37||u>.63);for(const u of uu){const i=first(u,.905,0,st/R*1,110);if(i>0)p.push([u,.905+i*st/R-st/R])}sides.B=p.length>uu.length*.5?fitLine(p):null}
  if(TMODE==='left'||TMODE==='both'){ // plain strip left of the banner, above the ridges: offset only, slope from the frame
   const p=[];for(let u=.035;u<=.165;u+=.006){const i=first(u,.055,0,-st/R,140);if(i>0)p.push(.055-i*st/R+st/R)}
   if(p.length>=10){p.sort((a,b)=>a-b);const m=p[p.length>>1],q=p.filter(x=>Math.abs(x-m)<.012);sides.TL=q.length>=8?{a:q.reduce((s,x)=>s+x,0)/q.length,b:0,n:q.length}:null}else sides.TL=null;
   if(TMODE==='left')sides.T=sides.TL}
  if(TMODE!=='left'){const p=[],uu=us.filter(u=>u>TU0&&u<TU1);for(const u of uu){const i=first(u,TS,0,-st/R,140);if(i>0)p.push([u,TS-i*st/R+st/R])}sides.T=p.length>uu.length*.5?fitLine(p):null}
  // Banner anchor: the banner's top rim is a sharp line 5.9% below the cart's top edge (all 6 scans). Find it from inside the
  // banner (above the lettering) and place the top 5.9% above it; the cart's own top edge is often lost in shadow or background.
  // Banner ruler: the banner's top and bottom rims are long straight lines 10.8% apart; the top rim is 5.9% below the cart's top edge
  // (all 6 scans). Row-averaged edge strength over two column bands (lettering averages out); the rim pair fixes the top line.
  let anch=false;
  if(RIMA){const rows=[],v0=-.04,v1=.24,dv=st/R,bands=[[.26,.48],[.52,.74]],pr=bands.map(()=>[]);
   for(let v=v0;v<=v1;v+=dv)bands.forEach(([u0,u1],k)=>{let s=0,n=0;for(let u=u0;u<=u1;u+=.01){s+=Math.abs(at(u,v+dv)-at(u,v-dv));n++}pr[k].push(s/n)});
   // both bands summed; every rim pair (two peaks 10.8% ±1.5% apart); the upper of the strong pairs is the banner
   const p=pr[0].map((x,i)=>x+pr[1][i]),n=p.length,gap=Math.round(.108/dv),tol=Math.round(.015/dv),pairs=[];
   const pk=i=>i>0&&i<n-1&&p[i]>=p[i-1]&&p[i]>=p[i+1];
   for(let i=1;i<n-1;i++)if(pk(i))for(let d=-tol;d<=tol;d++){const j=i+gap+d;if(pk(j))pairs.push({sc:Math.min(p[i],p[j]),v:v0+i*dv})}
   const med=p.slice().sort((a,b)=>a-b)[n>>1],mx=Math.max(0,...pairs.map(q=>q.sc)),good=pairs.filter(q=>q.sc>=mx*.6&&q.sc>med*RK).sort((a,b)=>a.v-b.v);
   if(typeof DBG!=='undefined')DBG.push({pairs:good.map(q=>[+q.v.toFixed(3),+(q.sc/med).toFixed(1)])});
   if(good.length){const a=good[0].v-.059,at2={a,b:0,n:99};
    if(typeof DBG!=='undefined')DBG.push({ruler:[+a.toFixed(4)],direct:sides.T&&+sides.T.a.toFixed(4)});
    if(!sides.T||Math.abs((sides.T.a+sides.T.b*.5)-a)>.012){sides.T=at2;anch=true}}}
  // Notch check (top right: the top edge runs flat to u≈.91, then steps down 5.5% to the notch floor; the notch wall stands at u≈.91).
  // If the step is where the top line says it should be, the top line is confirmed.
  let notchOK=false;
  if(sides.T){const ta=u=>sides.T.a+sides.T.b*u,p=[];
   for(let u=.93;u<=.975;u+=.005){const i=first(u,ta(u)+.08,0,-st/R,70);if(i>0)p.push(ta(u)+.08-i*st/R+st/R-ta(u))}
   const w=[];for(let v=.012;v<=.04;v+=.004){const v0=ta(.88)+v,i=first(.85,v0,st,0,60);if(i>0)w.push(.85+i*st-st)}
   if(p.length>=5&&w.length>=4){p.sort((a,b)=>a-b);w.sort((a,b)=>a-b);const d=p[p.length>>1],x=w[w.length>>1];
    const xr=sides.R?sides.R.a+sides.R.b*.03:1;notchOK=Math.abs(d-.055)<.015&&Math.abs((x-.91)-(xr-1))<.02}}
  // lines in canonical (u,v): L/R: u=a+b v ; T/B: v=a+b u. Defaults = the fitted frame. A side may move 10% in and 6% out
  // (the top only out beyond 2% when the notch confirms it).
  const ok=(ln,def,inward,lim=.06)=>ln&&Math.abs(ln.b)<.08&&((ln.a+ln.b*.5)-def)*inward<=.1&&((ln.a+ln.b*.5)-def)*inward>=-lim;
  const Lx=ok(sides.L,0,1)?sides.L:{a:0,b:0},Rx=ok(sides.R,1,-1)?sides.R:{a:1,b:0},Ty=ok(sides.T,0,1,anch?.09:notchOK?.06:.02)?sides.T:{a:0,b:0},By=ok(sides.B,1,-1)?sides.B:{a:1,b:0};
  // Ridge check (scans): left side, plain plastic from the top edge down to the first ridge groove at 8%;
  // right side, the notch step comes first at 4.5%. A top placed on the banner rim (6% low) sees the first ridge ~2% below it
  // on both sides; a top placed too high sees both edges further down by the same amount. Shift the top line to match.
  let ridgeShift=0;
  if(RIDGE){
   // all edges below the current top line, per band (row-averaged profile; threshold from the plain plastic lower down)
   const edges=(u0,u1)=>{const p=[],dv=st/R;for(let v=.008;v<=.26;v+=dv){let s=0,n=0;for(let u=u0;u<=u1;u+=.008){s+=at(u,Ty.a+Ty.b*u+v);n++}p.push(s/n)}
     const q=[];for(let v=.3;v<=.6;v+=dv){let s=0,n=0;for(let u=u0;u<=u1;u+=.008){s+=at(u,Ty.a+Ty.b*u+v);n++}q.push(s/n)}
     const qd=q.map((x,i)=>i?Math.abs(x-q[i-1]):0).slice(1).sort((a,b)=>a-b),T=Math.max(8,4*qd[qd.length>>1]);
     const d=p.map((x,i)=>i?Math.abs(x-p[i-1]):0),e=[];for(let i=2;i<d.length-1;i++)if(d[i]>T&&d[i]>=d[i-1]&&d[i]>=d[i+1]&&(!e.length||.008+i*dv-e[e.length-1]>.008))e.push(.008+i*dv);return e};
   // ridge block = an edge followed by at least 3 more within the next 9% (grooves every ~3%)
   const ridgeStart=e=>{for(let k=0;k<e.length;k++){if(e.filter(x=>x>e[k]&&x<e[k]+.09).length>=3)return e[k]}return -1};
   const EL=edges(.025,.075),ER=edges(.925,.975),rL=ridgeStart(EL),rR=ridgeStart(ER);
   // scans: ridges start at 8% on both sides
   // left ridges start at 8%; on the right the notch step (4.5%) may be counted as the first groove, so it starts at 8% or ~4.5%
   const okR=rR<0||Math.abs(rR-rL)<.02||Math.abs(rL-rR-.035)<.02;
   if(rL>0&&okR){ridgeShift=rL-.08;if(Math.abs(ridgeShift)>.09||Math.abs(ridgeShift)<.02)ridgeShift=0}
   RLOG.push([+rL.toFixed(3),+rR.toFixed(3),+ridgeShift.toFixed(3)]);
   if(ridgeShift){Ty.a+=ridgeShift}}
  const cross=(V,Hl)=>{ // u=V.a+V.b v ; v=Hl.a+Hl.b u
   const u=(V.a+V.b*Hl.a)/(1-V.b*Hl.b),v=Hl.a+Hl.b*u;return [u,v]};
  const toImg=C=>C.map(([u,v])=>{const X=u,Y=v*R,z=H[6]*X+H[7]*Y+1;return [(H[0]*X+H[1]*Y+H[2])/z,(H[3]*X+H[4]*Y+H[5])/z]});
  let C=[cross(Lx,Ty),cross(Rx,Ty),cross(Rx,By),cross(Lx,By)];
  // second opinion on the top (plain strip left of the banner): when it disagrees by >1.5%, the template score decides
  if(TMODE==='both'&&sides.TL&&ok(sides.TL,0,1,notchOK?.06:.02)&&Math.abs((sides.TL.a)-(Ty.a+Ty.b*.1))>.015){
   const C2=[cross(Lx,sides.TL),cross(Rx,sides.TL),cross(Rx,By),cross(Lx,By)];
   if(judge(L,toImg(C2))>judge(L,toImg(C)))C=C2}
  if(typeof DBG!=='undefined')DBG.push({notchOK,sides:Object.fromEntries(Object.entries(sides).map(([k,v])=>[k,v&&[+v.a.toFixed(4),+v.b.toFixed(4),v.n]]))});
  return toImg(C)}
 function simQuad(cx,cy,s,a,q=1){const ca=Math.cos(a),sa=Math.sin(a);return [[0,0],[1,0],[1,R],[0,R]].map(([X,Y])=>{X-=.5;Y-=R/2;return [cx+s*(ca*X-sa*Y),cy+q*s*(sa*X+ca*Y)]})}
 // dominant edge direction (mod 90°) of the photo: the cart's sides dominate on a plain background
 // dominant straight-edge directions (mod 90°): orientation histogram weighted by local coherence (long straight edges win over wrinkles/texture)
 function dirs(l){const w=l.w,h=l.h,B=90,hist=new Float32Array(B),r=2;
  const xx=new Float32Array(w*h),yy=new Float32Array(w*h),xy=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const gx=l.ax[i],gy=l.ay[i];xx[i]=gx*gx;yy[i]=gy*gy;xy[i]=gx*gy}
  const bx=boxs(xx,w,h,r),by=boxs(yy,w,h,r),bxy=boxs(xy,w,h,r);
  for(let i=0;i<w*h;i++){const a=bx[i],b=by[i],c=bxy[i],tr=a+b;if(tr<.01)continue;const coh=Math.sqrt((a-b)**2+4*c*c)/tr;
   const g2=l.ax[i]**2+l.ay[i]**2;if(g2<.02)continue;let ang=Math.atan2(l.ay[i],l.ax[i])*180/Math.PI;ang=((ang%90)+90)%90;hist[Math.round(ang)%B]+=g2*coh**4}
  const sm=new Float32Array(B);for(let i=0;i<B;i++)for(let d=-3;d<=3;d++)sm[i]+=hist[(i+d+B)%B]*(4-Math.abs(d));
  const pk=[];for(let i=0;i<B;i++)if(sm[i]>=sm[(i+1)%B]&&sm[i]>sm[(i+B-1)%B])pk.push([sm[i],i]);pk.sort((a,b)=>b[0]-a[0]);
  return pk.slice(0,NPK).filter(p=>p[0]>pk[0][0]*.3).map(p=>p[1])}
 function boxs(a,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++){let s=0;for(let x=-r;x<=r;x++)s+=a[y*w+Math.min(w-1,Math.max(0,x))];for(let x=0;x<w;x++){t[y*w+x]=s;s+=a[y*w+Math.min(w-1,x+r+1)]-a[y*w+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];for(let y=0;y<h;y++){o[y*w+x]=s;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}return o}
 function maxf(a,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=0;for(let d=-r;d<=r;d++){const X=x+d;if(X>=0&&X<w){const v=a[y*w+X];if(v>m)m=v}}t[y*w+x]=m}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=0;for(let d=-r;d<=r;d++){const Y=y+d;if(Y>=0&&Y<h){const v=t[Y*w+x];if(v>m)m=v}}o[y*w+x]=m}return o}
 // search scoring on dilated |gx|,|gy| (tolerant to small misses) minus the flat-area term
 const S1=pack(sub(36)),S2=pack(sub(200)),F1=FL.slice(0,2*24);
 function nn(a,w,h,x,y){x=x|0;y=y|0;return x<0||y<0||x>=w||y>=h?0:a[y*w+x]}
 // similarity pose + squeeze q along the photo's vertical (camera tilted towards the cart)
 function sScore(D,P,F,cx,cy,s,ca,sa,q=1){const w=D.w,h=D.h;let v=0,W=0;const n=P.length/5,sq=s*q;
  for(let i=0;i<n;i++){const X=P[i*5]-.5,Y=P[i*5+1]-R/2,nx=P[i*5+2],ny=P[i*5+3],wt=P[i*5+4];
   const x=cx+s*(ca*X-sa*Y)+.5,y=cy+sq*(sa*X+ca*Y)+.5;if(x<0||y<0||x>=w||y>=h){W+=wt;continue}const j=(y|0)*w+(x|0);
   let mx=ca*nx-sa*ny,my=(sa*nx+ca*ny)/q;const ml=Math.hypot(mx,my);
   v+=wt*(D.dx[j]*Math.abs(mx)+D.dy[j]*Math.abs(my))/ml;W+=wt}
  let f=0;const m=F.length/2;for(let i=0;i<m;i++){const X=F[i*2]-.5,Y=F[i*2+1]-R/2,x=cx+s*(ca*X-sa*Y)+.5,y=cy+sq*(sa*X+ca*Y)+.5;f+=(x<0||y<0||x>=w||y>=h)?.3:D.mn[(y|0)*w+(x|0)]}
  return v/W-f/m}
 // precomputed rotated/squeezed template for one (angle, squeeze): unit offsets + weights for |dx|,|dy|
 function rot(P,F,a,q){const ca=Math.cos(a),sa=Math.sin(a),n=P.length/5,m=F.length/2,o=new Float32Array(n*4),fo=new Float32Array(m*2);let W=0;
  for(let i=0;i<n;i++){const X=P[i*5]-.5,Y=P[i*5+1]-R/2,nx=P[i*5+2],ny=P[i*5+3],wt=P[i*5+4];const mx=ca*nx-sa*ny,my=(sa*nx+ca*ny)/q,ml=Math.hypot(mx,my);
   o[i*4]=ca*X-sa*Y;o[i*4+1]=q*(sa*X+ca*Y);o[i*4+2]=wt*Math.abs(mx)/ml;o[i*4+3]=wt*Math.abs(my)/ml;W+=wt}
  for(let i=0;i<n;i++){o[i*4+2]/=W;o[i*4+3]/=W}
  for(let i=0;i<m;i++){const X=F[i*2]-.5,Y=F[i*2+1]-R/2;fo[i*2]=ca*X-sa*Y;fo[i*2+1]=q*(sa*X+ca*Y)}
  return {o,fo,n,m}}
 function fScore(D,T,cx,cy,s){const w=D.w,h=D.h,o=T.o,fo=T.fo,dx=D.dx,dy=D.dy,mn=D.mn;let v=0,f=0;cx+=.5;cy+=.5;
  for(let i=0;i<T.n;i++){const x=cx+s*o[i*4],y=cy+s*o[i*4+1];if(x<0||y<0||x>=w||y>=h)continue;const j=(y|0)*w+(x|0);v+=o[i*4+2]*dx[j]+o[i*4+3]*dy[j]}
  for(let i=0;i<T.m;i++){const x=cx+s*fo[i*2],y=cy+s*fo[i*2+1];f+=(x<0||y<0||x>=w||y>=h)?.3:mn[(y|0)*w+(x|0)]}
  return v-f/T.m}
 function search(L,NT=6){let T0=Date.now();const li=L.findIndex(l=>Math.max(l.w,l.h)<=SLV),l=L[li],md=Math.min(l.w,l.h);
  const ad=l.ax.map(Math.abs),bd=l.ay.map(Math.abs),DD={};
  const getD=r=>DD[r]||(DD[r]={w:l.w,h:l.h,dx:maxf(ad,l.w,l.h,r),dy:maxf(bd,l.w,l.h,r),mn:l.mn});
  const dl=dirs(L[Math.max(0,li-1)]),A=[];for(const d of dl)for(const o of OFFS)for(let q=0;q<4;q++)A.push((d+o+q*90)*Math.PI/180);
  if(SWEEP)for(let a=0;a<360;a+=SWEEP){const r=a*Math.PI/180;if(A.every(x=>Math.abs(((x-r)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)>SWEEP*Math.PI/360))A.push(r)} // [new] full sweep: the dominant edge direction may be the background's
  let c1=[],thr=-9;const RT={};const keep=c=>{c1.push(c);if(c1.length>6000){c1.sort((p,q)=>q[0]-p[0]);c1.length=1500;thr=c1[1499][0]}};
  for(let s=md*SMIN;s<=Math.max(l.w,l.h)*.9;s*=SCL){const r=Math.max(1,Math.min(6,Math.round(s*DIL))),D=getD(r),st=Math.max(1,s*STEP);
   for(const q of SQ)for(const a of A){const Tk=a+'_'+q,TT=RT[Tk]||(RT[Tk]=rot(S1,F1,a,q));
    for(let cy=s*.25*q;cy<l.h-s*.25*q;cy+=st*q)for(let cx=s*.25;cx<l.w-s*.25;cx+=st){const v=fScore(D,TT,cx,cy,s);if(v>thr)keep([v,cx,cy,s,a,r,q])}}}
  tm('s1',T0);T0=Date.now();c1.sort((p,q)=>q[0]-p[0]);c1=c1.slice(0,1500).map(c=>{const D=getD(c[5]);c[0]=sScore(D,S2,FL,c[1],c[2],c[3],Math.cos(c[4]),Math.sin(c[4]),c[6]);return c});
  c1.sort((p,q)=>q[0]-p[0]);const top=[],near=(t,c)=>Math.hypot(t[1]-c[1],t[2]-c[2])<=.25*Math.min(t[3],c[3])&&Math.abs(Math.log(t[3]/c[3]))<=.3;
  for(const c of c1){if(top.every(t=>!near(t,c)))top.push(c);if(top.length>=NT)break}
  // each place in all 4 orientations (a cart turned a quarter can look almost as good this small)
  tm('s2',T0);T0=Date.now();const out=[],sc=2**li;
  for(const t of top)for(let q=0;q<4;q++){const D=getD(t[5]);let p=[t[1],t[2],t[3],t[4]+q*Math.PI/2,t[6]];
   const f=p=>sScore(D,S2,FL,p[0],p[1],p[2],Math.cos(p[3]),Math.sin(p[3]),p[4]);let v=f(p);
   for(const k of [1,.5,.25]){let imp=true,it=0;while(imp&&it++<12){imp=false;
     for(const d of [[1,0,0,0,0],[-1,0,0,0,0],[0,1,0,0,0],[0,-1,0,0,0],[0,0,1,0,0],[0,0,-1,0,0],[0,0,0,1,0],[0,0,0,-1,0],[0,0,0,0,1],[0,0,0,0,-1]]){
      const n=[p[0]+d[0]*k*.04*p[2],p[1]+d[1]*k*.04*p[2],p[2]*(1+d[2]*k*.04),p[3]+d[3]*k*.05,Math.min(1.1,Math.max(.45,p[4]+d[4]*k*.05))];const w=f(n);if(w>v){v=w;p=n;imp=true}}}}
   out.push({v,Q:simQuad(p[0]*sc,p[1]*sc,p[2]*sc,p[3],p[4])})}
  tm('s3',T0);return out}
 // a plausible photographed cart: convex, corner angles 35°–145°, opposite sides within 2.2x, top/side ratio sane
 function sane(Q){let sg=0;for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],c=Q[(i+2)%4];const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1];
   const cr=ux*vy-uy*vx,lu=Math.hypot(ux,uy),lv=Math.hypot(vx,vy);if(lu<8||lv<8)return false;const s=Math.sign(cr);if(sg&&s!==sg)return false;sg=s;
   const ang=Math.acos(Math.max(-1,Math.min(1,-(ux*vx+uy*vy)/lu/lv)))*180/Math.PI;if(ang<35||ang>145)return false}
  const d=(i,j)=>Math.hypot(Q[i][0]-Q[j][0],Q[i][1]-Q[j][1]),t=d(0,1),b=d(3,2),l=d(0,3),r=d(1,2);
  if(Math.max(t,b)/Math.min(t,b)>2.2||Math.max(l,r)/Math.min(l,r)>2.2)return false;const as=(l+r)/(t+b);return as>.45&&as<2.6}
 function refine(L,Q,lo=150,hi=1e9,ST=null){Q=Q.map(p=>p.slice());const sz=()=>Math.hypot(Q[1][0]-Q[0][0],Q[1][1]-Q[0][1]);let best=0;
  for(let li=L.length-1;li>=0;li--){const sc=1/2**li,l=L[li],P=INNER?(li===0?P700i:P400i):RIMEN?(li===0?P700o:P400o):(li===0?PALL:P400);const md=Math.max(l.w,l.h);if(md<lo||md>hi)continue;
   const fine=Math.max(l.w,l.h)>300;LAM=fine?0:.6;USEOFF=fine;RIMON=fine&&RIMEN;
   best=quadScore(l,P,Q,sc);const steps=ST?ST(li):Math.max(l.w,l.h)<300?[.03,.015,.008]:li>=1?[.01,.005]:[.004,.002,.001];
   for(const f of steps){let imp=true,it=0;while(imp&&it++<25){imp=false;const st=f*sz();
     const cx=Q.reduce((a,p)=>a+p[0],0)/4,cy=Q.reduce((a,p)=>a+p[1],0)/4,ms=[];
     for(const d of [-1,1]){ms.push(Q.map(p=>[p[0]+d*st,p[1]]),Q.map(p=>[p[0],p[1]+d*st]));
      const k=1+d*f;ms.push(Q.map(p=>[cx+(p[0]-cx)*k,cy+(p[1]-cy)*k]));
      const a=d*f,ca=Math.cos(a),sa=Math.sin(a);ms.push(Q.map(p=>[cx+(p[0]-cx)*ca-(p[1]-cy)*sa,cy+(p[0]-cx)*sa+(p[1]-cy)*ca]));
      for(let c=0;c<4;c++)for(let ax=0;ax<2;ax++){const m=Q.map(p=>p.slice());m[c][ax]+=d*st;ms.push(m)}
      // whole side in/out along its normal (trims a side off a shadow without twisting the others)
      for(let k=0;k<4;k++){const a=Q[k],b=Q[(k+1)%4],ex=b[0]-a[0],ey=b[1]-a[1],el=Math.hypot(ex,ey)||1,nx=-ey/el*d*st,ny=ex/el*d*st,m=Q.map(p=>p.slice());
       m[k][0]+=nx;m[k][1]+=ny;m[(k+1)%4][0]+=nx;m[(k+1)%4][1]+=ny;ms.push(m)}}
     for(const m of ms){if(!sane(m))continue;const v=quadScore(l,P,m,sc);if(v>best+1e-6){best=v;Q=m;imp=true}}}}}
  return {Q,score:best}}
 // final judge: full edge set + flat areas at a mid level (sees the banner/ridges vs the arrow: orientation)
 function judge(L,Q){const li=Math.max(0,L.findIndex(l=>Math.max(l.w,l.h)<=520));const o=[LAM,USEOFF];const ro=RIMON;RIMON=false;
  LAM=0;USEOFF=true;const a=quadScore(L[li],PALL,Q,1/2**li);LAM=.6;USEOFF=false;const b=quadScore(L[li],PALL,Q,1/2**li);[LAM,USEOFF]=o;RIMON=ro;return a+b}
 function relabel(Q,k){return [0,1,2,3].map(i=>Q[(i+k)%4])}
 // turn a quad a quarter: same centre/size, corners relabelled, then the cart's aspect fixed by the short refine
 function quarter(Q,k){const c=[0,1,2,3].map(i=>Q[(i+k)%4]);if(k%2===0)return c;
  const cx=c.reduce((a,p)=>a+p[0],0)/4,cy=c.reduce((a,p)=>a+p[1],0)/4,f=[[1/R,1],[1/R,1]];
  // squeeze along the new top edge / stretch along the new side so the aspect is right again
  const ux=[(c[1][0]-c[0][0]+c[2][0]-c[3][0])/2,(c[1][1]-c[0][1]+c[2][1]-c[3][1])/2],vy=[(c[3][0]-c[0][0]+c[2][0]-c[1][0])/2,(c[3][1]-c[0][1]+c[2][1]-c[1][1])/2];
  const lu=Math.hypot(...ux),lv=Math.hypot(...vy),g=Math.sqrt(lu*lv/R),su=g/lu,sv=g*R/lv;
  return c.map(p=>{const dx=p[0]-cx,dy=p[1]-cy,a=(dx*ux[0]+dy*ux[1])/lu/lu,b=(dx*vy[0]+dy*vy[1])/lv/lv;
   return [cx+a*ux[0]*su+b*vy[0]*sv,cy+a*ux[1]*su+b*vy[1]*sv]})}
 function find(L,extra=[]){const k=L.k||1;const r=find0(L,extra.map(Q=>Q.map(p=>[p[0]*k,p[1]*k])));r.Q=r.Q.map(p=>[p[0]/k,p[1]/k]);return r}
 // two working sizes; the better-scoring fit wins (the search can miss at one grid and hit at the other)
 let WSS=((typeof process!=='undefined'&&process.env&&process.env.WSS)||'1024,832').split(',').map(Number);
 // one working size: fit, judge score (before the ridge check), then the ridge check on this result.
 // findBest = the better of the sizes; the phone runs findAt for each size in its own worker at the same time.
 function findAt(g,w,h,extra,WS){RIDGE=0;const L=prep(g,w,h,WS),r=find(L,extra),k=L.k;
  const jj=judge(L,r.Q.map(p=>[p[0]*k,p[1]*k]));RIDGE=1;RLOG=[];let Q=r.Q.map(p=>[p[0]*k,p[1]*k]);for(let i=0;i<2;i++)Q=snap(L,Q);
  return {Q:Q.map(p=>[p[0]/k,p[1]/k]),jj,rl:RLOG.slice()}}
 function findBest(g,w,h,extra=[]){let best=null;for(const WS of WSS){const r=findAt(g,w,h,extra,WS);if(!best||r.jj>best.jj)best=r}return best}
 function find0(L,extra=[]){let t0=Date.now();const cs=[];for(const lv of SLVS){SLV=lv;cs.push(...search(L,6))}tm('search',t0);t0=Date.now();
  for(const Q of extra)for(let k=0;k<4;k++)cs.push({v:0,Q:quarter(Q,k)});
  // pre-screen every start on a ~250px view, keep the best few
  const li=Math.max(0,L.findIndex(l=>Math.max(l.w,l.h)<=260)),o=[LAM,USEOFF];LAM=.6;USEOFF=false;
  for(const c of cs)c.p=quadScore(L[li],P400,c.Q,1/2**li);[LAM,USEOFF]=o;cs.sort((a,b)=>b.p-a.p);tm('pre',t0);t0=Date.now();
  let R1=cs.slice(0,NPRE).map(c=>{const r=refine(L,c.Q,150,300);r.j=judge(L,r.Q);return r});tm('low',t0);t0=Date.now();
  R1.sort((a,b)=>b.j-a.j);R1=R1.slice(0,4).map(r=>{const q=refine(L,r.Q,301,600);q.j=judge(L,q.Q);return q});
  // same outline, other corner labels (the outline can fit while the cart's top is on another side)
  for(const r of R1.slice()){for(let k=1;k<4;k++){const Q=relabel(r.Q,k),j=judge(L,Q);if(j>r.j-.08){const q=refine(L,Q,301,600);q.j=judge(L,q.Q);R1.push(q)}}}
  // always try the best two turned a quarter / half (outline re-proportioned): a near-square cart can lock on 90° off
  R1.sort((a,b)=>b.j-a.j);for(const r of R1.slice(0,2))for(let k=1;k<4;k++){const q=refine(L,quarter(r.Q,k),150,600);q.j=judge(L,q.Q);R1.push(q)}
  tm('mid',t0);t0=Date.now();
  R1.sort((a,b)=>b.j-a.j);const f=refine(L,R1[0].Q,601);f.j=judge(L,f.Q);tm('fine',t0);
  // shadow trim: same cart, same orientation; pull any side that sits on the cart's shadow or side wall back onto the plastic
  if(MODE==='snap'){t0=Date.now();let g=snap(L,f.Q);for(let k=1;k<SNAPN;k++)g=snap(L,g);tm('snap',t0);return {Q:g,score:f.score,j:f.j}}
  if(MODE==='band'){t0=Date.now();const l=L[0],w=Math.hypot(f.Q[1][0]-f.Q[0][0],f.Q[1][1]-f.Q[0][1]);let Q=f.Q.map(p=>p.slice());
   // samples of one side at inset d (cart widths), in this quad's frame
   const SIDE=[[],[],[],[]];for(let v=.2;v<=.95;v+=.02)if(v<.38||v>.46){SIDE[3].push([0,v*R,1,0]);SIDE[1].push([1,v*R,-1,0])}
   for(let u=.08;u<=.92;u+=.02){if(u<.36||u>.64)SIDE[2].push([u,R,0,-1]);if(u<=.85)SIDE[0].push([u,0,0,1])}
   const bandOf=(Q,k)=>{const H=homog([[0,0],[1,0],[1,R],[0,R]],Q);const top=k===0,ds=top?[.005,.01,.015,.02]:[.005,.01,.015,.02,.025,.03],rs=top?[.035,.04,.045]:[.07,.08,.09];
     let tot=0;for(const d of ds){let a=0,rr=0;for(const [X,Y,nx,ny] of SIDE[k]){a+=hp(l,H,X+nx*d,Y+ny*d);let r=0;for(const q of rs)r+=hp(l,H,X+nx*q,Y+ny*q);rr+=r/rs.length}tot+=Math.abs(a-rr)/SIDE[k].length}return tot/ds.length};
   for(let pass=0;pass<2;pass++)for(let k=0;k<4;k++){const a=Q[k],b=Q[(k+1)%4],ex=b[0]-a[0],ey=b[1]-a[1],el=Math.hypot(ex,ey)||1,nx=-ey/el,ny=ex/el;
    let bo=0,bv=bandOf(Q,k);for(let o=-.005;o>=-.08;o-=.005){const m=Q.map(p=>p.slice());m[k][0]+=nx*o*w;m[k][1]+=ny*o*w;m[(k+1)%4][0]+=nx*o*w;m[(k+1)%4][1]+=ny*o*w;
     if(!sane(m))continue;const v=bandOf(m,k)+BCOST*(-o*100);if(v<bv-1){bv=v;bo=o}}
    if(bo){Q[k][0]+=nx*bo*w;Q[k][1]+=ny*bo*w;Q[(k+1)%4][0]+=nx*bo*w;Q[(k+1)%4][1]+=ny*bo*w}}
   tm('band',t0);return {Q,score:f.score,j:f.j}}
  if(MODE==='inner'||MODE==='inner2'){t0=Date.now();INNER=true;
   let g=f;if(MODE==='inner2'){g=refine(L,f.Q,150,300,()=>[.04,.02,.01,.005]);}
   g=refine(L,g.Q,301,1e9,li=>li>=1?[.02,.01,.005,.0025]:[.003,.0015,.001]);INNER=false;g.j=f.j;tm('inner',t0);return g}
  if(RIMW>0){t0=Date.now();RIMEN=true;RIMON=true;LAM=0;USEOFF=true;
   const li=Math.max(0,L.findIndex(l=>Math.max(l.w,l.h)<=520)),l=L[li],sc=1/2**li,w=Math.hypot(f.Q[1][0]-f.Q[0][0],f.Q[1][1]-f.Q[0][1]);
   let Q=f.Q.map(p=>p.slice()),best=quadScore(l,P700o,Q,sc);
   // each side: try every offset along its normal (8% in .. 3% out), keep the best; twice round
   for(let pass=0;pass<2;pass++)for(let k=0;k<4;k++){const a=Q[k],b=Q[(k+1)%4],ex=b[0]-a[0],ey=b[1]-a[1],el=Math.hypot(ex,ey)||1,nx=-ey/el,ny=ex/el;
     let bo=0;for(let o=-.08;o<-.001;o+=.005){if(Math.abs(o)<1e-9)continue;const m=Q.map(p=>p.slice());m[k][0]+=nx*o*w;m[k][1]+=ny*o*w;m[(k+1)%4][0]+=nx*o*w;m[(k+1)%4][1]+=ny*o*w;
      if(!sane(m))continue;const v=quadScore(l,P700o,m,sc);if(v>best){best=v;bo=o}}
     if(bo){Q[k][0]+=nx*bo*w;Q[k][1]+=ny*bo*w;Q[(k+1)%4][0]+=nx*bo*w;Q[(k+1)%4][1]+=ny*bo*w}}
   const g=refine(L,Q,601,1e9,()=>[.004,.002,.001]);RIMEN=false;RIMON=false;g.j=f.j;tm('trim',t0);return g}
  return f}
 function simAt(L,Q){const li=L.findIndex(l=>Math.max(l.w,l.h)<=150),l=L[li],sc=2**li;const cx=Q.reduce((a,p)=>a+p[0],0)/4/sc,cy=Q.reduce((a,p)=>a+p[1],0)/4/sc;
  const a=Math.atan2(Q[1][1]-Q[0][1]+Q[2][1]-Q[3][1],Q[1][0]-Q[0][0]+Q[2][0]-Q[3][0]),s=(Math.hypot(Q[1][0]-Q[0][0],Q[1][1]-Q[0][1])+Math.hypot(Q[2][0]-Q[3][0],Q[2][1]-Q[3][1]))/2/sc;
  const ad=l.ax.map(Math.abs),bd=l.ay.map(Math.abs);let best=-9;for(const r of [1,2,3]){const D={w:l.w,h:l.h,dx:maxf(ad,l.w,l.h,r),dy:maxf(bd,l.w,l.h,r),mn:l.mn};best=Math.max(best,sScore(D,S2,FL,cx,cy,s,Math.cos(a),Math.sin(a)))}return best}
 return {setUpSides:v=>{UPSIDES=v},setRidge:v=>{RIDGE=v},snap,sane,relabel,simQuad,dirs,setMode:(m)=>{MODE=m},setSearch:(o)=>{if(o.scaleMin)SMIN=o.scaleMin;if(o.fullSweep!==undefined)SWEEP=o.fullSweep;if(o.npk)NPK=o.npk},findAt,WSS,findBest,setR:(v,t)=>{RIMW=v;if(t)RT0=t},setS:v=>{SLV=v},T,simAt,dirs,judge,quarter,lev:level,set:(l,u)=>{LAM=l;USEOFF=u},prep,coarse,search,refine,find,R,quadScore,P:{P150,P400,PALL}}}



// ==== New detection pipeline (dmg-detect) ====
// Coordinates: all public outputs are normalised to the image (x / width, y / height) unless named ...Px.
// Canonical cart frame (shared with the matcher): u = 0..1 across the face width, v = 0..R down the face, R = 1132/994
// (height / width of the face's outer frame). Corners are returned as TL, TR, BR, BL of the UPRIGHT cart
// (banner at the top, notch at the top-right; TR is the virtual corner above the notch).

const CANON = {
  R: 1132 / 994, widthMm: 57, heightMm: 65,
  // face outline in canonical units, measured from the STL shells (notch at the top right)
  outline: [[0.018,0],[0.898,0],[0.916,0.01],[0.916,0.051],[0.99,0.051],[1,0.068],[1,1.11],[0.97,1.139],[0.03,1.139],[0,1.11],[0,0.018]],
};

// ---------- small image helpers
// Block-average downscale to at most maxSide (no aliasing; the matcher is sensitive to it).
function rgbaToGrey(img, maxSide) {
  const { data, width: sw, height: sh } = img, s = Math.min(1, maxSide / Math.max(sw, sh));
  const W = Math.max(1, Math.round(sw * s)), H = Math.max(1, Math.round(sh * s)), g = new Float32Array(W * H), c = new Float32Array(W * H);
  for (let y = 0; y < sh; y++) { const yy = Math.min(H - 1, (y * s) | 0) * W; for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4, j = yy + Math.min(W - 1, (x * s) | 0); g[j] += data[i] * .3 + data[i + 1] * .59 + data[i + 2] * .11; c[j]++; } }
  for (let i = 0; i < W * H; i++) g[i] /= c[i] || 1;
  return { g, w: W, h: H, s };
}
function rgbaSmall(img, maxSide) {
  const { data, width: sw, height: sh } = img, s = Math.min(1, maxSide / Math.max(sw, sh));
  const W = Math.max(1, Math.round(sw * s)), H = Math.max(1, Math.round(sh * s)), acc = new Float32Array(W * H * 4), c = new Float32Array(W * H);
  for (let y = 0; y < sh; y++) { const yy = Math.min(H - 1, (y * s) | 0) * W; for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4, j = yy + Math.min(W - 1, (x * s) | 0); acc[j * 4] += data[i]; acc[j * 4 + 1] += data[i + 1]; acc[j * 4 + 2] += data[i + 2]; c[j]++; } }
  const o = new Uint8ClampedArray(W * H * 4);
  for (let j = 0; j < W * H; j++) { const n = c[j] || 1; o[j * 4] = acc[j * 4] / n; o[j * 4 + 1] = acc[j * 4 + 1] / n; o[j * 4 + 2] = acc[j * 4 + 2] / n; o[j * 4 + 3] = 255; }
  return { data: o, w: W, h: H, s };
}
function applyH(H, x, y) { const z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; }
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- region proposals (background independent)
// Binary mask -> connected components -> holes filled -> plausible blobs -> 4-corner outline (largest inscribed quad of the hull).
function blobsToQuads(M, w, h, src, out, opt = {}) {
  const N = w * h, lab = new Int32Array(N), st = new Int32Array(N); let L = 0;
  const minA = N * (opt.minA || .004), maxA = N * (opt.maxA || .85);
  for (let i = 0; i < N; i++) {
    if (!M[i] || lab[i]) continue; L++; let sp = 0, n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; st[sp++] = i; lab[i] = L; const pix = [];
    while (sp) { const p = st[--sp]; n++; pix.push(p); const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && M[p - 1] && !lab[p - 1]) { lab[p - 1] = L; st[sp++] = p - 1; } if (x < w - 1 && M[p + 1] && !lab[p + 1]) { lab[p + 1] = L; st[sp++] = p + 1; }
      if (y > 0 && M[p - w] && !lab[p - w]) { lab[p - w] = L; st[sp++] = p - w; } if (y < h - 1 && M[p + w] && !lab[p + w]) { lab[p + w] = L; st[sp++] = p + w; } }
    if (x1 - x0 < 6 || y1 - y0 < 6) continue;
    // fill holes inside the blob's bounding box (the label is a hole in the plastic)
    const bw = x1 - x0 + 3, bh = y1 - y0 + 3, B = new Uint8Array(bw * bh);
    for (const p of pix) B[((p / w | 0) - y0 + 1) * bw + (p % w) - x0 + 1] = 1;
    const outside = new Uint8Array(bw * bh), q = [0]; outside[0] = 1;
    while (q.length) { const p = q.pop(), x = p % bw, y = (p / bw) | 0; for (const d of [-1, 1, -bw, bw]) { const r = p + d; if (r < 0 || r >= bw * bh || (d === -1 && x === 0) || (d === 1 && x === bw - 1)) continue; if (!B[r] && !outside[r]) { outside[r] = 1; q.push(r); } } }
    let area = 0; const P = [];
    for (let y = 0; y < bh; y++) { let a = -1, b = -1; for (let x = 0; x < bw; x++) if (!outside[y * bw + x]) { area++; if (a < 0) a = x; b = x; } if (a >= 0) { P.push([a + x0 - 1, y + y0 - 1]); P.push([b + x0, y + y0 - 1]); } }
    if (area < minA || area > maxA) continue;
    let Hl = hull(P); if (Hl.length < 4) continue;
    if (Hl.length > 48) { const s = []; for (let k = 0; k < 48; k++) s.push(Hl[Math.floor(k * Hl.length / 48)]); Hl = s; }
    let best = 0, Q = null; const n4 = Hl.length;
    for (let a = 0; a < n4; a++) for (let b = a + 1; b < n4; b++) for (let c = b + 1; c < n4; c++) for (let d = c + 1; d < n4; d++) { const A = area4(Hl[a], Hl[b], Hl[c], Hl[d]); if (A > best) { best = A; Q = [Hl[a], Hl[b], Hl[c], Hl[d]]; } }
    if (!Q) continue;
    const fill = area / best; if (fill < .85 || fill > 1.2) continue;           // a cart face fills its outline quad
    const Qo = order(Q), sides = [0, 1, 2, 3].map(k => dist2(Qo[k], Qo[(k + 1) % 4]));
    const asp = (sides[1] + sides[3]) / (sides[0] + sides[2]); const ar = Math.max(asp, 1 / asp);
    if (ar > 1.9) continue;                                                    // far from 57:65 even with strong perspective
    const shapePen = Math.abs(Math.log(ar / CANON.R));
    out.push({ Q: Qo, src, area: area / N, shapePen });
  }
}
// k-means colour clusters: each cluster's blobs are proposals. The cart plastic forms one blob around the label.
function colourProposals(sm, out, dbg) {
  const { data, w, h } = sm, N = w * h, X = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; X[i * 3] = (r + g + b) / 3; X[i * 3 + 1] = (r - b) * .9; X[i * 3 + 2] = (2 * g - r - b) * .5; }
  for (const K of [3, 5, 7]) {
    // deterministic k-means++ style init on a fixed sample
    const C = []; C.push([X[0], X[1], X[2]]); const D = new Float32Array(N).fill(1e9);
    while (C.length < K) { const c = C[C.length - 1]; let bi = 0, bv = -1; for (let i = 0; i < N; i += 3) { const d = (X[i * 3] - c[0]) ** 2 + (X[i * 3 + 1] - c[1]) ** 2 + (X[i * 3 + 2] - c[2]) ** 2; if (d < D[i]) D[i] = d; if (D[i] > bv) { bv = D[i]; bi = i; } } C.push([X[bi * 3], X[bi * 3 + 1], X[bi * 3 + 2]]); }
    const A = new Uint8Array(N);
    for (let it = 0; it < 8; it++) {
      const S = C.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < N; i++) { let bk = 0, bd = 1e18; for (let k = 0; k < K; k++) { const d = (X[i * 3] - C[k][0]) ** 2 + (X[i * 3 + 1] - C[k][1]) ** 2 + (X[i * 3 + 2] - C[k][2]) ** 2; if (d < bd) { bd = d; bk = k; } } A[i] = bk; const s = S[bk]; s[0] += X[i * 3]; s[1] += X[i * 3 + 1]; s[2] += X[i * 3 + 2]; s[3]++; }
      for (let k = 0; k < K; k++) if (S[k][3]) C[k] = [S[k][0] / S[k][3], S[k][1] / S[k][3], S[k][2] / S[k][3]];
    }
    if (dbg && K === 5) dbg.clusters = { w, h, labels: A.slice(), centres: C };
    for (let k = 0; k < K; k++) {
      let M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = A[i] === k ? 1 : 0;
      M = morph(morph(M, w, h, 1), w, h, 0); M = morph(morph(M, w, h, 0), w, h, 1); // close then open
      blobsToQuads(M, w, h, 'colour', out);
    }
  }
}
// Edge-enclosed regions: strong gradients, closed, and everything not reachable from the border = objects.
function edgeProposals(sm, out, dbg) {
  const { data, w, h } = sm, N = w * h, g = new Float32Array(N);
  for (let i = 0; i < N; i++) g[i] = data[i * 4] * .3 + data[i * 4 + 1] * .59 + data[i * 4 + 2] * .11;
  const m = new Float32Array(N);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x;
    let best = 0; for (let c = 0; c < 3; c++) { const v = (j) => data[j * 4 + c];
      const gx = v(i - w + 1) + 2 * v(i + 1) + v(i + w + 1) - v(i - w - 1) - 2 * v(i - 1) - v(i + w - 1), gy = v(i + w - 1) + 2 * v(i + w) + v(i + w + 1) - v(i - w - 1) - 2 * v(i - w) - v(i - w + 1);
      best = Math.max(best, Math.hypot(gx, gy)); } m[i] = best; }
  const srt = Array.from(m).sort((a, b) => a - b);
  for (const pct of [.75, .85, .92]) {
    const th = Math.max(40, srt[(N * pct) | 0]);
    let E = new Uint8Array(N); for (let i = 0; i < N; i++) E[i] = m[i] > th ? 1 : 0;
    E = morph(E, w, h, 1);
    const R = new Uint8Array(N), q = [];
    for (let x = 0; x < w; x++) { q.push(x, (h - 1) * w + x); } for (let y = 0; y < h; y++) { q.push(y * w, y * w + w - 1); }
    for (const p of q) if (!E[p]) R[p] = 1;
    const st = q.filter(p => R[p]);
    while (st.length) { const p = st.pop(), x = p % w; for (const d of [-1, 1, -w, w]) { const r = p + d; if (r < 0 || r >= N || (d === -1 && x === 0) || (d === 1 && x === w - 1)) continue; if (!E[r] && !R[r]) { R[r] = 1; st.push(r); } } }
    const M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = R[i] ? 0 : 1;
    if (dbg && pct === .85) dbg.edges = { w, h, mask: M.slice(), edges: E.slice() };
    blobsToQuads(morph(M, w, h, 0), w, h, 'edges', out);
  }
}
// Proposals from an external mask (e.g. an AI segmentation), given as {w,h,mask:Uint8Array|Float32Array (0..1)}.
function maskProposals(mk, out) {
  const M = new Uint8Array(mk.w * mk.h); for (let i = 0; i < M.length; i++) M[i] = mk.mask[i] > .5 ? 1 : 0;
  blobsToQuads(M, mk.w, mk.h, 'mask', out, { minA: .002, maxA: .95 });
}

// ---------- physical plausibility: metric aspect of the quad under a pinhole camera (principal point = image centre)
function metricAspect(Q, w, h) {
  const Hm = homog([[0, 0], [1, 0], [1, 1], [0, 1]], Q), cx = w / 2, cy = h / 2;
  const h1 = [Hm[0], Hm[3], Hm[6]], h2 = [Hm[1], Hm[4], Hm[7]], h3 = [Hm[2], Hm[5], 1];
  // vanishing directions of the unit square's x and y axes
  const a = [h1[0] - cx * h1[2], h1[1] - cy * h1[2]], b = [h2[0] - cx * h2[2], h2[1] - cy * h2[2]];
  const t = [h3[0] - cx * h3[2], h3[1] - cy * h3[2]];
  // the unit-square homography includes translation; rescale h1,h2 relative to the plane origin (h3)
  let f2 = -(a[0] * b[0] + a[1] * b[1]) / (h1[2] * h2[2]);
  const md = Math.max(w, h);
  let fOK = isFinite(f2) && f2 > (0.4 * md) ** 2 && f2 < (5 * md) ** 2; const f = fOK ? Math.sqrt(f2) : md; // typical phone ~0.8-1.2 x long side
  const n1 = Math.sqrt((a[0] ** 2 + a[1] ** 2) / f / f + h1[2] ** 2), n2 = Math.sqrt((b[0] ** 2 + b[1] ** 2) / f / f + h2[2] ** 2);
  // [v0.2] the focal estimate from one quad is unstable near square-on views; also report the smallest aspect error over
  // plausible phone/camera focal lengths (0.5-3x the long side): "is there a camera for which this is a 57x65 face?"
  let best = Math.abs(Math.log(n2 / n1 / CANON.R)), bestF = f;
  for (let kf = .5; kf <= 3.01; kf *= 1.08) { const F_ = kf * md, m1 = Math.sqrt((a[0] ** 2 + a[1] ** 2) / F_ / F_ + h1[2] ** 2), m2 = Math.sqrt((b[0] ** 2 + b[1] ** 2) / F_ / F_ + h2[2] ** 2), e = Math.abs(Math.log(m2 / m1 / CANON.R)); if (e < best) { best = e; bestF = F_; } }
  return { aspect: n2 / n1, focal: f, focalEstimated: fOK, aspectErrMin: best, focalBest: bestF };
}

// ---------- quality measurements on a final quad (work image coords of matcher level 0)
function edgeSupport(L0, Q) {
  // fraction of samples along each outer side (away from corners/notch) with a strong gradient across the side
  const Hm = homog([[0, 0], [1, 0], [1, CANON.R], [0, CANON.R]], Q), l = L0, sides = [];
  const segs = [[[.05, 0], [.85, 0]], [[1, .12], [1, CANON.R - .05]], [[.95, CANON.R], [.05, CANON.R]], [[0, CANON.R - .05], [0, .05]]];
  for (const [a, b] of segs) { let ok = 0, n = 0;
    for (let t = 0; t <= 1; t += .02) { const u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t, p = applyH(Hm, u, v), p2 = applyH(Hm, u + (b[0] - a[0]) * .01, v + (b[1] - a[1]) * .01);
      let tx = p2[0] - p[0], ty = p2[1] - p[1]; const tl = Math.hypot(tx, ty) || 1; const nx = ty / tl, ny = -tx / tl; let mx = 0;
      for (let d = -2; d <= 2; d++) { const x = Math.round(p[0] + nx * d), y = Math.round(p[1] + ny * d); if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1) continue; const i = y * l.w + x; mx = Math.max(mx, Math.abs(l.ax[i] * nx + l.ay[i] * ny)); }
      n++; if (mx > .35) ok++; }
    sides.push(ok / n); }
  return sides;
}

// ---------- the detector
const DEFAULTS = {
  workSize: 1024,          // matcher working size (longest side), as in the app
  searchSweep: 12,        // degrees between template-search angles (0 = only the photo's dominant edge directions, as the app)
  searchScaleMin: .12,     // smallest cart searched, as a share of the image's shorter side (app: .25)
  regionProposals: true,   // colour-cluster and edge-region proposals
  borderProposal: true,    // the app's quick border-colour outline (detectCore)
  proposals: [],           // extra quads [[x,y]x4] in normalised image coords (any corner order)
  mask: null,              // optional external segmentation mask {w,h,mask} (e.g. AI), any resolution covering the image
  snap: true,              // edge snapping of each side (app's snap, then the ridge check)
  upperSides: true,        // side lines from the square upper part only (the lower sides are bevelled)
  appCandidate: false,     // also run the existing app's matcher and let its answers compete (fixed 1 real photo, broke 1: off)
  appSizes: [1024, 832],   // working sizes for the app's matcher, as in the app
  nPre: 20,                // candidates kept after the quick screen
  thresholds: { detected: .8, uncertain: .5 },
  debug: false,
};
let MATCHER = null;
// [new] scale-normalised judge: the app's judge (edge + flat terms, full template) evaluated on the pyramid level where the
// candidate is ~200 px wide. The app judges at a fixed ~520 px view, where a small cart is too blurred to beat busy backgrounds.
// [new] refine on the pyramid levels where the candidate's width is between wlo and whi px (the app picks levels by photo size)
function refineW(F, L, Q, wlo, whi) {
  const w = Math.max(8, (dist2(Q[0], Q[1]) + dist2(Q[3], Q[2])) / 2), M = Math.max(L[0].w, L[0].h);
  const md = L.map(l => Math.max(l.w, l.h)); let lo = wlo * M / w, hi = whi * M / w;
  if (!md.some(m => m >= lo && m <= hi)) { const m = md.reduce((b, x) => Math.abs(Math.log(x / Math.sqrt(lo * hi))) < Math.abs(Math.log(b / Math.sqrt(lo * hi))) ? x : b); lo = m; hi = m; }
  return F.refine(L, Q, lo, hi);
}
function judgeS(F, L, Q, target = 200) {
  const w = (dist2(Q[0], Q[1]) + dist2(Q[3], Q[2])) / 2, li = Math.max(0, Math.min(L.length - 1, Math.floor(Math.log2(Math.max(1, w / target)))));
  F.set(0, true); const a = F.quadScore(L[li], F.P.PALL, Q, 1 / 2 ** li); F.set(.6, false); const b = F.quadScore(L[li], F.P.PALL, Q, 1 / 2 ** li);
  return a + b;
}
function matcher() { return MATCHER || (MATCHER = makeFit(CART_REF, homog)); }

function detectCartridge(img, opts = {}) {
  const o = Object.assign({}, DEFAULTS, opts); o.thresholds = Object.assign({}, DEFAULTS.thresholds, opts.thresholds || {});
  const T = {}, t00 = Date.now(); let t0 = t00; const tick = k => { const t = Date.now(); T[k] = t - t0; t0 = t; };
  const F = matcher(), iw = img.width, ih = img.height, dbg = o.debug ? {} : null;
  // grey photo <=1000 px (block average), matcher pyramid at the working size
  const G1 = rgbaToGrey(img, 1000), L = F.prep(G1.g, G1.w, G1.h, o.workSize), k = L.k * G1.s; // image px -> level-0 px factor
  const toW = p => [p[0] * k, p[1] * k], toImg = p => [p[0] / k, p[1] / k];
  tick('prep');
  // ---- proposals
  const props = [];
  if (o.borderProposal) { const sm = rgbaSmall(img, 360); let q = null; try { q = detectCore(sm.data, sm.w, sm.h); } catch (e) { } if (q) props.push({ Q: q.q.map(p => [p[0] / sm.s, p[1] / sm.s]), src: 'border' }); }
  if (o.regionProposals) {
    const sm = rgbaSmall(img, 200), rp = [];
    colourProposals(sm, rp, dbg); edgeProposals(sm, rp, dbg);
    for (const r of rp) r.Q = r.Q.map(p => [p[0] / sm.s, p[1] / sm.s]);
    rp.sort((a, b) => a.shapePen - b.shapePen);
    // de-duplicate near-identical outlines
    const keep = []; for (const r of rp) { if (keep.every(x => Math.max(...r.Q.map((p, i) => Math.min(...x.Q.map(q => dist2(p, q))))) > .03 * Math.max(iw, ih))) keep.push(r); if (keep.length >= 24) break; }
    props.push(...keep);
  }
  if (o.mask) { const mp = []; maskProposals(o.mask, mp); for (const r of mp) props.push({ Q: r.Q.map(p => [p[0] * iw / o.mask.w, p[1] * ih / o.mask.h]), src: 'mask' }); }
  for (const q of o.proposals || []) props.push({ Q: order(q.map(p => [p[0] * iw, p[1] * ih])), src: 'external' });
  tick('proposals');
  // ---- template search over the whole photo (the app's search, with a full angle sweep and smaller carts)
  F.setRidge(0);
  const cs = [];
  // full angle sweep and small carts on the coarse level only (cost); the app's dominant-direction search on both levels
  for (const lv of [180, 300]) { F.setS(lv); F.setSearch(lv === 180 ? { fullSweep: o.searchSweep, scaleMin: o.searchScaleMin } : { fullSweep: 0, scaleMin: .25 }); for (const c of F.search(L, 6)) cs.push({ Q: c.Q, src: 'search' }); }
  tick('search');
  for (const p of props) { const Qw = p.Q.map(toW); for (let r = 0; r < 4; r++) { cs.push({ Q: F.relabel(Qw, r), src: p.src }); if (r % 2) cs.push({ Q: F.quarter(Qw, r), src: p.src + '~' }); } }
  // ---- quick screen on a ~250 px view; keep the best few, but at least the best 3 of every source
  const li = Math.max(0, L.findIndex(l => Math.max(l.w, l.h) <= 260));
  // [new] score each candidate on the pyramid level where it is ~120 px wide (a small cart is a blur on a fixed 250 px view)
  F.set(.6, false);
  for (const c of cs) { if (!F.sane(c.Q)) { c.p = -9; continue; }
    const wpx = (dist2(c.Q[0], c.Q[1]) + dist2(c.Q[3], c.Q[2])) / 2, lv = Math.max(0, Math.min(li, Math.floor(Math.log2(Math.max(1, wpx / 120)))));
    c.p = F.quadScore(L[lv], F.P.P400, c.Q, 1 / 2 ** lv); }
  cs.sort((a, b) => b.p - a.p);
  const pre = [], per = {};
  for (const c of cs) { const s = c.src.replace('~', ''); if (pre.length < o.nPre || (per[s] || 0) < (s === 'search' ? 3 : 6)) { if (c.p > -9) { pre.push(c); per[s] = (per[s] || 0) + 1; } } }
  tick('screen');
  // ---- coarse-to-fine fit (the app's refine/judge), orientation tries
  let R1 = pre.map(c => { const r = refineW(F, L, c.Q, 40, 130); r.j = judgeS(F, L, r.Q); r.src = c.src; return r; });
  const nq = Q => Q.map(toImg).map(p => [p[0] / iw, p[1] / ih]);
  if (dbg) { dbg.pre = pre.map(c => ({ src: c.src, p: c.p, corners: nq(c.Q) })); dbg.low = R1.map(r => ({ src: r.src, j: r.j, corners: nq(r.Q) })); }
  R1.sort((a, b) => b.j - a.j); R1 = R1.slice(0, 5).map(r => { const q = refineW(F, L, r.Q, 131, 320); q.j = judgeS(F, L, q.Q); q.src = r.src; return q; });
  for (const r of R1.slice()) for (let kk = 1; kk < 4; kk++) { const Q = F.relabel(r.Q, kk), j = judgeS(F, L, Q); if (j > r.j - .08) { const q = refineW(F, L, Q, 131, 320); q.j = judgeS(F, L, q.Q); q.src = r.src; R1.push(q); } }
  R1.sort((a, b) => b.j - a.j); for (const r of R1.slice(0, 2)) for (let kk = 1; kk < 4; kk++) { const q = refineW(F, L, F.quarter(r.Q, kk), 40, 320); q.j = judgeS(F, L, q.Q); q.src = r.src; R1.push(q); }
  // [new, v0.2] the existing app's own answer (its find() with its search settings and detectCore seed) as one more candidate.
  // Real photos showed it is strong on large, well-framed carts; it then goes through the same final fit and selection.
  if (o.appCandidate) {
    F.setSearch({ fullSweep: 0, scaleMin: .25 }); F.setUpSides(false); F.setMode('none'); F.setRidge(0); // unsnapped, so it is scored like the others
    const seeds = props.filter(p => p.src === 'border').map(p => p.Q.map(q => [q[0] * G1.s, q[1] * G1.s]));
    // the app runs its matcher at two working sizes (1024 and 832); a size can lock on where the other cannot
    for (const ws of o.appSizes) { try { const La = ws === o.workSize ? L : F.prep(G1.g, G1.w, G1.h, ws), r = F.find(La, seeds);
      let Qa = r.Q.map(p => [p[0] * L.k, p[1] * L.k]); Qa = refineW(F, L, Qa, 131, 320).Q; R1.push({ Q: Qa, j: judgeS(F, L, Qa), src: 'app' + ws }); } catch (e) { if (dbg) dbg.appError = String(e); } }
  }
  R1.sort((a, b) => b.j - a.j);
  if (dbg) dbg.r1 = R1.slice(0, 8).map(r => ({ src: r.src, j: +r.j.toFixed(3), corners: nq(r.Q) }));
  tick('fit');
  // [v0.2] final refine of the 3 best distinct candidates; choose by the template score BEFORE edge snapping.
  // Real photos showed snapping always lowers the template score (0.1-0.35: the template's edges sit where the app's refine
  // puts them, not on the physical outline), so post-snap scores are biased and noisy as a selection signal.
  const finals = [];
  for (const r of R1) { if (finals.length >= 3) break; if (finals.some(f => r.Q.every((p, i) => dist2(p, f.Q0[i]) < .05 * dist2(f.Q0[0], f.Q0[2])))) continue;
    const Qr = refineW(F, L, r.Q, 321, 1e9).Q, jRef = judgeS(F, L, Qr);
    const ma = metricAspect(Qr.map(toImg), iw, ih), ae = ma.aspectErrMin;
    finals.push({ Q0: r.Q, Qr, Q: Qr, j: jRef, src: r.src, ma, ae, sel: jRef - 1.5 * Math.max(0, ae - .05) });
  }
  finals.sort((a, b) => b.sel - a.sel);
  // edge snapping (accuracy) on the winner only; undo it if it wrecks the fit
  if (finals[0] && o.snap) { const b = finals[0]; let Q = b.Qr;
    F.setUpSides(o.upperSides); F.setMode('snap'); for (let i = 0; i < 2; i++) Q = F.snap(L, Q); F.setRidge(1); for (let i = 0; i < 2; i++) Q = F.snap(L, Q); F.setRidge(0);
    const js = judgeS(F, L, Q); b.jSnap = js; b.snapKept = F.sane(Q) && js > b.j - .4; if (b.snapKept) b.Q = Q;
    if (dbg) dbg.snap = { jRef: b.j, jSnap: js, kept: b.snapKept }; }
  tick('final');
  const best = finals[0];
  if (!best) return result(false);
  // orientation margin: best vs the same outline turned half way (the only other reading with the same shape)
  const alt = judgeS(F, L, F.relabel(best.Qr, 2)), alt13 = Math.max(judgeS(F, L, F.relabel(best.Qr, 1)), judgeS(F, L, F.relabel(best.Qr, 3))), jApp = F.judge(L, best.Qr);
  const es = edgeSupport(L[0], best.Q), esMin = Math.min(...es), esMean = es.reduce((s, x) => s + x, 0) / 4;
  const sane = F.sane(best.Q);
  tick('quality');
  // confidence: logistic model fitted on the synthetic DEV set (bench/fit_confidence.py). Not a calibrated probability on real photos.
  const W8 = CONF_MODEL, x = { j: best.j, jApp, snapDrop: best.j - (best.jSnap ?? best.j), margin: best.j - alt, margin13: best.j - alt13, aspectErr: best.ae, esMin, esMean };
  let z = W8.b; for (const key in W8.w) z += W8.w[key] * x[key];
  let conf = 1 / (1 + Math.exp(-z)); if (!sane) conf = Math.min(conf, .2);
  return result(true);

  function result(found) {
    const out = { success: false, status: 'not_found', confidence: 0, method: null, corners: null, cornersPx: null, outline: null,
      orientation: null, homography: null, quality: null, imageSize: { width: iw, height: ih }, timing: Object.assign({ total: Date.now() - t00 }, T), version: VERSION };
    if (!found) return out;
    const Qi = best.Q.map(toImg);
    out.confidence = +conf.toFixed(3);
    out.status = conf >= o.thresholds.detected ? 'detected' : conf >= o.thresholds.uncertain ? 'uncertain' : 'not_found';
    out.success = out.status !== 'not_found';
    out.method = 'matcher<' + best.src.replace('~', '') + '>';
    out.cornersPx = Qi; out.corners = Qi.map(p => [p[0] / iw, p[1] / ih]);
    const Hc = homog([[0, 0], [1, 0], [1, CANON.R], [0, CANON.R]], out.corners);
    out.homography = Array.from(Hc); // canonical (u, v) -> normalised image coords
    out.outline = CANON.outline.map(([u, v]) => applyH(Hc, u, v));
    const up = [(Qi[0][0] + Qi[1][0]) / 2 - (Qi[3][0] + Qi[2][0]) / 2, (Qi[0][1] + Qi[1][1]) / 2 - (Qi[3][1] + Qi[2][1]) / 2];
    const ang = Math.atan2(up[0], -up[1]) * 180 / Math.PI; // 0 = upright, +90 = top of cart points right (clockwise)
    out.orientation = { angleDeg: +ang.toFixed(1), quarterTurns: ((Math.round(ang / 90) % 4) + 4) % 4, notchCorner: 1 };
    out.quality = { templateScore: +best.j.toFixed(3), orientationMargin: +(best.j - alt).toFixed(3), metricAspect: +best.ma.aspect.toFixed(3),
      aspectError: +best.ae.toFixed(3), focalPx: Math.round(best.ma.focal), edgeSupport: es.map(v => +v.toFixed(2)), plausible: sane && best.ae < .12 };
    out.candidates = finals.map(f => ({ corners: f.Q.map(toImg).map(p => [p[0] / iw, p[1] / ih]), templateScore: +f.j.toFixed(3), source: f.src }));
    out.proposals = props.map(p => ({ src: p.src, corners: p.Q.map(q => [q[0] / iw, q[1] / ih]) }));
    if (dbg) out.debug = Object.assign(dbg, { features: x });
    return out;
  }
}
// Confidence model (logistic). Filled in by bench/fit_confidence.py from the DEV set only.
let CONF_MODEL = { b: -6.2586, w: { j: 1.5264, jApp: 2.8488, snapDrop: -0.0567, margin: 2.7458, margin13: 3.6091, aspectErr: -5.5140, esMin: 1.2491, esMean: 2.9154 } };
const VERSION = '0.2.0';

return { detectCartridge, DEFAULTS, CANON, VERSION, metricAspect, setConfidenceModel: m => { CONF_MODEL = m; }, getConfidenceModel: () => CONF_MODEL,
         _internals: { makeFit, CART_REF, homog, detectCore, rgbaToGrey, rgbaSmall } };
});

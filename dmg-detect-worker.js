// Runs the cart detector (dmg-detect.js) off the main thread. In: {id, img:{data,width,height}}. Out: {id, r}.
importScripts('dmg-detect.js');
onmessage = e => { let r = null; try { r = DMGDetect.detectCartridge(e.data.img, {}); } catch (x) { r = null; } postMessage({ id: e.data.id, r }); };

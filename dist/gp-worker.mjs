import {normalizeLegacy} from './gp-legacy.mjs';

self.onmessage=async ({data})=>{
  try {
    const gp=await normalizeLegacy(data);
    self.postMessage(gp,[gp.buffer]);
  } catch {
    self.postMessage(null);
  }
};

// GP3–5 use a length-prefixed version string. GP6 (GPX) has two
// container types. Never send arbitrary text to alphaTab's auto-loader.
export function legacyFormat(bytes) {
  const header=String.fromCharCode(...bytes.subarray(0,31));
  if(/^BCF[ZS]/.test(header)) return 'gpx';
  const version=/^FICHIER GUITAR PRO v([345])\.\d{2}/.exec(header.slice(1));
  return version && bytes[0]===version[0].length?'gp'+version[1]:null;
}

export async function normalizeLegacy(bytes) {
  if(bytes.length<128) throw Error('Truncated score');
  const {Settings,importer,exporter}=await import('./vendor/alphatab/alphaTab.min.mjs');
  const settings=new Settings();
  settings.importer.maxDecodingBufferSize=32*1024*1024;
  const score=importer.ScoreLoader.loadScoreFromBytes(bytes,settings);
  if(!score.masterBars.length || score.masterBars.length>3000) throw Error('Invalid measure count');
  return new exporter.Gp7Exporter().export(score,settings);
}

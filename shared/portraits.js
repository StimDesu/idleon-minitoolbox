// Shared by the cog board and Laboratory. Slot 8 overrides slot 0 except for the invisible premium hat.
const Portraits=(()=>{
const HEAD_HUES = [[5, 10], [6, 136], [18, 182], [30, 300], [Infinity, 90]];
const HEAD_COLORS = {
  10: [0.951109,-0.113321,0.162213,0,0,0.028063,1.019983,-0.048046,0,0,-0.133487,0.135051,0.998436,0,0],
  136: [-0.50142,0.732811,0.768609,0,0,0.46499,0.607515,-0.072505,0,0,-0.181271,1.726395,-0.545124,0,0],
  182: [-0.566756,1.454843,0.111913,0,0,0.420222,0.425608,0.154171,0,0,0.45269,1.404926,-0.857615,0,0],
  300: [0.790514,0.976927,-0.767441,0,0,-0.017506,0.736336,0.28117,0,0,0.788182,-0.261767,0.473584,0,0],
  90: [0,0,1,0,0,0.355671,0.85516,-0.210831,0,0,-0.574658,1.43032,0.144338,0,0]
};
function imageLoaded(src) { return new Promise((resolve) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(null); image.src = src; }); }
function decode(value){
  for(let n=0;n<2&&typeof value==="string";n++){
    try{value=JSON.parse(value)}catch{break}
  }
  return value;
}
function names(save){
  const value=decode(save.playerNames||save.charNames||save.CharacterNames);
  if(!value||typeof value!=="object")return [];
  const slots=Object.keys(value).filter(k=>/^\d+$/.test(k)&&+k<30);
  if(!slots.length)return Object.values(value).filter(v=>typeof v==="string");
  return Array.from({length:Math.max(...slots.map(Number))+1},(_,i)=>typeof value[i]==="string"?value[i]:"");
}
function equippedHat(character){
  const gear=decode(character.equipment);
  const first=decode(gear?.[0]);
  const worn=first&&typeof first==="object"?first:gear;
  const premium=worn?.[8];
  const id=premium!=="EquipmentHats38"&&Number.isFinite(HAT_IDS[premium])
    ? HAT_IDS[premium] : HAT_IDS[worn?.[0]];
  return Number.isFinite(id)?id:undefined;
}
let head,hats;
const ready=Promise.all([imageLoaded('../shared/head.png'), imageLoaded('../shared/hats_board.png')])
  .then(images=>{[head,hats]=images});
function render(character){
  try {
  if (!head) return null;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 65;
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const headX = Math.round(32.5 - head.width), headY = Math.round(6 + 32.5 - head.height);
  const hue = HEAD_HUES.find(([max]) => character.classId < max)?.[1] ?? 90;
  const headCanvas = document.createElement('canvas'); headCanvas.width = head.width; headCanvas.height = head.height;
  const headCtx = headCanvas.getContext('2d', { willReadFrequently: true }); headCtx.drawImage(head, 0, 0);
  const pixels = headCtx.getImageData(0, 0, head.width, head.height), matrix = HEAD_COLORS[hue], clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i + 3]) continue;
    const [r,g,b,a] = pixels.data.slice(i, i + 4);
    pixels.data[i] = clamp(matrix[0]*r + matrix[1]*g + matrix[2]*b + matrix[3]*a + matrix[4]);
    pixels.data[i+1] = clamp(matrix[5]*r + matrix[6]*g + matrix[7]*b + matrix[8]*a + matrix[9]);
    pixels.data[i+2] = clamp(matrix[10]*r + matrix[11]*g + matrix[12]*b + matrix[13]*a + matrix[14]);
  }
  headCtx.putImageData(pixels, 0, 0);
  ctx.drawImage(headCanvas, headX, headY, head.width * 2, head.height * 2);
  const hatId = equippedHat(character);
  if (hats && Number.isFinite(hatId)) {
    const frame = hatId + 2, col = frame % 14, row = Math.floor(frame / 14);
    const sx = col * 30, sy = row * 50;
    ctx.drawImage(hats, sx, sy, 30, 50, headX - 22, headY - 36, 60, 100);
  }
  return canvas.toDataURL();
  } catch {
    // Local file:// pages may refuse pixel reads from canvas. drawRoute has a
    // direct-SVG fallback that uses these same local sprites without canvas.
    return null;
  }
}

function fallbackCharacterMarkup(character, { slot = 0, placement = false } = {}) {
  const hue = HEAD_HUES.find(([max]) => character.classId < max)?.[1] ?? 90;
  const matrix = HEAD_COLORS[hue].join(' ');
  const filterId = `head-tint-${hue}-${slot}-${placement ? 'map' : 'card'}`;
  const hatId = equippedHat(character);
  let hat = '';
  if (Number.isFinite(hatId)) {
    const frame = hatId + 2, col = frame % 14, row = Math.floor(frame / 14);
    hat = `<svg x="0" y="-8" width="60" height="100" viewBox="${col * 30} ${row * 50} 30 50" preserveAspectRatio="none"><image href="../shared/hats_board.png" x="0" y="0" width="420" height="650" preserveAspectRatio="none"/></svg>`;
  }
  const position = placement ? 'x="-25" y="-42" ' : '';
  return `<svg class="fallback-character" ${position}width="50" height="50" viewBox="0 0 65 65" preserveAspectRatio="none"><defs><filter id="${filterId}"><feColorMatrix type="matrix" values="${matrix}"/></filter></defs><image href="../shared/head.png" x="22" y="28" width="22" height="22" filter="url(#${filterId})"/>${hat}</svg>`;
}

return {ready,render,names,equippedHat,fallbackCharacterMarkup};
})();

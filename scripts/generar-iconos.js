// generar-iconos.js — crea los íconos PNG del sitio sin instalar nada: node scripts/generar-iconos.js
// Dibujo: fondo negro y cuatro barras (los 4 días de la secuencia), la última en rojo. Igual que docs/icono.svg.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const FONDO = [8, 8, 8], BARRA = [238, 238, 238], ACENTO = [229, 55, 43];
// Barras en unidades de 0..100 (zona segura de íconos "maskable": el centro 80%).
const BARRAS = [[26, 58, 72], [39, 46, 72], [52, 36, 72], [65, 28, 72]].map(([x, y, b], i) => ({ x, y, w: 9, b, color: i === 3 ? ACENTO : BARRA }));

function dentro(u, v){ // devuelve el color de la barra que cubre el punto, o null
  for (const r of BARRAS) {
    const rad = r.w / 2;
    if (u < r.x || u > r.x + r.w || v < r.y || v > r.b) continue;
    // extremos redondeados
    const cx = r.x + rad;
    if (v < r.y + rad) return (u - cx) ** 2 + (v - (r.y + rad)) ** 2 <= rad * rad ? r.color : null;
    if (v > r.b - rad) return (u - cx) ** 2 + (v - (r.b - rad)) ** 2 <= rad * rad ? r.color : null;
    return r.color;
  }
  return null;
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function trozo(tipo, datos){
  const t = Buffer.from(tipo), l = Buffer.alloc(4), c = Buffer.alloc(4);
  l.writeUInt32BE(datos.length); c.writeUInt32BE(crc32(Buffer.concat([t, datos])));
  return Buffer.concat([l, t, datos, c]);
}

function png(lado){
  const SS = 4, filas = [];
  for (let y = 0; y < lado; y++) {
    const fila = Buffer.alloc(1 + lado * 3);
    for (let x = 0; x < lado; x++) {
      const suma = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++)
        { const c = dentro(((x + (sx + .5) / SS) / lado) * 100, ((y + (sy + .5) / SS) / lado) * 100) || FONDO; for (let k = 0; k < 3; k++) suma[k] += c[k]; }
      for (let k = 0; k < 3; k++) fila[1 + x * 3 + k] = Math.round(suma[k] / (SS * SS));
    }
    filas.push(fila);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr),
    trozo('IDAT', zlib.deflateSync(Buffer.concat(filas), { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

const DOCS = path.join(__dirname, '..', 'docs');
for (const lado of [180, 192, 512]) fs.writeFileSync(path.join(DOCS, `icono-${lado}.png`), png(lado));
const rects = BARRAS.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.b - r.y}" rx="${r.w / 2}" fill="rgb(${r.color})"/>`).join('');
fs.writeFileSync(path.join(DOCS, 'icono.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="rgb(${FONDO})"/>${rects}</svg>\n`);
console.log('Íconos listos en docs/');

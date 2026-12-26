// Generates valid solid/gradient PNG icons for PWA installability (no external deps)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.36;
  const rInner = size * 0.27;
  const corner = size * 0.22;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x += 1) {
      const px = rowStart + 1 + x * 4;
      const t = (x + y) / (2 * size);

      // Rounded rect mask
      const dxC = Math.max(Math.abs(x - cx) - (size / 2 - corner), 0);
      const dyC = Math.max(Math.abs(y - cy) - (size / 2 - corner), 0);
      const distCorner = Math.hypot(dxC, dyC);
      if (distCorner > corner) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Indigo -> Purple -> Pink gradient background
      let r, g, b;
      if (t < 0.5) {
        const u = t * 2;
        r = 99 + (168 - 99) * u;
        g = 102 + (85 - 102) * u;
        b = 241 + (247 - 241) * u;
      } else {
        const u = (t - 0.5) * 2;
        r = 168 + (236 - 168) * u;
        g = 85 + (72 - 85) * u;
        b = 247 + (153 - 247) * u;
      }

      // Subtle top gloss
      if (y < size * 0.45) {
        const shine = (1 - y / (size * 0.45)) * 0.22;
        r += (255 - r) * shine;
        g += (255 - g) * shine;
        b += (255 - b) * shine;
      }

      // Glowing score ring (cyan -> gold)
      const dist = Math.hypot(x - cx, y - cy);
      if (dist >= rInner && dist <= rOuter) {
        const angle = Math.atan2(y - cy, x - cx);
        const isTrack = angle > 0.7 && angle < 1.5;
        if (isTrack) {
          r += (255 - r) * 0.25;
          g += (255 - g) * 0.25;
          b += (255 - b) * 0.25;
        } else {
          const u = (x / size) * 0.8 + (y / size) * 0.2;
          r = 103 + (253 - 103) * u;
          g = 232 + (224 - 232) * u;
          b = 249 + (71 - 249) * u;
        }
      }

      // Inner white graduation-cap diamond
      const nx = Math.abs((x - cx) / (size * 0.2));
      const ny = Math.abs((y - (cy - size * 0.03)) / (size * 0.1));
      if (nx + ny <= 1.0) {
        r = 255;
        g = 255;
        b = 255;
      }

      // Cap base
      const bx = Math.abs(x - cx);
      const by = y - (cy + size * 0.045);
      if (by >= 0 && by <= size * 0.09 && bx <= size * 0.115) {
        const bottomCurve = Math.pow(bx / (size * 0.115), 2) * size * 0.02;
        if (by <= size * 0.09 - bottomCurve) {
          r = 224;
          g = 231;
          b = 255;
        }
      }

      // Gold tassel on right side
      const tx = x - (cx + size * 0.165);
      const ty = y - (cy - size * 0.01);
      if (Math.abs(tx) <= size * 0.013 && ty >= 0 && ty <= size * 0.13) {
        r = 253;
        g = 224;
        b = 71;
      }
      if (Math.hypot(x - (cx + size * 0.165), y - (cy + size * 0.13)) <= size * 0.022) {
        r = 250;
        g = 204;
        b = 21;
      }

      raw[px] = Math.round(Math.min(255, Math.max(0, r)));
      raw[px + 1] = Math.round(Math.min(255, Math.max(0, g)));
      raw[px + 2] = Math.round(Math.min(255, Math.max(0, b)));
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIconPng(192));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIconPng(512));
console.log('Generated pwa-192x192.png and pwa-512x512.png');

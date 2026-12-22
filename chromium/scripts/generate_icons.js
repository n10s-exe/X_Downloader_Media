/**
 * generate_icons.js — Generates the monochrome X-identity icon set for XDow:
 *   - icons/icon.svg
 *   - icons/icon16.png
 *   - icons/icon48.png
 *   - icons/icon128.png
 * Uses 4x4 supersampled anti-aliasing with zero external dependencies.
 */

const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const iconsDir = path.resolve(__dirname, '../icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

// 1. Monochrome X-Identity Vector Icon (512x512)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <!-- Pure Black Squircle Base with Subtle Inner Hairline Border -->
  <rect x="16" y="16" width="480" height="480" rx="116" fill="#000000" />
  <rect x="21" y="21" width="470" height="470" rx="111" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="10" />

  <!-- Bold X-Identity Split-Stroke Mark -->
  <!-- Cross Diagonal (Top-Right to Bottom-Left) -->
  <polygon points="356,92 404,92 156,340 108,340" fill="#FFFFFF" />
  <!-- Main Split-Stroke Diagonal (Top-Left to Bottom-Right) -->
  <path fill="#FFFFFF" fill-rule="evenodd" d="M108,92 H204 L404,340 H308 Z M152,118 H184 L360,314 H328 Z" />

  <!-- Integrated Minimal Downward Download Chevron -->
  <polygon points="196,374 218,352 256,390 294,352 316,374 256,434" fill="#FFFFFF" />
</svg>
`;

fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svg, 'utf8');

// 2. Geometry Helpers (512x512 coordinate space)
function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Signed distance to rounded rectangle centered at (256, 256)
function sdRoundedRect(px, py, halfW, halfH, r) {
  const qx = Math.abs(px - 256) - (halfW - r);
  const qy = Math.abs(py - 256) - (halfH - r);
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - r;
}

const POLY_CROSS = [
  [356, 92],
  [404, 92],
  [156, 340],
  [108, 340]
];

const POLY_MAIN_OUTER = [
  [108, 92],
  [204, 92],
  [404, 340],
  [308, 340]
];

const POLY_MAIN_INNER = [
  [152, 118],
  [184, 118],
  [360, 314],
  [328, 314]
];

const POLY_CHEVRON = [
  [196, 374],
  [218, 352],
  [256, 390],
  [294, 352],
  [316, 374],
  [256, 434]
];

// 3. CRC32 & PNG Encoder
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = (CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function samplePixel(px, py, size) {
  const dOuter = sdRoundedRect(px, py, 240, 240, 116);
  if (dOuter > 0) {
    return [0, 0, 0, 0];
  }

  // Base pure black (#000000)
  let r = 0;
  let g = 0;
  let b = 0;
  const a = 255;

  // Subtle inner hairline border: rgba(255,255,255,0.14) — slightly thicker at 16px for crisp visibility
  const borderWidth = size <= 16 ? 26 : 12;
  if (dOuter > -borderWidth) {
    const shade = Math.round(255 * 0.16);
    r = shade;
    g = shade;
    b = shade;
  }

  // Foreground mark (#FFFFFF)
  const inMainOuter = pointInPolygon(px, py, POLY_MAIN_OUTER);
  const inMainInner = size > 16 && pointInPolygon(px, py, POLY_MAIN_INNER);
  const inCross = pointInPolygon(px, py, POLY_CROSS);
  const inChevron = pointInPolygon(px, py, POLY_CHEVRON);

  // Main diagonal sits on top of cross diagonal (so inner cutout shows black cleanly)
  let isWhite = false;
  if (inMainOuter) {
    isWhite = !inMainInner;
  } else if (inCross || inChevron) {
    isWhite = true;
  }

  if (isWhite) {
    return [255, 255, 255, 255];
  }

  return [r, g, b, a];
}

function makePng(size) {
  const width = size;
  const height = size;
  const rawData = Buffer.alloc(height * (width * 4 + 1));
  const SS = 4; // 4x4 supersampling for razor-sharp anti-aliased edges
  const invSS = 1 / (SS * SS);
  let offset = 0;

  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      let accR = 0, accG = 0, accB = 0, accA = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = ((x + (sx + 0.5) / SS) / width) * 512;
          const py = ((y + (sy + 0.5) / SS) / height) * 512;
          const [sr, sg, sb, sa] = samplePixel(px, py, size);
          // Premultiply RGB by alpha for proper anti-aliasing
          const alphaNorm = sa / 255;
          accR += sr * alphaNorm;
          accG += sg * alphaNorm;
          accB += sb * alphaNorm;
          accA += sa;
        }
      }

      const finalA = Math.round(accA * invSS);
      if (finalA === 0) {
        rawData[offset++] = 0;
        rawData[offset++] = 0;
        rawData[offset++] = 0;
        rawData[offset++] = 0;
      } else {
        const aNorm = (accA * invSS) / 255;
        rawData[offset++] = Math.min(255, Math.round((accR * invSS) / aNorm));
        rawData[offset++] = Math.min(255, Math.round((accG * invSS) / aNorm));
        rawData[offset++] = Math.min(255, Math.round((accB * invSS) / aNorm));
        rawData[offset++] = finalA;
      }
    }
  }

  const deflated = zlib.deflateSync(rawData, { level: 9 });

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    header,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', deflated),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

fs.writeFileSync(path.join(iconsDir, 'icon16.png'), makePng(16));
fs.writeFileSync(path.join(iconsDir, 'icon48.png'), makePng(48));
fs.writeFileSync(path.join(iconsDir, 'icon128.png'), makePng(128));

console.log('XDow icons generated successfully (icon.svg + 16, 48, 128 PNGs).');

// Genera los PNG de marca sin dependencias externas (PNG + zlib nativo).
// Ejecutar: node scripts/generateAssets.js
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const OUT_DIR = path.join(__dirname, "..", "assets");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const scanlines = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 4);
    scanlines[rowStart] = 0;
    rgba.copy(scanlines, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(scanlines, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

class Canvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4);
  }

  blend(x, y, r, g, b, a = 255) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || a <= 0) return;
    const i = (y * this.width + x) * 4;
    const srcA = Math.min(255, Math.max(0, a)) / 255;
    const dstA = this.data[i + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) return;
    this.data[i] = Math.round((r * srcA + this.data[i] * dstA * (1 - srcA)) / outA);
    this.data[i + 1] = Math.round((g * srcA + this.data[i + 1] * dstA * (1 - srcA)) / outA);
    this.data[i + 2] = Math.round((b * srcA + this.data[i + 2] * dstA * (1 - srcA)) / outA);
    this.data[i + 3] = Math.round(outA * 255);
  }

  fill(fn) {
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        const color = fn(x, y);
        if (color) this.blend(x, y, color[0], color[1], color[2], color.length > 3 ? color[3] : 255);
      }
    }
  }

  rect(x0, y0, w, h, color) {
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) this.blend(x, y, color[0], color[1], color[2], color[3] ?? 255);
    }
  }

  line(x0, y0, x1, y1, color, thickness = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s += 1) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      for (let oy = 0; oy < thickness; oy += 1) {
        for (let ox = 0; ox < thickness; ox += 1) {
          this.blend(x + ox, y + oy, color[0], color[1], color[2], color[3] ?? 255);
        }
      }
    }
  }

  polygon(points, color) {
    const ys = points.map((p) => p[1]);
    const minY = Math.max(0, Math.floor(Math.min(...ys)));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(...ys)));
    for (let y = minY; y <= maxY; y += 1) {
      const xs = [];
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(this.width - 1, Math.floor(xs[i + 1])); x += 1) {
          this.blend(x, y, color[0], color[1], color[2], color[3] ?? 255);
        }
      }
    }
  }

  outline(points, color, thickness = 2) {
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      this.line(a[0], a[1], b[0], b[1], color, thickness);
    }
  }
}

const FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function drawText(canvas, text, x, y, scale, color) {
  let cursor = x;
  for (const ch of text.toUpperCase()) {
    const glyph = FONT[ch] || FONT[" "];
    for (let row = 0; row < glyph.length; row += 1) {
      for (let col = 0; col < glyph[row].length; col += 1) {
        if (glyph[row][col] === "1") {
          canvas.rect(cursor + col * scale, y + row * scale, scale, scale, color);
        }
      }
    }
    cursor += 6 * scale;
  }
}

function pentagon(cx, cy, radius, rotation = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < 5; i += 1) {
    const a = rotation + (i * Math.PI * 2) / 5;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

function makeBanner() {
  // Compact Discord-friendly banner.
  const c = new Canvas(300, 120);
  c.fill((x, y) => {
    const t = x / 300;
    const glow = Math.exp(-(((x - 235) / 110) ** 2 + ((y - 56) / 95) ** 2));
    const r = Math.round(13 + 48 * t + 24 * glow);
    const g = Math.round(17 + 36 * t + 32 * glow);
    const b = Math.round(34 + 118 * t + 60 * glow);
    const edge = Math.min(x, 300 - x, y, 120 - y);
    const shade = edge < 2 ? 0.65 : 1;
    return [Math.min(255, Math.round(r * shade)), Math.min(255, Math.round(g * shade)), Math.min(255, Math.round(b * shade)), 255];
  });

  for (let x = 0; x < 300; x += 20) c.line(x, 0, x, 120, [255, 255, 255, 10], 1);
  for (let y = 0; y < 120; y += 20) c.line(0, y, 300, y, [255, 255, 255, 10], 1);

  c.line(0, 107, 300, 107, [124, 152, 255, 110], 2);
  c.rect(16, 24, 3, 72, [124, 152, 255, 255]);
  c.rect(22, 24, 2, 72, [190, 148, 255, 180]);

  const cx = 250;
  const cy = 60;
  const outer = pentagon(cx, cy, 34);
  const inner = pentagon(cx, cy, 25);
  c.polygon(outer, [88, 101, 242, 60]);
  c.outline(outer, [164, 180, 255, 220], 2);
  c.polygon(inner, [18, 22, 48, 210]);
  c.outline(inner, [190, 148, 255, 245], 2);
  c.polygon(pentagon(cx, cy, 13), [124, 152, 255, 255]);
  c.polygon(pentagon(cx, cy, 8), [18, 22, 48, 255]);

  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    c.line(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38, cx + Math.cos(a) * 45, cy + Math.sin(a) * 45, [190, 148, 255, 200], 2);
  }

  drawText(c, "PENTA GUARD", 34, 38, 2, [242, 245, 255, 255]);
  drawText(c, "MODERATION", 36, 72, 2, [148, 170, 255, 235]);
  drawText(c, "ASSEMBLYVER", 36, 94, 1, [190, 148, 255, 210]);
  return encodePng(c.width, c.height, c.data);
}

function makeLogo() {
  const c = new Canvas(256, 256);
  c.fill((x, y) => {
    const t = (x + y) / 512;
    const glow = Math.exp(-(((x - 128) / 140) ** 2 + ((y - 128) / 140) ** 2));
    const r = Math.round(16 + 40 * t + 20 * glow);
    const g = Math.round(20 + 32 * t + 28 * glow);
    const b = Math.round(42 + 116 * t + 54 * glow);
    const edge = Math.min(x, 256 - x, y, 256 - y);
    const shade = edge < 3 ? 0.7 : 1;
    return [Math.min(255, Math.round(r * shade)), Math.min(255, Math.round(g * shade)), Math.min(255, Math.round(b * shade)), 255];
  });

  c.outline(pentagon(128, 128, 112), [124, 152, 255, 90], 3);
  c.polygon(pentagon(128, 128, 100), [88, 101, 242, 255]);
  c.outline(pentagon(128, 128, 100), [190, 148, 255, 255], 4);
  c.polygon(pentagon(128, 128, 76), [18, 22, 48, 255]);
  c.outline(pentagon(128, 128, 76), [124, 152, 255, 235], 3);
  c.polygon(pentagon(128, 128, 52), [88, 101, 242, 255]);
  drawText(c, "PG", 128 - 36, 128 - 21, 6, [244, 246, 255, 255]);
  return encodePng(c.width, c.height, c.data);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "pentaguard-banner.png"), makeBanner());
fs.writeFileSync(path.join(OUT_DIR, "pentaguard-logo.png"), makeLogo());
console.log("assets generados: pentaguard-banner.png (300x120), pentaguard-logo.png (256x256)");

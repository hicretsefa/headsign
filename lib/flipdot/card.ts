import { crc32, deflateSync } from "node:zlib";
import { CAMPUSES } from "../campuses.ts";
import { type Saying, sayingPoster } from "./custom.ts";
import { type Bitmap, text } from "./font.ts";

// draws the link preview (1200x630) pixel by pixel. satori would choke on 1500 circles
// and a whole image library felt silly for some rounded rectangles

const W = 1200;
const H = 630;
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as RGB;

class Canvas {
  px = new Uint8Array(W * H * 3);

  put(x: number, y: number, [r, g, b]: RGB, a: number) {
    if (a <= 0 || x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    const k = Math.min(1, a);
    this.px[i] += (r - this.px[i]) * k;
    this.px[i + 1] += (g - this.px[i + 1]) * k;
    this.px[i + 2] += (b - this.px[i + 2]) * k;
  }

  /** rounded box with soft edges, from how far a pixel is from the outline */
  box(x: number, y: number, w: number, h: number, r: number, color: string, alpha = 1) {
    const c = hex(color);
    const cx = x + w / 2;
    const cy = y + h / 2;
    for (let j = Math.floor(y); j < y + h; j++) {
      for (let i = Math.floor(x); i < x + w; i++) {
        const dx = Math.abs(i + 0.5 - cx) - (w / 2 - r);
        const dy = Math.abs(j + 0.5 - cy) - (h / 2 - r);
        const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
        this.put(i, j, c, (0.5 - d) * alpha);
      }
    }
  }

  dot(cx: number, cy: number, r: number, color: string) {
    this.box(cx - r, cy - r, r * 2, r * 2, r, color);
  }

  dots(b: Bitmap, x: number, y: number, cell: number, on: string, off?: string) {
    for (let j = 0; j < b.h; j++) {
      for (let i = 0; i < b.w; i++) {
        const lit = b.on[j * b.w + i];
        if (lit || off) this.dot(x + (i + 0.5) * cell, y + (j + 0.5) * cell, cell * 0.43, lit ? on : (off as string));
      }
    }
  }

  png(): Buffer {
    const raw = Buffer.alloc((W * 3 + 1) * H);
    for (let y = 0; y < H; y++) raw.set(this.px.subarray(y * W * 3, (y + 1) * W * 3), y * (W * 3 + 1) + 1);
    const chunk = (type: string, data: Buffer) => {
      const out = Buffer.alloc(12 + data.length);
      out.writeUInt32BE(data.length, 0);
      out.write(type, 4, "latin1");
      data.copy(out, 8);
      out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(W, 0);
    head.writeUInt32BE(H, 4);
    head.set([8, 2, 0, 0, 0], 8); // 8 bit rgb, no interlacing
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", head),
      chunk("IDAT", deflateSync(raw, { level: 7 })),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}

export function card(s: Saying): Buffer {
  const c = new Canvas();
  const bus = CAMPUSES[s.bus];
  c.box(0, 0, W, H, 0, "#a9cbe2");
  c.box(330, 26, 190, 44, 22, "#e8f1f5");
  c.box(382, 4, 96, 60, 30, "#e8f1f5");

  // roof lights, body, the black bit
  for (const x of [170, 480, 588, 696, 1004]) c.box(x, 68, 40, 26, 7, "#e09a2f");
  c.box(34, 82, W - 68, H + 60, 70, bus.body);
  c.box(66, 114, W - 132, 440, 46, "#080a0a");

  const sign = sayingPoster(s);
  const cell = 9;
  c.dots(sign, (W - sign.w * cell) / 2, 140, cell, "#e6ef3a", "#1c1e1b");

  // the windshield gets whatever height is left
  const top = 140 + sign.h * cell + 20;
  const high = 532 - top;
  for (const gx of [88, 606]) {
    c.box(gx, top, 506, high, 18, "#1c2629");
    c.box(gx + 40, top + 18, 26, high * 0.62, 13, "#33434a", 0.8);
    c.box(gx + 82, top + 18, 12, high * 0.4, 6, "#33434a", 0.8);
  }
  for (const lx of [112, W - 112]) {
    c.dot(lx, 594, 25, "#15191a");
    c.dot(lx, 594, 20, "#fff6d2");
  }
  const url = text("HEADSIGN.VERCEL.APP/SAY");
  c.dots(url, (W - url.w * 4) / 2, 579, 4, bus.ink);
  return c.png();
}

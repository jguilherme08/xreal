/* eslint-disable no-restricted-globals */
import type { WorkerRequest, WorkerResponse, XRayParams } from "@/lib/types";

// ---- Small math helpers ----
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const clamp255 = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function to01(v: number) { return clamp01(v / 100); }

// Fast approximate sRGB<->linear (good enough for this use)
function srgbToLin(u: number) {
  u = u / 255;
  return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.2);
}
function linToSrgb(u: number) {
  u = clamp01(u);
  const v = u <= 0.0031308 ? 12.92 * u : 1.055 * Math.pow(u, 1 / 2.2) - 0.055;
  return clamp255(Math.round(v * 255));
}

function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return src.slice();
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);
  const r = radius;

  // horizontal
  for (let y = 0; y < h; y++) {
    let sum = 0;
    const row = y * w;

    for (let i = -r; i <= r; i++) {
      const x = i < 0 ? 0 : i >= w ? w - 1 : i;
      sum += src[row + x];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / (2 * r + 1);
      const xRemove = x - r;
      const xAdd = x + r + 1;
      const xr = xRemove < 0 ? 0 : xRemove >= w ? w - 1 : xRemove;
      const xa = xAdd < 0 ? 0 : xAdd >= w ? w - 1 : xAdd;
      sum += src[row + xa] - src[row + xr];
    }
  }

  // vertical
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let i = -r; i <= r; i++) {
      const y = i < 0 ? 0 : i >= h ? h - 1 : i;
      sum += tmp[y * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / (2 * r + 1);
      const yRemove = y - r;
      const yAdd = y + r + 1;
      const yr = yRemove < 0 ? 0 : yRemove >= h ? h - 1 : yRemove;
      const ya = yAdd < 0 ? 0 : yAdd >= h ? h - 1 : yAdd;
      sum += tmp[ya * w + x] - tmp[yr * w + x];
    }
  }

  return dst;
}

function edgeAwareDenoiseLuma(luma: Float32Array, w: number, h: number, strength01: number): Float32Array {
  if (strength01 <= 0) return luma.slice();
  const out = new Float32Array(luma.length);
  const range = lerp(0.015, 0.06, strength01); // tolerance
  const spatialW = 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const c = luma[idx];

      let sum = 0;
      let wsum = 0;

      for (let yy = y - 1; yy <= y + 1; yy++) {
        const y2 = yy < 0 ? 0 : yy >= h ? h - 1 : yy;
        for (let xx = x - 1; xx <= x + 1; xx++) {
          const x2 = xx < 0 ? 0 : xx >= w ? w - 1 : xx;
          const v = luma[y2 * w + x2];
          const diff = Math.abs(v - c);
          const wr = diff < range ? 1 : Math.exp(-((diff - range) * 30));
          const ws = spatialW;
          const ww = wr * ws;
          sum += v * ww;
          wsum += ww;
        }
      }
      out[idx] = sum / (wsum || 1);
    }
  }

  // Blend to avoid over-smoothing
  for (let i = 0; i < out.length; i++) {
    out[i] = lerp(luma[i], out[i], strength01);
  }
  return out;
}

function computeSobelMag(luma: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(luma.length);
  for (let y = 0; y < h; y++) {
    const y0 = y - 1 < 0 ? 0 : y - 1;
    const y1 = y;
    const y2 = y + 1 >= h ? h - 1 : y + 1;

    for (let x = 0; x < w; x++) {
      const x0 = x - 1 < 0 ? 0 : x - 1;
      const x1 = x;
      const x2 = x + 1 >= w ? w - 1 : x + 1;

      const a = luma[y0 * w + x0], b = luma[y0 * w + x1], c = luma[y0 * w + x2];
      const d = luma[y1 * w + x0],                   f = luma[y1 * w + x2];
      const g = luma[y2 * w + x0], h1 = luma[y2 * w + x1], i = luma[y2 * w + x2];

      const gx = (c + 2 * f + i) - (a + 2 * d + g);
      const gy = (g + 2 * h1 + i) - (a + 2 * b + c);
      out[y * w + x] = Math.min(1, Math.sqrt(gx * gx + gy * gy));
    }
  }
  return out;
}

function deblockLuma(luma: Float32Array, w: number, h: number, strength01: number): Float32Array {
  if (strength01 <= 0) return luma.slice();
  const out = luma.slice();
  const blend = lerp(0.05, 0.35, strength01);

  // Treat common block sizes
  const blockSizes = [8, 16];

  for (const bs of blockSizes) {
    // Vertical boundaries
    for (let x = bs; x < w; x += bs) {
      for (let y = 0; y < h; y++) {
        const idxL = y * w + (x - 1);
        const idxR = y * w + x;
        const a = out[idxL];
        const b = out[idxR];
        const m = (a + b) * 0.5;
        out[idxL] = lerp(a, m, blend);
        out[idxR] = lerp(b, m, blend);
      }
    }
    // Horizontal boundaries
    for (let y = bs; y < h; y += bs) {
      for (let x = 0; x < w; x++) {
        const idxT = (y - 1) * w + x;
        const idxB = y * w + x;
        const a = out[idxT];
        const b = out[idxB];
        const m = (a + b) * 0.5;
        out[idxT] = lerp(a, m, blend);
        out[idxB] = lerp(b, m, blend);
      }
    }
  }

  return out;
}

function deringLuma(luma: Float32Array, w: number, h: number, strength01: number): Float32Array {
  if (strength01 <= 0) return luma.slice();
  const mag = computeSobelMag(luma, w, h);
  const blur = boxBlur(luma, w, h, 1);
  const out = new Float32Array(luma.length);

  // Where edges are strong, blend towards blur to reduce ringing only near edges
  const edgeT = lerp(0.10, 0.04, strength01); // stronger dering => lower threshold
  const k = lerp(0.15, 0.55, strength01);

  for (let i = 0; i < out.length; i++) {
    const e = mag[i];
    const t = clamp01((e - edgeT) / (1 - edgeT));
    out[i] = lerp(luma[i], blur[i], t * k);
  }
  return out;
}

function dehaloLuma(luma: Float32Array, w: number, h: number, strength01: number, haloSuppress01: number): Float32Array {
  if (strength01 <= 0 && haloSuppress01 <= 0) return luma.slice();
  const blur = boxBlur(luma, w, h, 2);
  const mag = computeSobelMag(luma, w, h);
  const out = new Float32Array(luma.length);

  const amount = lerp(0.05, 0.28, strength01);
  const clampK = lerp(0.25, 0.70, haloSuppress01);

  for (let i = 0; i < out.length; i++) {
    const hp = luma[i] - blur[i];

    // Clamp high-pass near edges to suppress halos
    const e = mag[i];
    const edge = clamp01((e - 0.03) / 0.25);
    const maxHp = lerp(0.06, 0.015, edge * clampK);

    const chp = Math.max(-maxHp, Math.min(maxHp, hp));
    out[i] = clamp01(luma[i] + chp * amount);
  }
  return out;
}

function applyTone(luma: Float32Array, shadowLift01: number, highlightProtect01: number, gamma01: number): Float32Array {
  const out = new Float32Array(luma.length);
  const gamma = lerp(1.25, 0.80, gamma01); // slider: higher => slightly brighter midtones

  // Shadow lift: operate mostly in dark region
  const s = lerp(0, 0.35, shadowLift01);

  // Highlight protect: compress highlights
  const hp = lerp(0, 0.55, highlightProtect01);

  for (let i = 0; i < luma.length; i++) {
    let v = luma[i];

    // Shadow lift: smooth curve
    if (s > 0) {
      const t = clamp01((0.55 - v) / 0.55);
      v = v + s * t * t * (0.55 - v);
    }

    // Highlight protection: roll-off
    if (hp > 0) {
      const t = clamp01((v - 0.65) / 0.35);
      v = v - hp * t * t * (v - 0.65);
    }

    // Gamma
    v = Math.pow(clamp01(v), gamma);
    out[i] = v;
  }
  return out;
}

function textureAndStructure(
  luma: Float32Array,
  w: number,
  h: number,
  microAmount01: number,
  microScale01: number,
  directional01: number,
  structure01: number,
  haloSuppress01: number
): Float32Array {
  // Band-pass radii
  const r1 = Math.max(1, Math.round(lerp(1, 2, microScale01))); // fine blur
  const r2 = Math.max(r1 + 1, Math.round(lerp(3, 6, microScale01))); // coarse blur

  const blur1 = boxBlur(luma, w, h, r1);
  const blur2 = boxBlur(luma, w, h, r2);

  // Micro band-pass (mid detail)
  const micro = new Float32Array(luma.length);
  // Structure (folds)
  const structure = new Float32Array(luma.length);

  for (let i = 0; i < luma.length; i++) {
    micro[i] = blur1[i] - blur2[i];
    structure[i] = luma[i] - blur2[i];
  }

  // Directionality weight based on anisotropy proxy from Sobel magnitude
  const mag = computeSobelMag(blur1, w, h);
  const out = new Float32Array(luma.length);

  const microK = lerp(0, 1.1, microAmount01);
  const structK = lerp(0, 0.85, structure01);
  const dirK = lerp(0.35, 1.0, directional01);

  // Safety clamp for micro to avoid fake grain
  const microClamp = lerp(0.020, 0.010, haloSuppress01);

  for (let i = 0; i < luma.length; i++) {
    const e = mag[i];
    const dirW = clamp01((e - 0.02) / 0.25) * dirK; // more near edges/texture
    const m = Math.max(-microClamp, Math.min(microClamp, micro[i])) * microK * (0.45 + 0.55 * dirW);
    const s = structure[i] * structK * 0.55;
    out[i] = clamp01(luma[i] + m + s);
  }

  return out;
}

function rgbToYuv(r: number, g: number, b: number): [number, number, number] {
  // input linear 0..1
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const u = (b - y) * 0.5389; // scaled
  const v = (r - y) * 0.6350;
  return [y, u, v];
}

function yuvToRgb(y: number, u: number, v: number): [number, number, number] {
  const r = y + v / 0.6350;
  const b = y + u / 0.5389;
  const g = (y - 0.2126 * r - 0.0722 * b) / 0.7152;
  return [r, g, b];
}

function blurChroma(u: Float32Array, v: Float32Array, w: number, h: number, strength01: number): [Float32Array, Float32Array] {
  if (strength01 <= 0) return [u.slice(), v.slice()];
  const radius = Math.round(lerp(1, 3, strength01));
  const ub = boxBlur(u, w, h, radius);
  const vb = boxBlur(v, w, h, radius);
  const k = lerp(0.35, 0.85, strength01);
  for (let i = 0; i < u.length; i++) {
    ub[i] = lerp(u[i], ub[i], k);
    vb[i] = lerp(v[i], vb[i], k);
  }
  return [ub, vb];
}

function residualView(orig: Uint8ClampedArray, out: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const res = new Uint8ClampedArray(orig.length);
  for (let i = 0; i < orig.length; i += 4) {
    const dr = Math.abs(out[i] - orig[i]);
    const dg = Math.abs(out[i + 1] - orig[i + 1]);
    const db = Math.abs(out[i + 2] - orig[i + 2]);
    // weighted diff
    const d = Math.min(255, Math.round(0.30 * dr + 0.59 * dg + 0.11 * db) * 3);
    res[i] = d; res[i + 1] = d; res[i + 2] = d; res[i + 3] = 255;
  }
  return res;
}

function processRGBA(inputRGBA: Uint8ClampedArray, w: number, h: number, params: XRayParams): Uint8ClampedArray {
  const n = w * h;

  // Convert to linear and split into YUV
  const Y = new Float32Array(n);
  const U = new Float32Array(n);
  const V = new Float32Array(n);

  for (let i = 0, p = 0; i < inputRGBA.length; i += 4, p++) {
    const r = srgbToLin(inputRGBA[i]);
    const g = srgbToLin(inputRGBA[i + 1]);
    const b = srgbToLin(inputRGBA[i + 2]);
    const [y, u, v] = rgbToYuv(r, g, b);
    Y[p] = y;
    U[p] = u;
    V[p] = v;
  }

  const deblock = to01(params.deblock);
  const dering = to01(params.dering);
  const dehalo = to01(params.dehalo);
  const denoiseL = to01(params.denoiseLuma);
  const denoiseC = to01(params.denoiseChroma);

  const microAmount = to01(params.microAmount);
  const microScale = to01(params.microScale);
  const directional = to01(params.directional);
  const structure = to01(params.structure);

  const shadowLift = to01(params.shadowLift);
  const highlightProtect = to01(params.highlightProtect);
  const gamma = to01(params.gamma);

  const haloSuppress = to01(params.haloSuppress);

  // 1) Chroma cleanup (for 4:2:0 artifacts)
  const [Uc, Vc] = blurChroma(U, V, w, h, denoiseC);

  // 2) Deblocking in luma (macroblocks)
  let y1 = deblockLuma(Y, w, h, deblock);

  // 3) Edge-aware denoise in luma (before detail)
  y1 = edgeAwareDenoiseLuma(y1, w, h, denoiseL);

  // 4) Deringing (near edges)
  y1 = deringLuma(y1, w, h, dering);

  // 5) Dehalo / halo suppression clamp
  y1 = dehaloLuma(y1, w, h, dehalo, haloSuppress);

  // 6) Tone (shadows/highlights/gamma) — improves fabric in dark areas
  y1 = applyTone(y1, shadowLift, highlightProtect, gamma);

  // 7) Texture + structure (fabric-friendly, limited)
  y1 = textureAndStructure(y1, w, h, microAmount, microScale, directional, structure, haloSuppress);

  // Rebuild RGB
  const out = new Uint8ClampedArray(inputRGBA.length);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const [r, g, b] = yuvToRgb(y1[p], Uc[p], Vc[p]);
    out[i] = linToSrgb(r);
    out[i + 1] = linToSrgb(g);
    out[i + 2] = linToSrgb(b);
    out[i + 3] = inputRGBA[i + 3]; // preserve alpha
  }

  // Residual mode is rendered here (still returns RGBA)
  if (params.viewMode === "RESIDUAL") {
    return residualView(inputRGBA, out, w, h);
  }

  return out;
}

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const { id, width, height, rgba, params } = ev.data;

  const input = new Uint8ClampedArray(rgba);
  const output = processRGBA(input, width, height, params);

  const res: WorkerResponse = {
    id,
    width,
    height,
    rgba: output.buffer,
  };

  // Transfer output buffer
  (self as any).postMessage(res, [res.rgba]);
};

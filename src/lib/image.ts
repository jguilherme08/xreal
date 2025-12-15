export type LoadedImage = {
  bitmap: ImageBitmap;
  width: number;
  height: number;
};

export async function loadImageFromFile(file: File): Promise<LoadedImage> {
  const bitmap = await createImageBitmap(file, { colorSpaceConversion: "default" });
  return { bitmap, width: bitmap.width, height: bitmap.height };
}

export function fitIntoBox(srcW: number, srcH: number, maxW: number, maxH: number) {
  const r = Math.min(maxW / srcW, maxH / srcH, 1);
  return { w: Math.max(1, Math.floor(srcW * r)), h: Math.max(1, Math.floor(srcH * r)) };
}

export function canvasToRGBA(canvas: HTMLCanvasElement): Uint8ClampedArray {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context not available");
  const { width, height } = canvas;
  const img = ctx.getImageData(0, 0, width, height);
  return img.data;
}

export function putRGBA(canvas: HTMLCanvasElement, rgba: Uint8ClampedArray, w: number, h: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context not available");
  const img = new ImageData(rgba, w, h);
  ctx.putImageData(img, 0, 0);
}

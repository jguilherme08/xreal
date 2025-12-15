export type SourcePreset = "IPHONE_PRINT" | "INSTAGRAM_FRAME";

export type ViewMode = "PROCESSED" | "ORIGINAL" | "SPLIT" | "RESIDUAL";

export type XRayParams = {
  preset: SourcePreset;

  // Artifact removal
  deblock: number;        // 0..100
  dering: number;         // 0..100
  dehalo: number;         // 0..100

  // Denoise
  denoiseLuma: number;    // 0..100
  denoiseChroma: number;  // 0..100

  // Detail / texture
  microAmount: number;    // 0..100
  microScale: number;     // 0..100 (controls band-pass radii)
  directional: number;    // 0..100
  structure: number;      // 0..100

  // Tone protection
  shadowLift: number;     // 0..100
  highlightProtect: number; // 0..100
  gamma: number;          // 0..100 (50 = neutral)

  // Safety
  haloSuppress: number;   // 0..100

  // View
  viewMode: ViewMode;
  splitPos: number;       // 0..100
};

export type WorkerRequest = {
  id: string;
  width: number;
  height: number;
  rgba: ArrayBuffer; // Uint8ClampedArray buffer
  params: XRayParams;
};

export type WorkerResponse = {
  id: string;
  width: number;
  height: number;
  rgba: ArrayBuffer; // Uint8ClampedArray buffer
};

import type { XRayParams, SourcePreset } from "@/lib/types";

const base = {
  // Artifact removal
  deblock: 35,
  dering: 40,
  dehalo: 35,

  // Denoise
  denoiseLuma: 18,
  denoiseChroma: 28,

  // Detail
  microAmount: 35,
  microScale: 55,
  directional: 45,
  structure: 22,

  // Tone
  shadowLift: 10,
  highlightProtect: 35,
  gamma: 50,

  // Safety
  haloSuppress: 55,

  // View
  viewMode: "PROCESSED" as const,
  splitPos: 50,
};

export function defaultParams(preset: SourcePreset): XRayParams {
  if (preset === "IPHONE_PRINT") {
    return {
      preset,
      ...base,
      // Prints tend to have oversharpen/halos; prioritize cleaning.
      deblock: 18,
      dering: 55,
      dehalo: 55,
      denoiseLuma: 10,
      denoiseChroma: 18,
      microAmount: 18,     // keep low to avoid “fake grain” on UI/text
      microScale: 40,
      directional: 20,
      structure: 18,
      shadowLift: 8,
      highlightProtect: 45,
      haloSuppress: 70,
      gamma: 50,
      viewMode: "PROCESSED",
      splitPos: 50,
    };
  }

  // INSTAGRAM_FRAME
  return {
    preset,
    ...base,
    // IG frames: blockiness + chroma artifacts + ringing
    deblock: 55,
    dering: 45,
    dehalo: 28,
    denoiseLuma: 22,
    denoiseChroma: 38,
    microAmount: 42,      // allow texture reveal (fabric) with limits
    microScale: 60,
    directional: 55,
    structure: 28,
    shadowLift: 12,
    highlightProtect: 40,
    haloSuppress: 55,
    gamma: 52,
    viewMode: "PROCESSED",
    splitPos: 50,
  };
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ViewMode, XRayParams } from "@/lib/types";
import { canvasToRGBA, fitIntoBox, putRGBA } from "@/lib/image";
import { processXRay } from "@/lib/workerClient";

type Props = {
  params: XRayParams;
  onParamsChange: (patch: Partial<XRayParams>) => void;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function ImageStage({ params }: Props) {
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep original image pixels and processed pixels
  const [origRGBA, setOrigRGBA] = useState<Uint8ClampedArray | null>(null);
  const [processedRGBA, setProcessedRGBA] = useState<Uint8ClampedArray | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  const canProcess = !!origRGBA && !!dims;

  async function handleFile(file: File) {
    setError(null);
    setLoading(true);
    setFileName(file.name);

    try {
      const bitmap = await createImageBitmap(file, { colorSpaceConversion: "default" });

      // Bound preview to keep processing reasonable on CPU (good for prints/frames)
      const maxSide = 1600;
      const { w, h } = fitIntoBox(bitmap.width, bitmap.height, maxSide, maxSide);

      const origCanvas = origCanvasRef.current!;
      origCanvas.width = w;
      origCanvas.height = h;

      const octx = origCanvas.getContext("2d", { willReadFrequently: true })!;
      octx.clearRect(0, 0, w, h);
      octx.drawImage(bitmap, 0, 0, w, h);

      const rgba = canvasToRGBA(origCanvas);
      setOrigRGBA(new Uint8ClampedArray(rgba)); // copy
      setProcessedRGBA(null);
      setDims({ w, h });
    } catch (e: any) {
      setError(e?.message ?? "Falha ao carregar imagem");
    } finally {
      setLoading(false);
    }
  }

  async function runProcessing(currentParams: XRayParams) {
    if (!origRGBA || !dims) return;
    setLoading(true);
    setError(null);
    try {
      const out = await processXRay(new Uint8ClampedArray(origRGBA), dims.w, dims.h, currentParams);
      setProcessedRGBA(out);
    } catch (e: any) {
      setError(e?.message ?? "Falha no processamento");
    } finally {
      setLoading(false);
    }
  }

  // Reprocess when params change (except split position)
  useEffect(() => {
    if (!canProcess) return;

    const p = params;
    // debounce: avoid reprocessing too often when dragging sliders
    const t = setTimeout(() => {
      runProcessing(p);
    }, 120);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canProcess,
    params.deblock,
    params.dering,
    params.dehalo,
    params.denoiseLuma,
    params.denoiseChroma,
    params.microAmount,
    params.microScale,
    params.directional,
    params.structure,
    params.shadowLift,
    params.highlightProtect,
    params.gamma,
    params.haloSuppress,
    params.viewMode,
  ]);

  // Draw view canvas for current mode
  useEffect(() => {
    const viewCanvas = viewCanvasRef.current;
    if (!viewCanvas || !dims) return;

    viewCanvas.width = dims.w;
    viewCanvas.height = dims.h;

    const vctx = viewCanvas.getContext("2d")!;
    vctx.clearRect(0, 0, dims.w, dims.h);

    if (!origRGBA) return;

    const mode: ViewMode = params.viewMode;

    const drawRGBA = (rgba: Uint8ClampedArray) => {
      putRGBA(viewCanvas, rgba, dims.w, dims.h);
    };

    if (mode === "ORIGINAL") {
      drawRGBA(origRGBA);
      return;
    }

    if (!processedRGBA) {
      // while processing, show original
      drawRGBA(origRGBA);
      return;
    }

    if (mode === "PROCESSED" || mode === "RESIDUAL") {
      drawRGBA(processedRGBA);
      return;
    }

    if (mode === "SPLIT") {
      // Split: left original, right processed
      const splitX = Math.floor((clamp(params.splitPos, 0, 100) / 100) * dims.w);

      // draw original first
      drawRGBA(origRGBA);

      // draw processed clipped
      vctx.save();
      vctx.beginPath();
      vctx.rect(splitX, 0, dims.w - splitX, dims.h);
      vctx.clip();

      // put processed pixels into same canvas
      const img = new ImageData(processedRGBA, dims.w, dims.h);
      vctx.putImageData(img, 0, 0);
      vctx.restore();

      // split line
      vctx.save();
      vctx.strokeStyle = "rgba(255,255,255,0.7)";
      vctx.lineWidth = 2;
      vctx.beginPath();
      vctx.moveTo(splitX + 0.5, 0);
      vctx.lineTo(splitX + 0.5, dims.h);
      vctx.stroke();
      vctx.restore();
      return;
    }
  }, [origRGBA, processedRGBA, dims, params.viewMode, params.splitPos]);

  async function downloadPNG() {
    const viewCanvas = viewCanvasRef.current;
    if (!viewCanvas) return;
    const blob: Blob | null = await new Promise((resolve) => viewCanvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName ? fileName.replace(/\.[^/.]+$/, "") + "-xray.png" : "xray.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex h-full w-full flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-lg font-semibold">X-Ray Real (Determinístico)</div>
          <div className="text-sm text-zinc-400">
            Otimizado para prints de iPhone e frames do Instagram. Sem IA generativa.
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800">
            <input
              className="hidden"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.currentTarget.value = "";
              }}
            />
            Carregar imagem
          </label>

          <button
            disabled={!processedRGBA || loading}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm hover:bg-zinc-900 disabled:opacity-50"
            onClick={() => void downloadPNG()}
          >
            Exportar PNG
          </button>
        </div>
      </div>

      <div className="flex-1 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-3">
        <div className="flex h-full w-full items-center justify-center">
          <div className="relative w-full">
            <canvas
              ref={viewCanvasRef}
              className="mx-auto max-h-[70vh] w-full rounded-xl bg-zinc-950"
            />

            {loading ? (
              <div className="absolute inset-0 grid place-items-center rounded-xl bg-zinc-950/50 backdrop-blur-sm">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200">
                  Processando…
                </div>
              </div>
            ) : null}

            {!origRGBA && !loading ? (
              <div className="absolute inset-0 grid place-items-center rounded-xl">
                <div className="max-w-md space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 text-center">
                  <div className="text-sm font-semibold">Dica para Instagram/frames</div>
                  <div className="text-sm text-zinc-400">
                    Para tecido, prefira frame menos borrado (sem motion blur) e com resolução maior.
                    Se aparecer “ondas” (moiré), aumente Deblocking/Deringing e reduza Microtexture.
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {error ? (
          <div className="mt-3 rounded-lg border border-red-900/50 bg-red-950/40 p-3 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-3 text-xs text-zinc-500">
          Modo Residual mostra apenas o que foi adicionado/removido — útil para confirmar que não está “inventando textura”.
        </div>
      </div>

      {/* hidden canvas to keep original in memory */}
      <canvas ref={origCanvasRef} className="hidden" />
    </div>
  );
}

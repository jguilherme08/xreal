"use client";

import type { SourcePreset, ViewMode, XRayParams } from "@/lib/types";

type Props = {
  params: XRayParams;
  onChange: (patch: Partial<XRayParams>) => void;
  onResetPreset: (preset: SourcePreset) => void;
  disabled?: boolean;
};

function SliderRow({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  hint,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium text-zinc-200">{label}</div>
        <div className="text-xs tabular-nums text-zinc-400">{value}</div>
      </div>
      <input
        disabled={disabled}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-zinc-200"
      />
      {hint ? <div className="text-xs text-zinc-500">{hint}</div> : null}
    </div>
  );
}

export default function ControlPanel({ params, onChange, onResetPreset, disabled }: Props) {
  return (
    <div className="h-full w-full space-y-5 p-4">
      <div className="space-y-3">
        <div className="text-base font-semibold">Configuração</div>

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={disabled}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800 disabled:opacity-50"
            onClick={() => onResetPreset("IPHONE_PRINT")}
            title="Melhor para prints/screenshot com halos"
          >
            Preset: iPhone Print
          </button>
          <button
            disabled={disabled}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800 disabled:opacity-50"
            onClick={() => onResetPreset("INSTAGRAM_FRAME")}
            title="Melhor para frames do Instagram (compressão)"
          >
            Preset: Instagram Frame
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            disabled={disabled}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
            value={params.viewMode}
            onChange={(e) => onChange({ viewMode: e.target.value as ViewMode })}
          >
            <option value="PROCESSED">Processado</option>
            <option value="ORIGINAL">Original</option>
            <option value="SPLIT">Split</option>
            <option value="RESIDUAL">Residual</option>
          </select>

          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
            <div className="text-xs text-zinc-400">Split</div>
            <input
              disabled={disabled || params.viewMode !== "SPLIT"}
              type="range"
              min={0}
              max={100}
              value={params.splitPos}
              onChange={(e) => onChange({ splitPos: Number(e.target.value) })}
              className="w-full accent-zinc-200"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="text-sm font-semibold text-zinc-200">Limpeza (print/frame)</div>

        <SliderRow
          disabled={disabled}
          label="Deblocking"
          value={params.deblock}
          onChange={(v) => onChange({ deblock: v })}
          hint="Remove macroblocos (vídeo/IG). Aumente se ver blocos 8×8/16×16."
        />
        <SliderRow
          disabled={disabled}
          label="Deringing"
          value={params.dering}
          onChange={(v) => onChange({ dering: v })}
          hint="Reduz ondas/halo perto de bordas (comum em print e H.264)."
        />
        <SliderRow
          disabled={disabled}
          label="Dehalo"
          value={params.dehalo}
          onChange={(v) => onChange({ dehalo: v })}
          hint="Remove contorno branco/preto em bordas oversharpen."
        />
      </div>

      <div className="space-y-4">
        <div className="text-sm font-semibold text-zinc-200">Ruído</div>

        <SliderRow
          disabled={disabled}
          label="Denoise (Luma)"
          value={params.denoiseLuma}
          onChange={(v) => onChange({ denoiseLuma: v })}
          hint="Antes da textura. Se exagerar, some a trama."
        />
        <SliderRow
          disabled={disabled}
          label="Denoise (Chroma)"
          value={params.denoiseChroma}
          onChange={(v) => onChange({ denoiseChroma: v })}
          hint="Remove manchas de cor (4:2:0). Ajuda muito em frames."
        />
      </div>

      <div className="space-y-4">
        <div className="text-sm font-semibold text-zinc-200">Textura (tecido)</div>

        <SliderRow
          disabled={disabled}
          label="Microtexture Amount"
          value={params.microAmount}
          onChange={(v) => onChange({ microAmount: v })}
          hint="Revela trama que já existe. Se aparecer 'grão falso', reduza."
        />
        <SliderRow
          disabled={disabled}
          label="Microtexture Scale"
          value={params.microScale}
          onChange={(v) => onChange({ microScale: v })}
          hint="Controle do passa-faixa. Baixo=fino, alto=médio."
        />
        <SliderRow
          disabled={disabled}
          label="Directional Strength"
          value={params.directional}
          onChange={(v) => onChange({ directional: v })}
          hint="Reforça textura respeitando orientação local (mais natural em tecido)."
        />
        <SliderRow
          disabled={disabled}
          label="Structure (Folds)"
          value={params.structure}
          onChange={(v) => onChange({ structure: v })}
          hint="Realça dobras/volume sem inventar textura."
        />
      </div>

      <div className="space-y-4">
        <div className="text-sm font-semibold text-zinc-200">Tonalidade e segurança</div>

        <SliderRow
          disabled={disabled}
          label="Shadow Lift"
          value={params.shadowLift}
          onChange={(v) => onChange({ shadowLift: v })}
          hint="Abre sombras (onde há detalhe)."
        />
        <SliderRow
          disabled={disabled}
          label="Highlight Protection"
          value={params.highlightProtect}
          onChange={(v) => onChange({ highlightProtect: v })}
          hint="Protege brilhos (seda/cetim) para não virar 'plástico'."
        />
        <SliderRow
          disabled={disabled}
          label="Gamma"
          value={params.gamma}
          onChange={(v) => onChange({ gamma: v })}
          hint="50 = neutro. Aumente levemente para tecidos escuros."
        />
        <SliderRow
          disabled={disabled}
          label="Halo Suppression"
          value={params.haloSuppress}
          onChange={(v) => onChange({ haloSuppress: v })}
          hint="Evita contornos artificiais após o realce."
        />
      </div>
    </div>
  );
}

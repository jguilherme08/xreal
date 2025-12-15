"use client";

import { useMemo, useState } from "react";
import ControlPanel from "@/components/ControlPanel";
import ImageStage from "@/components/ImageStage";
import { defaultParams } from "@/lib/presets";
import type { SourcePreset, XRayParams } from "@/lib/types";

export default function Page() {
  const [params, setParams] = useState<XRayParams>(() => defaultParams("INSTAGRAM_FRAME"));

  const onResetPreset = (preset: SourcePreset) => {
    setParams(defaultParams(preset));
  };

  return (
    <main className="h-full w-full">
      <div className="mx-auto flex h-full max-w-7xl flex-col md:grid md:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-h-0">
          <ImageStage
            params={params}
            onParamsChange={(patch) => setParams((p) => ({ ...p, ...patch }))}
          />
        </section>

        <aside className="min-h-0 border-t border-zinc-800 md:border-l md:border-t-0">
          <ControlPanel
            params={params}
            onChange={(patch) => setParams((p) => ({ ...p, ...patch }))}
            onResetPreset={onResetPreset}
            disabled={false}
          />
        </aside>
      </div>
    </main>
  );
}

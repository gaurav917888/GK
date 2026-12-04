import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ContentFile } from "./types";
import { buildModel, type Model } from "./content";
import { cmsStore, usePersisted } from "./storage";

const Ctx = createContext<Model | null>(null);
export function useModel(): Model {
  const m = useContext(Ctx);
  if (!m) throw new Error("Model not ready");
  return m;
}

export function ModelProvider({ children }: { children: ReactNode }) {
  const [file, setFile] = useState<ContentFile | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [cms] = usePersisted(cmsStore);
  useEffect(() => {
    import("../data/content.json").then((m) => setFile((m.default || m) as unknown as ContentFile)).catch((e) => setErr(String(e)));
  }, []);
  const model = useMemo(() => (file ? buildModel(file, cms) : null), [file, cms]);
  if (err) return <div className="p-8 text-hi">Could not load the content dataset: {err}</div>;
  if (!model) return (
    <div className="flex min-h-screen items-center justify-center bg-bg text-muted" role="status">
      <div className="text-center">
        <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
        <p className="text-sm">Loading study library…</p>
      </div>
    </div>
  );
  return <Ctx.Provider value={model}>{children}</Ctx.Provider>;
}

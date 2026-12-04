import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon, { type IconName } from "./Icon";
import { A, Segmented, useMedia } from "./ui";
import { navigate, useRoute } from "../lib/router";
import { DEFAULT_SETTINGS, exportUserData, importUserData, clearUserData, settingsStore, usePersisted, type Settings } from "../lib/storage";
import { bumpFont, setViewMode } from "../lib/view";
import { CATEGORIES } from "../lib/curated";
import { SearchResults } from "./SearchResults";
import { ReadingControls } from "./ReadingControls";

export const NAV: { to: string; label: string; icon: IconName; match: (p: string[]) => boolean; short: string }[] = [
  { to: "/", label: "Home", short: "Home", icon: "home", match: (p) => p.length === 0 },
  { to: "/daily", label: "Daily Current Affairs", short: "Daily", icon: "calendar", match: (p) => p[0] === "daily" },
  { to: "/monthly", label: "Monthly Current Affairs", short: "Monthly", icon: "calendarDays", match: (p) => p[0] === "monthly" },
  { to: "/topics", label: "Important Topics", short: "Topics", icon: "network", match: (p) => p[0] === "topics" || p[0] === "topic" },
  { to: "/static", label: "Static General Awareness", short: "Static GA", icon: "globe", match: (p) => p[0] === "static" },
  { to: "/banking", label: "Banking Awareness", short: "Banking", icon: "landmark", match: (p) => p[0] === "banking" },
  { to: "/revision", label: "Revision Library", short: "Revision", icon: "library", match: (p) => p[0] === "revision" },
  { to: "/bookmarks", label: "Bookmarks", short: "Saved", icon: "bookmark", match: (p) => p[0] === "bookmarks" },
];

function ThemeButton({ s }: { s: Settings }) {
  const next = s.theme === "light" ? "dark" : s.theme === "dark" ? "system" : "light";
  const icon: IconName = s.theme === "light" ? "sun" : s.theme === "dark" ? "moon" : "monitor";
  return (
    <button className="btn btn-ghost btn-icon" title={`Theme: ${s.theme}. Click for ${next}.`} aria-label={`Theme: ${s.theme}. Switch to ${next}`} onClick={() => settingsStore.set((x) => ({ ...x, theme: next }))}>
      <Icon name={icon} />
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [s, setS] = usePersisted(settingsStore);
  const route = useRoute();
  const wide = useMedia("(min-width: 1024px)");
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const fs = useFullscreen();
  const reading = s.viewMode === "reading";

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === "/" && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName || "")) { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === "Escape") { setSearchOpen(false); setSettingsOpen(false); setNavOpen(false); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  useEffect(() => { setNavOpen(false); }, [route.raw]);

  const collapsed = s.sidebarCollapsed;
  const showSide = wide && !reading && !fs.immersive;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">Skip to content</a>
      {showSide && (
        <aside className={`fixed inset-y-0 left-0 z-30 flex flex-col border-r border-side-line bg-side-bg text-side-ink transition-[width] duration-200 ${collapsed ? "w-[4.25rem]" : "w-64"}`} aria-label="Primary">
          <div className={`flex h-14 items-center border-b border-side-line ${collapsed ? "justify-center" : "gap-2.5 px-4"}`}>
            <Brand collapsed={collapsed} />
          </div>
          <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
            <ul className="space-y-0.5">
              {NAV.map((n) => {
                const on = n.match(route.path);
                return (
                  <li key={n.to}>
                    <A to={n.to} title={collapsed ? n.label : undefined} className={`flex min-h-10 items-center rounded-md text-[0.875rem] font-medium transition-colors ${collapsed ? "justify-center" : "gap-3 px-3"} ${on ? "bg-side-active-bg font-bold text-side-active-ink" : "text-side-ink/85 hover:bg-white/10 hover:text-white"}`}>
                      <Icon name={n.icon} size={18} fill={on && n.icon === "bookmark"} /><span className={collapsed ? "sr-only" : ""}>{n.label}</span>
                    </A>
                  </li>
                );
              })}
            </ul>
            <div className="my-3 border-t border-side-line" />
            <A to="/manage" title={collapsed ? "Content Manager" : undefined} className={`flex min-h-10 items-center rounded-md text-[0.8125rem] ${collapsed ? "justify-center" : "gap-3 px-3"} ${route.path[0] === "manage" ? "bg-side-active-bg font-bold text-side-active-ink" : "text-side-muted hover:bg-white/10 hover:text-white"}`}>
              <Icon name="database" size={17} /><span className={collapsed ? "sr-only" : ""}>Content Manager</span>
            </A>
          </nav>
          <div className={`border-t border-side-line p-2 ${collapsed ? "text-center" : ""}`}>
            <button className={`btn btn-ghost w-full text-side-ink hover:!bg-white/10 ${collapsed ? "btn-icon" : "justify-start"}`} onClick={() => setS({ ...s, sidebarCollapsed: !collapsed })} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
              <Icon name="sidebar" size={17} />{!collapsed && <span>Collapse sidebar</span>}
            </button>
          </div>
        </aside>
      )}

      <div className={showSide ? (collapsed ? "pl-[4.25rem]" : "pl-64") : ""} style={{ transition: "padding .2s" }}>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-1.5 border-b border-line bg-bg/90 px-3 backdrop-blur sm:px-5 no-print">
          {!showSide && (
            <button className="btn btn-ghost btn-icon" onClick={() => setNavOpen(true)} aria-label="Open navigation menu"><Icon name="menu" /></button>
          )}
          {!showSide && <A to="/" className="mr-1 flex items-center gap-2"><Brand collapsed={!reading} small /></A>}
          <button className="btn min-w-0 flex-1 justify-start gap-2 px-3 text-muted sm:max-w-md sm:flex-none sm:basis-[24rem]" onClick={() => setSearchOpen(true)} aria-label="Search (press slash)">
            <Icon name="search" size={16} /><span className="truncate">Search topics, news, facts…</span>
            <kbd className="ml-auto hidden rounded border border-line-strong px-1.5 text-[0.625rem] sm:inline">/</kbd>
          </button>
          <div className="ml-auto flex items-center gap-0.5">
            {reading && (
              <>
                <button className="btn btn-ghost btn-icon" onClick={() => bumpFont(-1)} aria-label="Decrease text size"><span className="text-xs font-bold">A−</span></button>
                <button className="btn btn-ghost btn-icon" onClick={() => bumpFont(1)} aria-label="Increase text size"><span className="text-base font-bold">A+</span></button>
              </>
            )}
            <button className={`btn btn-icon ${reading ? "border-accent bg-accent-soft text-accent" : "btn-ghost"}`} aria-pressed={reading} onClick={() => setViewMode(reading ? "normal" : "reading")} title={reading ? "Exit Reading Mode" : "Reading Mode"} aria-label={reading ? "Exit Reading Mode" : "Enter Reading Mode"}><Icon name="bookOpen" /></button>
            <button className={`btn btn-icon ${fs.on ? "border-accent bg-accent-soft text-accent" : "btn-ghost"}`} onClick={fs.toggle} aria-pressed={fs.on} title={fs.on ? "Exit full screen" : "Full screen"} aria-label={fs.on ? "Exit full screen" : "Enter full screen"}><Icon name={fs.on ? "minimize" : "maximize"} /></button>
            <ThemeButton s={s} />
            <button className="btn btn-ghost btn-icon" onClick={() => setSettingsOpen(true)} aria-label="Settings"><Icon name="sliders" /></button>
          </div>
        </header>
        <main id="main" className={`mx-auto pl-4 pr-12 pb-28 pt-5 sm:pl-6 sm:pr-14 lg:pb-14 ${reading ? "" : "max-w-[1180px]"}`} style={reading ? { maxWidth: "calc(var(--rw) + 4.5rem)" } : undefined}>
          {children}
        </main>
      </div>

      {!wide && !reading && !fs.immersive && (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] no-print" aria-label="Quick navigation">
          {[NAV[0], NAV[1], NAV[3], NAV[6], NAV[7]].map((n) => {
            const on = n.match(route.path);
            return (
              <A key={n.to} to={n.to} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium ${on ? "text-accent" : "text-muted"}`}>
                <Icon name={n.icon} size={20} fill={on && n.icon === "bookmark"} />{n.short}
              </A>
            );
          })}
        </nav>
      )}

      {navOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="sheet-in absolute inset-0 bg-black/40" onClick={() => setNavOpen(false)} />
          <div className="sheet-in absolute inset-y-0 left-0 flex w-[19rem] max-w-[88vw] flex-col bg-surface shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-line px-4"><Brand /><button className="btn btn-ghost btn-icon" onClick={() => setNavOpen(false)} aria-label="Close menu"><Icon name="x" /></button></div>
            <nav className="flex-1 overflow-y-auto p-2">
              {NAV.map((n) => <A key={n.to} to={n.to} className={`flex min-h-12 items-center gap-3 rounded-md px-3 text-[0.9375rem] ${n.match(route.path) ? "bg-accent-soft font-semibold text-accent" : ""}`}><Icon name={n.icon} />{n.label}</A>)}
              <div className="my-2 border-t border-line" />
              <A to="/manage" className="flex min-h-12 items-center gap-3 rounded-md px-3 text-[0.9375rem] text-muted"><Icon name="database" />Content Manager</A>
            </nav>
          </div>
        </div>
      )}
      {fs.immersive && <div className="fixed bottom-4 right-4 z-40 rounded-md bg-ink px-3 py-1.5 text-xs text-bg shadow-lg">Full-screen view · <button className="font-semibold underline" onClick={fs.toggle}>Exit</button></div>}
      {searchOpen && <SearchPalette onClose={() => setSearchOpen(false)} />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
      <ReadingControls reading={reading} isArticle={route.path[0] === "article"} />
    </div>
  );
}

/** Native Fullscreen API where permitted; otherwise an in-page "immersive" mode that hides the navigation chrome. */
function useFullscreen() {
  const [native, setNative] = useState(false);
  const [immersive, setImmersive] = useState(false);
  useEffect(() => {
    const f = () => setNative(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const toggle = async () => {
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => undefined); return; }
    if (immersive) { setImmersive(false); return; }
    try {
      if (!document.documentElement.requestFullscreen) throw new Error("unsupported");
      await document.documentElement.requestFullscreen();
    } catch { setImmersive(true); }
  };
  return { on: native || immersive, immersive, toggle };
}

export function Brand({ collapsed, small }: { collapsed?: boolean; small?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-hl font-serif text-[1rem] font-extrabold text-[#15114a]" aria-hidden="true">GA</span>
      {!collapsed && !small && <span className="leading-tight"><span className="block font-serif text-[1rem] font-extrabold tracking-tight">GA Mains Desk</span><span className="block text-[0.6875rem] opacity-70">Banking revision system</span></span>}
    </span>
  );
}

function SearchPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-0 sm:p-6 sm:pt-[8vh]" role="dialog" aria-modal="true" aria-label="Search">
      <div className="sheet-in absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="sheet-in relative flex h-full w-full max-w-2xl flex-col overflow-hidden bg-bg shadow-2xl sm:h-auto sm:max-h-[84vh] sm:rounded-xl sm:border sm:border-line">
        <form className="flex items-center gap-2 border-b border-line px-3" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { navigate(`/search?q=${encodeURIComponent(q.trim())}`); onClose(); } }}>
          <Icon name="search" className="text-faint" />
          <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search RBI, repo rate, PM-KISAN, “Rs 5,070”…" className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none" aria-label="Search query" />
          {q && <button type="button" className="btn btn-ghost btn-icon" onClick={() => setQ("")} aria-label="Clear"><Icon name="x" size={16} /></button>}
          <button type="button" className="btn btn-sm" onClick={onClose}>Esc</button>
        </form>
        <div className="flex-1 overflow-y-auto p-3">
          <SearchResults q={q} compact onPick={onClose} />
          {q.trim() && <div className="mt-3 text-center"><A to={`/search?q=${encodeURIComponent(q.trim())}`} onClick={onClose} className="btn btn-sm">Open full results page</A></div>}
        </div>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="flex flex-col gap-1.5 border-b border-line py-3 last:border-0"><div><div className="text-[0.875rem] font-medium">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div><div>{children}</div></div>;
}
function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [s, setS] = usePersisted(settingsStore);
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportUserData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ga-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
  };
  const doImport = async (f: File) => {
    try { const r = importUserData(JSON.parse(await f.text())); setMsg(r.message); } catch { setMsg("That file is not valid JSON."); }
  };
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="sheet-in absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="sheet-in absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-2xl">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4"><h2 className="font-sans text-base font-semibold">Settings</h2><button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close settings"><Icon name="x" /></button></div>
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          <Row label="Default viewing mode" hint="Normal Mode is the full interface; Reading Mode removes everything except the text."><Segmented label="View" value={s.viewMode} onChange={(v) => setViewMode(v)} options={[{ value: "normal", label: "Normal" }, { value: "reading", label: "Reading" }]} /></Row>
          <Row label="Theme"><Segmented label="Theme" value={s.theme} onChange={(v) => set("theme", v)} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} /></Row>
          <Row label={`Font size: ${s.fontSize}px`} hint="Scales the whole interface."><input type="range" min={14} max={22} step={1} value={s.fontSize} onChange={(e) => set("fontSize", Number(e.target.value))} className="w-full accent-[var(--accent)]" aria-label="Font size" /></Row>
          <Row label="Reading width"><Segmented label="Reading width" value={s.readingWidth} onChange={(v) => set("readingWidth", v)} options={[{ value: "narrow", label: "Narrow" }, { value: "medium", label: "Medium" }, { value: "wide", label: "Wide" }]} /></Row>
          <Row label="Reading background" hint="Used only in Reading Mode."><Segmented label="Reading background" value={s.readingBg} onChange={(v) => set("readingBg", v)} options={[{ value: "auto", label: "Match theme" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} /></Row>
          <Row label="Layout density"><Segmented label="Density" value={s.density} onChange={(v) => set("density", v)} options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} /></Row>
          <Row label="Preferred content categories" hint="Nudges these categories up the home page. Leave empty for no preference.">
            <div className="flex flex-wrap gap-1.5">{CATEGORIES.map((c) => { const on = s.categories.includes(c); return <button key={c} aria-pressed={on} onClick={() => set("categories", on ? s.categories.filter((x) => x !== c) : [...s.categories, c])} className={`chip min-h-8 ${on ? "border-accent bg-accent-soft text-accent" : ""}`}>{c}</button>; })}</div>
          </Row>
          <Row label="Animations" hint="“System” follows your device's reduce-motion setting."><Segmented label="Animations" value={s.animations} onChange={(v) => set("animations", v)} options={[{ value: "on", label: "On" }, { value: "system", label: "System" }, { value: "reduced", label: "Off" }]} /></Row>
          <Row label="Backup and restore" hint="Exports bookmarks, notes, revision history, reading progress, imports and settings as JSON. The original dataset is not included. Nothing sensitive is stored.">
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-sm" onClick={doExport}><Icon name="download" size={14} />Export JSON</button>
              <button className="btn btn-sm" onClick={() => file.current?.click()}><Icon name="upload" size={14} />Import JSON</button>
              <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} />
            </div>
            {msg && <p className="mt-2 text-xs text-ok" role="status">{msg}</p>}
          </Row>
          <Row label="Reset" hint="Clears everything this app stored in this browser (settings, bookmarks, notes, revision data, imports).">
            <div className="flex gap-2">
              <button className="btn btn-sm" onClick={() => setS(DEFAULT_SETTINGS)}>Reset settings only</button>
              <button className="btn btn-sm text-hi" onClick={() => { if (confirm("Delete ALL saved bookmarks, notes, revision data and imports from this browser?")) { clearUserData(); setMsg("All local data cleared."); } }}><Icon name="trash" size={14} />Clear all data</button>
            </div>
          </Row>
        </div>
      </div>
    </div>
  );
}

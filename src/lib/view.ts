import { useEffect } from "react";
import { settingsStore, usePersisted, type Settings } from "./storage";

export function applySettings(s: Settings) {
  const root = document.documentElement;
  const dark = s.theme === "dark" || (s.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.view = s.viewMode;
  root.dataset.density = s.density;
  root.dataset.motion = s.animations;
  root.dataset.readbg = s.readingBg;
  root.style.setProperty("--fs", `${s.fontSize}px`);
  root.style.setProperty("--rw", s.readingWidth === "narrow" ? "36rem" : s.readingWidth === "wide" ? "56rem" : "44rem");
  root.style.colorScheme = dark ? "dark" : "light";
}
export function useApplySettings() {
  const [s] = usePersisted(settingsStore);
  useEffect(() => {
    applySettings(s);
    if (s.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const f = () => applySettings(settingsStore.get());
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [s]);
}
/** Switch view mode while keeping the reader at the same relative position. */
export function setViewMode(mode: Settings["viewMode"]) {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  const frac = window.scrollY / max;
  settingsStore.set((s) => ({ ...s, viewMode: mode }));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const nmax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, frac * nmax);
  }));
}
export function bumpFont(delta: number) {
  settingsStore.set((s) => ({ ...s, fontSize: Math.min(22, Math.max(14, s.fontSize + delta)) }));
}

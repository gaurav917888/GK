import { useEffect, useSyncExternalStore } from "react";

function getHash(): string {
  const h = window.location.hash.replace(/^#/, "");
  return h.startsWith("/") ? h : "/" + h;
}

const subs = new Set<() => void>();
const histSubs = new Set<() => void>();

export interface NavHistoryState {
  canBack: boolean;
  canForward: boolean;
  index: number;
  length: number;
}

let stack: string[] = [getHash()];
let stackIndex = 0;
let isStackJump = false;
let lastHistSnap: NavHistoryState = { canBack: false, canForward: false, index: 0, length: 1 };

function emitHistory() {
  lastHistSnap = {
    canBack: stackIndex > 0,
    canForward: stackIndex < stack.length - 1,
    index: stackIndex,
    length: stack.length,
  };
  histSubs.forEach((f) => f());
}

function recordCurrentHash(replace = false) {
  const cur = getHash();
  if (replace) {
    stack[stackIndex] = cur;
  } else if (stack[stackIndex] !== cur) {
    stack = stack.slice(0, stackIndex + 1);
    stack.push(cur);
    if (stack.length > 100) {
      stack = stack.slice(stack.length - 100);
    }
    stackIndex = stack.length - 1;
  }
  emitHistory();
}

window.addEventListener("hashchange", () => {
  if (isStackJump) {
    isStackJump = false;
  } else {
    recordCurrentHash(false);
  }
  subs.forEach((f) => f());
});

export interface Route {
  path: string[];
  query: URLSearchParams;
  raw: string;
}

let lastRaw = "";
let lastRoute: Route = { path: [], query: new URLSearchParams(), raw: "" };

function snapshot(): Route {
  const raw = getHash();
  if (raw === lastRaw) return lastRoute;
  const [p, q = ""] = raw.split("?");
  lastRaw = raw;
  lastRoute = {
    path: p.split("/").filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(q),
    raw,
  };
  return lastRoute;
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    snapshot,
    snapshot
  );
}

export function useNavHistory(): NavHistoryState {
  return useSyncExternalStore(
    (cb) => {
      histSubs.add(cb);
      return () => histSubs.delete(cb);
    },
    () => lastHistSnap,
    () => lastHistSnap
  );
}

export function navigate(to: string, replace = false) {
  const normalized = to.startsWith("/") ? to : "/" + to;
  const target = "#" + normalized;
  if (replace) {
    window.history.replaceState(null, "", target);
    recordCurrentHash(true);
    subs.forEach((f) => f());
  } else {
    window.location.hash = target;
  }
}

export function goBack() {
  if (stackIndex <= 0) return;
  stackIndex -= 1;
  isStackJump = true;
  window.location.hash = "#" + stack[stackIndex];
  emitHistory();
}

export function goForward() {
  if (stackIndex >= stack.length - 1) return;
  stackIndex += 1;
  isStackJump = true;
  window.location.hash = "#" + stack[stackIndex];
  emitHistory();
}

export function setQuery(key: string, value: string | null) {
  const r = snapshot();
  const q = new URLSearchParams(r.query);
  if (value) q.set(key, value);
  else q.delete(key);
  const qs = q.toString();
  navigate("/" + r.path.map(encodeURIComponent).join("/") + (qs ? "?" + qs : ""), true);
}

/** Scroll to top on path change (not on query changes). */
export function useScrollReset(key: string) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
}

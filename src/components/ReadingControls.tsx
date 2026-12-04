import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Icon from "./Icon";
import { goBack, goForward, useNavHistory } from "../lib/router";

interface ReadingControlsProps {
  reading: boolean;
  isArticle: boolean;
}

export function ReadingControls({ reading, isArticle }: ReadingControlsProps) {
  const hist = useNavHistory();
  const [scrollPct, setScrollPct] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);

  const syncScroll = useCallback(() => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    if (max <= 48) {
      setCanScroll(false);
      setScrollPct(0);
      return;
    }
    setCanScroll(true);
    setScrollPct(Math.min(1, Math.max(0, window.scrollY / max)));
  }, []);

  useEffect(() => {
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", syncScroll, { passive: true });
    const ro = new ResizeObserver(syncScroll);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", syncScroll);
      ro.disconnect();
    };
  }, [syncScroll]);

  // Alt + Left / Alt + Right keyboard shortcuts in Reading Mode
  useEffect(() => {
    if (!reading) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key === "ArrowLeft") {
        e.preventDefault();
        goBack();
      } else if (e.altKey && e.key === "ArrowRight") {
        e.preventDefault();
        goForward();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reading]);

  const scrollToFraction = (fraction: number, smooth = false) => {
    const clamped = Math.min(1, Math.max(0, fraction));
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: clamped * max, behavior: smooth ? "smooth" : "auto" });
  };

  const scrollByStep = (delta: number) => {
    window.scrollBy({ top: delta, behavior: "smooth" });
  };

  const stopHoldScroll = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHoldScroll = (dir: -1 | 1) => {
    stopHoldScroll();
    window.scrollBy({ top: dir * Math.round(window.innerHeight * 0.45), behavior: "smooth" });
    holdTimerRef.current = window.setInterval(() => {
      window.scrollBy({ top: dir * 65, behavior: "auto" });
    }, 55);
  };

  useEffect(() => () => stopHoldScroll(), []);

  const updateFromPointerY = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const frac = (clientY - rect.top) / Math.max(1, rect.height);
    scrollToFraction(frac, false);
  };

  const onTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointerY(e.clientY);
  };

  const onTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromPointerY(e.clientY);
  };

  const onTrackPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      {/* Bottom-corner Back / Forward Navigation Pill in Reading Mode */}
      {reading && (
        <div
          className={`fixed left-3 sm:left-4 z-40 flex items-center gap-1 rounded-full border border-line-strong bg-surface/95 p-1 shadow-lg backdrop-blur no-print ${
            isArticle ? "bottom-16" : "bottom-4"
          }`}
          role="navigation"
          aria-label="Reading mode history navigation"
        >
          <button
            type="button"
            className="btn btn-ghost btn-icon h-9 w-9 rounded-full"
            onClick={goBack}
            disabled={!hist.canBack}
            title="Go back (Alt + Left)"
            aria-label="Go back to previous page"
          >
            <Icon name="arrowLeft" size={16} />
          </button>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            className="btn btn-ghost btn-icon h-9 w-9 rounded-full"
            onClick={goForward}
            disabled={!hist.canForward}
            title="Go forward (Alt + Right)"
            aria-label="Go forward to next page"
          >
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
      )}

      {/* Right-Side Mouse-Free Vertical Scroller */}
      {canScroll && (
        <aside
          className="fixed right-2 sm:right-3 top-1/2 z-40 -translate-y-1/2 select-none no-print"
          aria-label="Page scroller"
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="flex h-11 w-8 flex-col items-center justify-center rounded-full border border-line-strong bg-surface/90 text-[0.625rem] font-bold text-accent shadow-md backdrop-blur hover:bg-surface-2"
              title="Show page scroller"
              aria-label="Expand right-side page scroller"
            >
              <Icon name="chevronLeft" size={14} />
              <span className="num leading-none">{Math.round(scrollPct * 100)}</span>
            </button>
          ) : (
            <div className="flex flex-col items-center gap-1 rounded-full border border-line-strong bg-surface/92 px-1 py-1.5 shadow-lg backdrop-blur">
              <button
                type="button"
                onClick={() => scrollToFraction(0, true)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
                title="Jump to top"
                aria-label="Scroll to top"
                disabled={scrollPct <= 0.005}
              >
                <span className="text-[0.625rem] font-extrabold leading-none">TOP</span>
              </button>

              <button
                type="button"
                onPointerDown={() => startHoldScroll(-1)}
                onPointerUp={stopHoldScroll}
                onPointerLeave={stopHoldScroll}
                onPointerCancel={stopHoldScroll}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    scrollByStep(-Math.round(window.innerHeight * 0.45));
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-bg text-ink hover:border-accent hover:text-accent active:scale-95"
                title="Scroll up (tap or hold)"
                aria-label="Scroll up"
                disabled={scrollPct <= 0.005}
              >
                <Icon name="chevronUp" size={16} />
              </button>

              {/* Draggable Vertical Track */}
              <div
                ref={trackRef}
                role="slider"
                tabIndex={0}
                aria-label="Scroll position"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(scrollPct * 100)}
                onPointerDown={onTrackPointerDown}
                onPointerMove={onTrackPointerMove}
                onPointerUp={onTrackPointerUp}
                onPointerCancel={onTrackPointerUp}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp" || e.key === "PageUp") {
                    e.preventDefault();
                    scrollByStep(-Math.round(window.innerHeight * 0.45));
                  } else if (e.key === "ArrowDown" || e.key === "PageDown") {
                    e.preventDefault();
                    scrollByStep(Math.round(window.innerHeight * 0.45));
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    scrollToFraction(0, true);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    scrollToFraction(1, true);
                  }
                }}
                className="relative my-1 flex h-36 sm:h-44 w-6 cursor-pointer touch-none items-center justify-center"
                title="Drag or click to scroll"
              >
                <div className="h-full w-1.5 rounded-full bg-line">
                  <div
                    className="w-full rounded-full bg-accent/55"
                    style={{ height: `${Math.round(scrollPct * 100)}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute left-1/2 h-6 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent bg-accent shadow-sm"
                  style={{ top: `${Math.min(94, Math.max(6, scrollPct * 100))}%` }}
                />
              </div>

              <button
                type="button"
                onPointerDown={() => startHoldScroll(1)}
                onPointerUp={stopHoldScroll}
                onPointerLeave={stopHoldScroll}
                onPointerCancel={stopHoldScroll}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    scrollByStep(Math.round(window.innerHeight * 0.45));
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-bg text-ink hover:border-accent hover:text-accent active:scale-95"
                title="Scroll down (tap or hold)"
                aria-label="Scroll down"
                disabled={scrollPct >= 0.995}
              >
                <Icon name="chevronDown" size={16} />
              </button>

              <button
                type="button"
                onClick={() => scrollToFraction(1, true)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
                title="Jump to bottom"
                aria-label="Scroll to bottom"
                disabled={scrollPct >= 0.995}
              >
                <span className="text-[0.625rem] font-extrabold leading-none">END</span>
              </button>

              <span className="num text-[0.625rem] font-semibold text-muted">
                {Math.round(scrollPct * 100)}%
              </span>

              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-faint hover:bg-surface-2 hover:text-ink"
                title="Hide scroller"
                aria-label="Collapse right-side page scroller"
              >
                <Icon name="chevronRight" size={13} />
              </button>
            </div>
          )}
        </aside>
      )}
    </>
  );
}

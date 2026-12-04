import { vi } from "vitest";

/** Overrides `navigator.userAgent` until the next `vi.restoreAllMocks()`. */
export function setUserAgent(ua: string) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(ua);
}

/** Replaces `window.matchMedia`; `matches` decides the result per query. */
export function mockMatchMedia(matches: (query: string) => boolean) {
  window.matchMedia = ((query: string) => ({
    matches: matches(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

export const IOS_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15";
export const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile";

/** Sets the jsdom viewport width and fires a `resize` event. */
export function resizeWindowTo(width: number) {
  window.innerWidth = width;
  window.dispatchEvent(new Event("resize"));
}

/**
 * Replaces ResizeObserver with one whose reported width the test controls.
 * Like browsers, it reports the current width asynchronously after `observe`.
 * Call the returned `restore` in afterEach.
 */
export function installControllableResizeObserver(initialWidth = 0) {
  const original = globalThis.ResizeObserver;
  let currentWidth = initialWidth;
  const live = new Set<{ cb: ResizeObserverCallback; target: Element }>();

  class ControllableResizeObserver {
    private entry: { cb: ResizeObserverCallback; target: Element } | null = null;
    constructor(private readonly cb: ResizeObserverCallback) {}
    observe(target: Element) {
      this.entry = { cb: this.cb, target };
      live.add(this.entry);
      queueMicrotask(() => this.notify(this.entry));
    }
    private notify(entry: typeof this.entry) {
      if (!entry || !live.has(entry)) return;
      entry.cb(
        [{ target: entry.target, contentRect: { width: currentWidth } } as ResizeObserverEntry],
        this as unknown as ResizeObserver
      );
    }
    unobserve() {}
    disconnect() {
      if (this.entry) live.delete(this.entry);
    }
  }
  globalThis.ResizeObserver =
    ControllableResizeObserver as unknown as typeof ResizeObserver;

  return {
    /** Changes the width and notifies every live observer. */
    setWidth(width: number) {
      currentWidth = width;
      for (const entry of live) {
        entry.cb(
          [{ target: entry.target, contentRect: { width } } as ResizeObserverEntry],
          {} as ResizeObserver
        );
      }
    },
    liveObservers: () => live.size,
    restore() {
      globalThis.ResizeObserver = original;
    },
  };
}

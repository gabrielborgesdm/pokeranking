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

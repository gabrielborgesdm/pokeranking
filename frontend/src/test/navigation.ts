import { vi } from "vitest";

/** Controllable stand-in for `next/navigation`; reset between tests in setup.ts. */
export const navigationMock = {
  pathname: "/",
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
  searchParams: new URLSearchParams(),
};

export function resetNavigationMock() {
  navigationMock.pathname = "/";
  navigationMock.searchParams = new URLSearchParams();
  for (const fn of [
    navigationMock.push,
    navigationMock.replace,
    navigationMock.back,
    navigationMock.refresh,
    navigationMock.prefetch,
  ]) {
    fn.mockReset();
  }
}

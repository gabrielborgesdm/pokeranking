import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { navigationMock } from "@/test/navigation";
import {
  ANDROID_UA,
  IOS_UA,
  mockMatchMedia,
  setUserAgent,
} from "@/test/browser";
import { PWAInstallPrompt } from "./pwa-install-prompt";

const DISMISSED_KEY = "pwa-prompt-dismissed";

function fireBeforeInstallPrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event as Event & { prompt: ReturnType<typeof vi.fn> };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("PWAInstallPrompt", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockMatchMedia(() => false);
  });

  it("shows the install button on Android after the delay", () => {
    setUserAgent(ANDROID_UA);
    render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
    advance(2000);

    expect(screen.getByText("pwa.title")).toBeInTheDocument();
    expect(screen.getByText("pwa.installButton")).toBeInTheDocument();
  });

  it("shows manual instructions on iOS when not installed", () => {
    setUserAgent(IOS_UA);
    render(<PWAInstallPrompt />);
    advance(2000);

    expect(screen.getByText("pwa.ios.instruction")).toBeInTheDocument();
    expect(screen.queryByText("pwa.installButton")).not.toBeInTheDocument();
  });

  it("does not show on iOS when already installed (standalone)", () => {
    setUserAgent(IOS_UA);
    mockMatchMedia((q) => q === "(display-mode: standalone)");
    render(<PWAInstallPrompt />);
    advance(5000);

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
  });

  it("never shows on desktop", () => {
    render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(5000);

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
  });

  it("never shows once dismissed", () => {
    localStorage.setItem(DISMISSED_KEY, "yes");
    setUserAgent(ANDROID_UA);
    render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(5000);

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
  });

  it("stays hidden on the pokedex route", () => {
    navigationMock.pathname = "/pokedex";
    setUserAgent(ANDROID_UA);
    render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(5000);

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
  });

  it("remembers the dismissal and hides", () => {
    setUserAgent(ANDROID_UA);
    render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(2000);

    act(() => screen.getByLabelText("pwa.dismiss").click());

    expect(screen.queryByText("pwa.title")).not.toBeInTheDocument();
    expect(localStorage.getItem(DISMISSED_KEY)).not.toBeNull();
  });

  it("triggers the browser prompt when installing", async () => {
    vi.useRealTimers();
    setUserAgent(ANDROID_UA);
    render(<PWAInstallPrompt />);
    const event = fireBeforeInstallPrompt();
    await screen.findByText("pwa.installButton", undefined, { timeout: 3000 });

    await act(async () => screen.getByText("pwa.installButton").click());

    expect(event.prompt).toHaveBeenCalled();
    expect(localStorage.getItem("pwa-install-attempted")).not.toBeNull();
  });

  it("cancels its timers when unmounted before the delay", () => {
    setUserAgent(ANDROID_UA);
    const { unmount } = render(<PWAInstallPrompt />);
    fireBeforeInstallPrompt();
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it("cancels the iOS timer when unmounted before the delay", () => {
    setUserAgent(IOS_UA);
    const { unmount } = render(<PWAInstallPrompt />);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});

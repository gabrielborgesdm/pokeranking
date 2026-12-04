import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANDROID_UA, IOS_UA, setUserAgent } from "@/test/browser";
import { PokedexInstallPrompt } from "./pokedex-install-prompt";

const DISMISSED_KEY = "pokedex-pwa-prompt-dismissed";

function fireBeforeInstallPrompt() {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome: "accepted" }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("PokedexInstallPrompt", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the install button on Android after the delay", () => {
    setUserAgent(ANDROID_UA);
    render(<PokedexInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(2000);

    expect(screen.getByText("pokedexPwa.title")).toBeInTheDocument();
    expect(screen.getByText("pwa.installButton")).toBeInTheDocument();
  });

  it("never shows on iOS (no manual instructions for the pokedex app)", () => {
    setUserAgent(IOS_UA);
    render(<PokedexInstallPrompt />);
    advance(5000);

    expect(screen.queryByText("pokedexPwa.title")).not.toBeInTheDocument();
  });

  it("never shows once dismissed", () => {
    localStorage.setItem(DISMISSED_KEY, "yes");
    setUserAgent(ANDROID_UA);
    render(<PokedexInstallPrompt />);
    fireBeforeInstallPrompt();
    advance(5000);

    expect(screen.queryByText("pokedexPwa.title")).not.toBeInTheDocument();
  });

  it("cancels its timers when unmounted before the delay", () => {
    setUserAgent(ANDROID_UA);
    const { unmount } = render(<PokedexInstallPrompt />);
    fireBeforeInstallPrompt();
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});

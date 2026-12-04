"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useIsPwa } from "@/hooks/use-is-pwa";
import { usePlatform } from "@/hooks/use-platform";

const SHOW_DELAY_MS = 2000;
const MOBILE_UA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
const NARROW_QUERY = "(max-width: 768px)";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeNarrow(onChange: () => void) {
  const mql = window.matchMedia(NARROW_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const getIsMobile = () =>
  MOBILE_UA.test(navigator.userAgent) || window.matchMedia(NARROW_QUERY).matches;

interface UseInstallPromptOptions {
  /** localStorage key set when the user dismisses the prompt */
  dismissedKey: string;
  /** localStorage key recording an accepted install */
  attemptedKey: string;
  /** Show manual "Add to Home Screen" steps on iOS, which has no install event */
  showOnIOS: boolean;
  /** Skip everything (e.g. on routes with their own prompt) */
  enabled?: boolean;
}

/**
 * Logic shared by the PWA install prompts: decides when to show the prompt
 * (mobile, not installed, not dismissed, after a short delay) and exposes the
 * install / dismiss actions. All timers and listeners are cleaned up on unmount.
 */
export function useInstallPrompt({
  dismissedKey,
  attemptedKey,
  showOnIOS,
  enabled = true,
}: UseInstallPromptOptions) {
  const { isPwa: isStandalone } = useIsPwa();
  const { isIOS } = usePlatform();
  const isMobile = useSyncExternalStore(
    subscribeNarrow,
    getIsMobile,
    () => false
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const canShow = enabled && isMobile && !isStandalone && !dismissed;
  const waitsForIOSInstructions = showOnIOS && isIOS;

  useEffect(() => {
    if (!canShow) return;
    if (localStorage.getItem(dismissedKey)) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    const showLater = () => {
      timers.push(
        setTimeout(() => {
          // Re-check in case the user dismissed it from another tab meanwhile
          if (!localStorage.getItem(dismissedKey)) setShowPrompt(true);
        }, SHOW_DELAY_MS)
      );
    };

    // Android/desktop Chromium: wait for the browser's install event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      if (localStorage.getItem(dismissedKey)) return;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      showLater();
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // iOS: no install event, show the manual instructions
    if (waitsForIOSInstructions) showLater();

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      timers.forEach(clearTimeout);
    };
  }, [canShow, dismissedKey, waitsForIOSInstructions]);

  const install = useCallback(async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      localStorage.setItem(attemptedKey, new Date().toISOString());
    }

    setDeferredPrompt(null);
    setShowPrompt(false);
  }, [deferredPrompt, attemptedKey]);

  const dismiss = useCallback(() => {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem(dismissedKey, new Date().toISOString());
  }, [dismissedKey]);

  // iOS without manual steps (the pokedex app) has nothing to offer
  const visible = canShow && showPrompt && (showOnIOS || !isIOS);

  return { visible, isIOS, install, dismiss };
}

"use client";

import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

export function PWAInstallPrompt() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { visible, isIOS, install, dismiss } = useInstallPrompt({
    dismissedKey: "pwa-prompt-dismissed",
    attemptedKey: "pwa-install-attempted",
    showOnIOS: true,
    // The Pokedex route has its own PWA and prompt
    enabled: !pathname?.startsWith("/pokedex"),
  });

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 p-4 shadow-lg border border-border bg-card rounded-lg">
      <button
        onClick={dismiss}
        className="absolute top-2 right-2 text-muted-foreground hover:text-foreground transition-colors"
        aria-label={t("pwa.dismiss")}
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <img
          src="/favicon/web-app-manifest-192x192.png"
          alt="Pokeranking"
          className="w-12 h-12 rounded-lg flex-shrink-0"
        />
        <div className="flex-1">
          <h3 className="font-semibold text-sm mb-1 text-foreground">
            {t("pwa.title")}
          </h3>

          {isIOS ? (
            <div className="text-xs text-muted-foreground space-y-2">
              <p>{t("pwa.ios.instruction")}</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>{t("pwa.ios.step1")}</li>
                <li>{t("pwa.ios.step2")}</li>
                <li>{t("pwa.ios.step3")}</li>
              </ol>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground mb-3">
                {t("pwa.description")}
              </p>
              <button
                onClick={install}
                className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
              >
                {t("pwa.installButton")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

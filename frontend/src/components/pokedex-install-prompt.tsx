"use client";

import { useTranslation } from "react-i18next";
import { X, BookOpen } from "lucide-react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

export function PokedexInstallPrompt() {
  const { t } = useTranslation();
  const { visible, isIOS, install, dismiss } = useInstallPrompt({
    dismissedKey: "pokedex-pwa-prompt-dismissed",
    attemptedKey: "pokedex-pwa-install-attempted",
    showOnIOS: false,
  });

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 p-4 shadow-lg border border-red-500/30 bg-card rounded-lg">
      <button
        onClick={dismiss}
        className="absolute top-2 right-2 text-muted-foreground hover:text-foreground transition-colors"
        aria-label={t("pwa.dismiss")}
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-lg flex-shrink-0 bg-red-500 flex items-center justify-center">
          <BookOpen className="h-6 w-6 text-white" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-sm mb-1 text-foreground">
            {t("pokedexPwa.title")}
          </h3>

          {isIOS ? (
            <div className="text-xs text-muted-foreground space-y-2">
              <ul className="space-y-1 mb-2">
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.separateApp")}
                </li>
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.offlineAccess")}
                </li>
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.canInstallBoth")}
                </li>
              </ul>
              <p>{t("pwa.ios.instruction")}</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>{t("pwa.ios.step1")}</li>
                <li>{t("pwa.ios.step2")}</li>
                <li>{t("pwa.ios.step3")}</li>
              </ol>
            </div>
          ) : (
            <>
              <ul className="text-xs text-muted-foreground space-y-1 mb-3">
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.separateApp")}
                </li>
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.offlineAccess")}
                </li>
                <li className="flex items-center gap-1">
                  <span className="text-red-500">•</span>
                  {t("pokedexPwa.canInstallBoth")}
                </li>
              </ul>
              <button
                onClick={install}
                className="w-full px-4 py-2 bg-red-500 text-white rounded-md text-sm font-medium hover:bg-red-600 transition-colors"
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

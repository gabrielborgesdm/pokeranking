"use client";

import "@/i18n";
import { useMounted } from "@/hooks/use-mounted";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const isReady = useMounted();

  if (!isReady) {
    return null;
  }

  return <>{children}</>;
}

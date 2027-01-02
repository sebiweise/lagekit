"use client";

import { useSyncExternalStore } from "react";
import { bildschirmWahl, wachUnterstuetzt } from "./wach";

/** Wahl dieses Geräts; `null`, wenn der Browser den Bildschirm nicht anlassen kann. */
export function useBildschirmAnlassen(): boolean | null {
  return useSyncExternalStore(
    bildschirmWahl.abonnieren,
    () => (wachUnterstuetzt() ? bildschirmWahl.lesen() : null),
    () => null,
  );
}

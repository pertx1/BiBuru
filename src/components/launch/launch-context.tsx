"use client";

import { createContext, useContext } from "react";
import type { Phase } from "@/lib/launch/phase";

/** Puesto en la lista de espera (lo calcula el servidor). */
export type WaitInfo = { code: string; rank: number; invites: number; total: number; founder: boolean };
export type LaunchValue = { phase: Phase; launchAt: string | null; owner: boolean; wait: WaitInfo | null };

/** Sin proveedor (fuera de la app): como lanzado, los botones van a /planes como siempre. */
const LaunchContext = createContext<LaunchValue>({ phase: "live", launchAt: null, owner: false, wait: null });

/** Lo pone el layout de la app con lo calculado en el servidor (fase, fecha y tu puesto). */
export function LaunchProvider({ value, children }: { value: LaunchValue; children: React.ReactNode }) {
  return <LaunchContext.Provider value={value}>{children}</LaunchContext.Provider>;
}

export const useLaunch = () => useContext(LaunchContext);

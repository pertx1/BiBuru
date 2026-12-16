"use client";

import { useEffect } from "react";
import { captureRef } from "@/lib/launch/browser";

/** Guarda en este navegador el código de quien te invitó (`?ref=` en cualquier página pública). No pinta nada. */
export function RefCapture() {
  useEffect(() => { captureRef(); }, []);
  return null;
}

"use client";

import { Printer } from "lucide-react";

/** «Descargar PDF»: el diálogo de imprimir del navegador (Guardar como PDF). */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()}
      className="press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 font-semibold">
      <Printer className="size-4" strokeWidth={1.75} aria-hidden />Descargar PDF
    </button>
  );
}

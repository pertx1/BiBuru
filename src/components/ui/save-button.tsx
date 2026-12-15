"use client";

import Image from "next/image";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "./button";

/**
 * Botón «Guardar» con Buru (animaciones-a/012): mientras espera, el texto sube y un Buru diminuto salta; al terminar vuelve
 * el texto. Dentro de un `<form action={…}>` lee el estado solo (`useFormStatus`); fuera, pásale `pending` (p. ej. de `useTransition`).
 * Mantiene el ancho (las dos capas ocupan la misma celda) y anuncia «Guardando…» a los lectores de pantalla.
 */
export function SaveButton({ pending: forced, pendingLabel = "Guardando…", children = "Guardar", disabled, className, ...props }: ButtonProps & { pending?: boolean; pendingLabel?: string }) {
  const { pending: formPending } = useFormStatus();
  const pending = forced ?? formPending;
  return (
    <Button type="submit" {...props} className={cn(className, pending && "disabled:opacity-90")} disabled={disabled || pending} aria-busy={pending || undefined}>
      <span className="grid place-items-center [grid-template-areas:'a']">
        <span className={cn("flex items-center gap-2 [grid-area:a]", pending && "invisible")}>{children}</span>
        {pending && (
          <span className="anim-up-in flex items-center gap-2 [grid-area:a]" role="status">
            <Image src="/brand/buru-128.webp" alt="" width={20} height={20} className="buru-hop size-5" />
            {pendingLabel}
          </span>
        )}
      </span>
    </Button>
  );
}

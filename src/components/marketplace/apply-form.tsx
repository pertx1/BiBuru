"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyToOffer, withdrawApplication } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

/** Apuntarse con un mensaje (la foto del perfil la añade el servidor). Si no cumples, se avisa pero no se bloquea. */
export function ApplyForm({ offerId, fits }: { offerId: string; fits: boolean }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      setError(null);
      start(async () => {
        const r = await applyToOffer({ offerId, message });
        if (!r.ok) setError(r.error); else router.refresh();
      });
    }}>
      <label htmlFor="apply-msg" className="text-sm font-medium">Tu mensaje para la marca</label>
      <Textarea id="apply-msg" value={message} onChange={(e) => setMessage(e.target.value)} minLength={10} maxLength={1000} required
        placeholder="Por qué encajas, una idea de contenido y cuándo podrías tenerlo." />
      <p className="text-xs text-muted">La marca verá tu nombre, tus seguidores, tu zona, tus nichos y tu tramo de edad, además de tu link in bio y tu media kit si están publicados.</p>
      {!fits && <p className="text-sm text-muted">No cumples todos los requisitos: puedes apuntarte igual, pero es menos probable que te elijan.</p>}
      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
      <Button type="submit" disabled={pending || message.trim().length < 10} className="min-h-12">{pending ? "Enviando…" : "Apuntarme"}</Button>
    </form>
  );
}

export function WithdrawButton({ appId }: { appId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      <Button type="button" variant="secondary" disabled={pending} onClick={() => start(async () => { const r = await withdrawApplication(appId); if (!r.ok) setError(r.error); else router.refresh(); })}>
        {pending ? "Retirando…" : "Retirar mi solicitud"}
      </Button>
      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
    </>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendTestEmail } from "@/app/(app)/lanzamiento/email-actions";

/** Botón «Enviar prueba a mi correo» del panel /lanzamiento. */
export function EmailTestButton({ disabled }: { disabled?: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="secondary" className="self-start" disabled={disabled || pending} onClick={() => start(async () => setMsg(await sendTestEmail()))}>
        <Send className="size-4" strokeWidth={1.75} aria-hidden />{pending ? "Enviando…" : "Enviar prueba a mi correo"}
      </Button>
      {msg && <p role="status" className={msg.ok ? "text-sm text-good" : "text-sm text-danger"}>{msg.message}</p>}
    </div>
  );
}

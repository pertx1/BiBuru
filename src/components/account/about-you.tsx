"use client";

import { useState, useTransition } from "react";
import { saveAboutYou } from "@/app/(app)/ajustes/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AGE_RANGES, HEARD_FROM, type AgeRange, type HeardFrom } from "@/lib/onboarding/catalog";

type Initial = { age_range: AgeRange | null; heard_from: HeardFrom | null; heard_from_other: string };

/** Ajustes › Cuenta: edad y «¿Por dónde nos conociste?» (las preguntas que se pueden saltar en la bienvenida). Todo opcional. */
export function AboutYouForm({ initial }: { initial: Initial }) {
  const [age, setAge] = useState<AgeRange | "">(initial.age_range ?? "");
  const [heard, setHeard] = useState<HeardFrom | "">(initial.heard_from ?? "");
  const [other, setOther] = useState(initial.heard_from_other);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const touch = () => setMsg(null);

  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await saveAboutYou({ age_range: age || null, heard_from: heard || null, heard_from_other: heard === "other" ? other.trim() || null : null });
        setMsg(r.ok ? "Guardado" : r.error);
      });
    }}>
      <label className="flex flex-col gap-1.5 text-sm font-medium">Edad
        <Select value={age} onChange={(e) => { setAge(e.target.value as AgeRange | ""); touch(); }} className="font-normal">
          <option value="">Sin responder</option>
          {AGE_RANGES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">¿Por dónde nos conociste?
        <Select value={heard} onChange={(e) => { setHeard(e.target.value as HeardFrom | ""); touch(); }} className="font-normal">
          <option value="">Sin responder</option>
          {HEARD_FROM.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
        </Select>
      </label>
      {heard === "other" && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">¿Dónde?
          <Input value={other} onChange={(e) => { setOther(e.target.value); touch(); }} maxLength={80} placeholder="Un podcast, una feria…" className="font-normal" />
        </label>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</Button>
        {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
      </div>
    </form>
  );
}

"use client";

import { CalendarPlus, Lightbulb, PlaySquare } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createDraft } from "@/app/(app)/redes/actions";
import { Buru } from "@/components/onboarding/buru";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Idea = { id: string; title: string; source: string; idea: string; ideas: number; utility: number | null; durationSec: number | null };
const SOURCE: Record<string, string> = { youtube: "YouTube", tiktok: "TikTok", other: "Vídeo" };

/**
 * Ideas con Buru (maqueta 059): vídeos de Favoritos analizados que aún no has usado. «Al calendario» crea el borrador
 * con la idea (lo mismo que «Usar como idea» en Favoritos) y lo abre.
 */
export function IdeaCards({ ideas, basePath }: { ideas: Idea[]; basePath: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  if (!ideas.length) return null;
  return (
    <section aria-labelledby="ideas-title" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Buru size={64} mood="breathe" glow={false} />
        <p className="relative flex-1 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-sm">
          He mirado tus vídeos guardados. <strong>Tengo {ideas.length} {ideas.length === 1 ? "idea" : "ideas"}</strong> para tu contenido.
        </p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 id="ideas-title" className="font-display text-2xl">Ideas de vídeos</h2>
        <Link href="/favoritos" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9"><PlaySquare className="size-4" aria-hidden /> Favoritos</Link>
      </div>
      <ul className="grid gap-2 md:grid-cols-3">
        {ideas.map((v) => (
          <li key={v.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <span className="rounded-full bg-accent/12 px-2 py-0.5 text-accent">{SOURCE[v.source] ?? "Vídeo"}</span>
              {v.utility != null && <span className="rounded-full bg-good-soft px-2 py-0.5 text-good">Utilidad {v.utility}/5</span>}
              {v.durationSec != null && v.durationSec > 0 && <span className="rounded-full bg-fill px-2 py-0.5 text-muted">{Math.max(1, Math.round(v.durationSec / 60))} min</span>}
            </div>
            <p className="line-clamp-2 font-display text-lg leading-snug">{v.title || "Vídeo guardado"}</p>
            <p className="flex gap-1.5 text-sm text-muted"><Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden /><span className="line-clamp-3">{v.idea}{v.ideas > 1 ? ` (+${v.ideas - 1} ideas más)` : ""}</span></p>
            <Button type="button" className="mt-auto" disabled={busy} onClick={() => start(async () => {
              const r = await createDraft({ videoId: v.id });
              if (!r.ok) { toast({ message: r.error }); return; }
              router.push(`${basePath}${basePath.includes("?") ? "&" : "?"}vista=contenido&abrir=${r.id}`);
            })}><CalendarPlus className="size-4" aria-hidden /> Al calendario</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

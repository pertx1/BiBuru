"use client";

import { ArrowRight, CalendarDays, Flame, Hash, Loader2, Mic, Repeat, Square, WifiOff, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { captureItem } from "@/app/(app)/bandeja/actions";
import { useVoiceRecorder } from "@/components/ai/voice-button";
import { useToast } from "@/components/ui/toast";
import { enqueue, flushQueue, queueSize, type QueuedCapture, type SendResult } from "@/lib/capture/queue";
import { nowLocal } from "@/lib/dates";
import { dueLabel } from "@/lib/tasks/format";
import { parseQuickTask } from "@/lib/tasks/quick-parse";
import { describeRecurrence } from "@/lib/tasks/recurrence";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

type Ctx = { open: () => void; pending: number };
const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};

const CaptureContext = createContext<Ctx>({ open: () => {}, pending: 0 });
export const useCapture = () => useContext(CaptureContext);

async function send(c: QueuedCapture): Promise<SendResult> {
  try {
    const r = await captureItem({ clientId: c.clientId, text: c.text, capturedAt: c.capturedAt, source: c.source });
    if (r.ok) return "ok";
    return r.permanent ? "drop" : "retry";
  } catch {
    return "retry"; // sin red, sesión caducada…: se conserva y se reintenta
  }
}

const chip = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-sm font-semibold text-accent";

/**
 * Captura rápida (pantallas-b/083): abre al instante a pantalla completa en el móvil, texto grande, «BiBuru entiende» con
 * lo que sacaría como tarea (fecha, repetición, prioridad, #negocio) y Guardar. Dictado (084): pantalla de Noche con la
 * onda, el tiempo y el botón grande para parar. Sin red (097): aviso arriba y se guarda igual en el dispositivo.
 * Guarda con Enter. La captura se escribe primero en el
 * dispositivo (cola local) y luego se envía; si no hay red o falla, no se pierde.
 */
export function CaptureProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(0);
  const [voiced, setVoiced] = useState(false);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const ref = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();
  const router = useRouter();
  const voice = useVoiceRecorder({
    onText: (t) => { setText((x) => (x ? `${x} ${t}` : t)); setVoiced(true); setTimeout(() => ref.current?.focus(), 0); },
    onError: (m) => toast({ message: m }),
  });
  const cancelVoice = voice.cancel;
  const parsed = useMemo(() => {
    if (!open || !text.trim()) return null;
    const now = nowLocal();
    const q = parseQuickTask(text, now.date, now.time);
    return q.date || q.recurrence || q.priority > 0 || q.businessHint ? { q, due: q.date ? dueLabel(q.date, q.time, now.date).text : null } : null;
  }, [text, open]);

  const flush = useCallback(async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    const r = await flushQueue(send);
    setPending(r.remaining);
    if (r.sent > 0) router.refresh();
  }, [router]);

  useEffect(() => {
    // Estado inicial desde la cola local y reintento al arrancar, al volver la red y al volver a la app.
    void queueSize().then(setPending).then(flush);
    const on = () => void flush();
    const vis = () => { if (document.visibilityState === "visible") void flush(); };
    window.addEventListener("online", on);
    document.addEventListener("visibilitychange", vis);
    const t = setInterval(() => void flush(), 30_000);
    const params = new URLSearchParams(window.location.search);
    if (params.get("capturar") === "1") setTimeout(() => setOpen(true), 0);
    return () => { window.removeEventListener("online", on); document.removeEventListener("visibilitychange", vis); clearInterval(t); };
  }, [flush]);

  useEffect(() => { if (open) setTimeout(() => ref.current?.focus(), 30); }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { cancelVoice(); setOpen(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancelVoice]);

  function close() { voice.cancel(); setOpen(false); }

  async function save() {
    const value = text.trim();
    if (!value) return;
    const item = { clientId: crypto.randomUUID(), text: value.slice(0, 10000), capturedAt: new Date().toISOString(), source: voiced ? ("voice" as const) : ("text" as const) };
    await enqueue(item); // primero en el dispositivo: pase lo que pase, no se pierde
    setText("");
    setVoiced(false);
    setOpen(false);
    setPending((n) => n + 1);
    toast({ message: navigator.onLine ? "Guardado en la bandeja ✔" : "Guardado. Se enviará al volver la conexión", durationMs: 2500 });
    void flush();
  }

  return (
    <CaptureContext.Provider value={{ open: () => setOpen(true), pending }}>
      {children}
      {open && (
        <div className="fixed inset-0 z-50 bg-black/30 md:flex md:items-start md:justify-center md:p-6 md:pt-[12vh]" onClick={(e) => e.target === e.currentTarget && close()} role="presentation">
          <div role="dialog" aria-modal="true" aria-label="Captura rápida"
            className={cn("relative flex h-dvh w-full flex-col overflow-y-auto px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] md:h-auto md:max-w-xl md:rounded-[24px] md:px-6 md:pt-5 md:pb-6 md:shadow-2xl",
              voice.state === "recording" ? "capture-voice" : "capture-sheet")}>
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={close} aria-label="Cerrar" className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface md:size-11"><X className="size-5" aria-hidden /></button>
              {voice.state === "recording" ? (
                <p className="flex items-center gap-2 font-mono text-sm text-[#ff9aac]" aria-live="polite"><span className="size-2 rounded-full bg-[#ff6b86]" aria-hidden />{fmtTime(voice.seconds)}</p>
              ) : !online ? (
                <p className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold"><WifiOff className="size-3.5" aria-hidden /> Sin conexión · lo guardo en el móvil</p>
              ) : (
                <p className="text-xs font-medium text-muted">{pending > 0 ? `${pending} esperando para enviarse` : "Se guarda aunque no haya red"}</p>
              )}
            </div>

            {voice.state === "recording" ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6 md:min-h-96">
                <p className="capture-text max-w-[18ch] text-center text-[1.625rem] text-white">{text ? `«${text.slice(-120)}…»` : "Te escucho…"}</p>
                <div className="flex h-16 items-center gap-1.5" aria-hidden>
                  {Array.from({ length: 22 }, (_, i) => <i key={i} className="voice-bar" style={{ "--i": (i * 7) % 11 } as React.CSSProperties} />)}
                </div>
                <div className="relative">
                  <span className="voice-halo" aria-hidden />
                  <button type="button" onClick={voice.stop} aria-label="Parar y transcribir" className="key-primary relative flex size-24 items-center justify-center rounded-full">
                    <Square className="size-8" fill="currentColor" aria-hidden />
                  </button>
                </div>
                <p className="text-sm text-[#a9b8ea]">Toca para parar y transcribir · máx. {voice.maxSeconds} s</p>
                <button type="button" onClick={voice.cancel} className="min-h-11 rounded-full px-4 text-sm font-semibold text-[#a9b8ea] underline underline-offset-4">Cancelar el dictado</button>
              </div>
            ) : (
              <>
                <textarea
                  ref={ref} value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={10000} autoFocus enterKeyHint="send"
                  placeholder="Apunta lo que sea: una idea, una tarea, un gasto, un enlace…"
                  aria-label="Texto de la captura"
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void save(); } }}
                  className="capture-text mt-5 w-full resize-none bg-transparent text-[1.75rem] text-foreground outline-none placeholder:text-muted/70 md:text-[1.625rem]"
                />
                {parsed && (
                  <div className="mt-3" aria-live="polite">
                    <p className="mb-2 text-sm text-muted">BiBuru entiende</p>
                    <p className="flex flex-wrap gap-2">
                      {parsed.due && <span className={chip}><CalendarDays className="size-4" aria-hidden />{parsed.due}</span>}
                      {parsed.q.recurrence && <span className={chip}><Repeat className="size-4" aria-hidden />{describeRecurrence(parsed.q.recurrence)}</span>}
                      {parsed.q.businessHint && <span className={chip}><Hash className="size-4" aria-hidden />{parsed.q.businessHint}</span>}
                      {parsed.q.priority > 0 && <span className={chip}><Flame className="size-4" aria-hidden />{parsed.q.priority === 3 ? "Alta" : "Media"}</span>}
                    </p>
                  </div>
                )}
                <div className="mt-5 flex items-center gap-3">
                  {online && (
                    <button type="button" onClick={voice.start} disabled={voice.state === "working"} aria-label="Dictar por voz"
                      className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface md:size-11">
                      {voice.state === "working" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Mic className="size-5" aria-hidden />}
                    </button>
                  )}
                  <button type="button" onClick={() => void save()} disabled={!text.trim()} className="key-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold disabled:opacity-50">
                    Guardar <ArrowRight className="size-5" aria-hidden />
                  </button>
                </div>
                <p className="mt-3 hidden text-xs text-muted md:block">Enter guarda · Mayús+Enter salto de línea</p>
              </>
            )}
          </div>
        </div>
      )}
    </CaptureContext.Provider>
  );
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

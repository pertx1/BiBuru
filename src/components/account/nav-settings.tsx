"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ellipsis, GripVertical, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { resetMobileTabs, saveMobileTabs } from "@/app/(app)/home-actions";
import { ICON_OVERRIDES, SECTION_ICONS } from "@/components/layout/nav-items";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { SectionView } from "@/lib/features";
import { maxTabs, splitTabs, type SectionKey } from "@/lib/home/nav";
import { cn } from "@/lib/utils";

type RowProps = { s: SectionView; on: boolean; canAdd: boolean; pending: boolean; onToggle: (v: boolean) => void };

/** Fila de una sección (pantallas-a/050): asa para ordenar (solo las que están en la barra), icono, nombre e interruptor. */
function RowView({ s, on, canAdd, pending, onToggle, handle, rowRef, style, dragging }: RowProps & { handle?: React.ReactNode; rowRef?: (el: HTMLLIElement | null) => void; style?: React.CSSProperties; dragging?: boolean }) {
  const Icon = s.icon ? ICON_OVERRIDES[s.icon] : SECTION_ICONS[s.key];
  return (
    <li ref={rowRef} style={style} className={cn("flex min-h-14 items-center gap-2 bg-surface pr-2", dragging && "relative z-10 scale-[1.02] rounded-2xl shadow-lg")}>
      {handle ?? <span className="size-11 shrink-0" aria-hidden />}
      <Icon className={cn("size-5 shrink-0", on ? "text-[var(--accent-text)]" : "text-muted")} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium" title={s.long}>{s.label}</span>
      <Switch checked={on} label={`${s.label} en la barra`} disabled={pending || (!on && !canAdd)} onChange={onToggle} />
    </li>
  );
}

function SortableRow(p: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.s.key });
  return (
    <RowView {...p} rowRef={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} dragging={isDragging}
      handle={<button ref={setActivatorNodeRef} type="button" className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted" aria-label={`Mover ${p.s.long}`} {...attributes} {...listeners}><GripVertical className="size-5" aria-hidden /></button>} />
  );
}

/** Vista previa de la barra tal como se verá, con huecos libres punteados y «Más» al final. */
function Preview({ tabs, byKey, max, capture }: { tabs: SectionKey[]; byKey: Map<SectionKey, SectionView>; max: number; capture: boolean }) {
  const cells: ({ kind: "tab"; s: SectionView } | { kind: "gap" } | { kind: "more" })[] = [
    ...tabs.filter((k) => byKey.has(k)).map((k) => ({ kind: "tab" as const, s: byKey.get(k)! })),
    ...Array.from({ length: Math.max(0, max - tabs.length) }, () => ({ kind: "gap" as const })),
    { kind: "more" },
  ];
  const { left, right } = splitTabs(cells);
  const cell = (c: (typeof cells)[number], i: number) => {
    if (c.kind === "gap") return <span key={`g${i}`} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full border border-dashed border-[var(--muted)]/50 py-2 text-[11px] text-muted"><Plus className="size-4" aria-hidden />Hueco</span>;
    const Icon = c.kind === "more" ? Ellipsis : c.s.icon ? ICON_OVERRIDES[c.s.icon] : SECTION_ICONS[c.s.key];
    const first = i === 0 && c.kind === "tab";
    return (
      <span key={c.kind === "more" ? "more" : c.s.key} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-medium", first ? "key-primary" : "text-muted")}>
        <Icon className="size-5" aria-hidden /><span className="w-full truncate px-1 text-center">{c.kind === "more" ? "Más" : c.s.label}</span>
      </span>
    );
  };
  return (
    <div className="glass flex items-center gap-1 rounded-full p-1.5" aria-hidden>
      {capture ? <>{left.map(cell)}<span className="key-primary flex size-11 shrink-0 items-center justify-center rounded-full"><Plus className="size-6" /></span>{right.map((c, i) => cell(c, left.length + i))}</> : cells.map(cell)}
    </div>
  );
}

/**
 * Ajustes → Navegación (pantallas-a/050 «personalizar»): vista previa de la barra, todas las secciones con su interruptor
 * (hasta 5 en la barra, 4 con el botón +) y las elegidas se ordenan arrastrando desde ⠿. «Más» es fijo.
 * `sections` y `defaultTabs` llegan ya calculados para esta cuenta (`sectionsFor`, `defaultTabsFor`).
 */
export function NavSettings({ tabs: initial, showCapture: initialCapture, sections, defaultTabs }: { tabs: SectionKey[]; showCapture: boolean; sections: SectionView[]; defaultTabs: SectionKey[] }) {
  const byKey = new Map(sections.map((s) => [s.key, s]));
  const [tabs, setTabs] = useState(initial);
  const [capture, setCapture] = useState(initialCapture);
  const MAX = maxTabs(capture);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const save = (next: SectionKey[], withCapture = capture) => {
    const fitted = next.slice(0, maxTabs(withCapture));
    setTabs(fitted); setCapture(withCapture);
    start(async () => { const r = await saveMobileTabs(fitted, withCapture); setMsg(r.ok ? (fitted.length < next.length ? "Guardado. Con el botón + caben 4: se ha quitado la última." : "Guardado") : r.error); });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id && tabs.includes(over.id as SectionKey)) save(arrayMove(tabs, tabs.indexOf(active.id as SectionKey), tabs.indexOf(over.id as SectionKey)));
  };
  const toggle = (k: SectionKey, on: boolean) => {
    if (on) save([...tabs, k]);
    else if (tabs.length > 1) save(tabs.filter((t) => t !== k));
    else setMsg("Deja al menos una sección");
  };
  const chosen = tabs.filter((k) => byKey.has(k)).map((k) => byKey.get(k)!);
  const rest = sections.filter((s) => !tabs.includes(s.key));
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="text-muted">Así se verá. Caben {MAX} secciones; «Más» va siempre y tiene lo que no pongas aquí.</p>
      <Preview tabs={tabs} byKey={byKey} max={MAX} capture={capture} />

      <div className="flex items-baseline justify-between">
        <p className="text-lg font-semibold">Secciones</p>
        <p className="tabular-nums text-muted" aria-live="polite">{tabs.length} de {MAX}</p>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={chosen.map((s) => s.key)} strategy={verticalListSortingStrategy}>
          <ul className="divide-y divide-border overflow-hidden rounded-[22px] border border-border bg-surface" aria-label="Secciones de la barra">
            {chosen.map((s) => <SortableRow key={s.key} s={s} on canAdd={tabs.length < MAX} pending={pending} onToggle={(v) => toggle(s.key, v)} />)}
            {rest.map((s) => <RowView key={s.key} s={s} on={false} canAdd={tabs.length < MAX} pending={pending} onToggle={(v) => toggle(s.key, v)} />)}
          </ul>
        </SortableContext>
      </DndContext>
      {tabs.length >= MAX && <p className="-mt-2 text-xs text-muted">La barra está llena: apaga una para encender otra.</p>}

      <div className="flex min-h-16 items-center justify-between gap-3 rounded-[22px] border border-border bg-surface py-2 pl-4 pr-2">
        <span><span className="block text-[15px] font-semibold">Botón + de captura</span><span className="block text-xs text-muted">Con él caben 4 secciones. Sin él, la captura rápida está en Inicio.</span></span>
        <Switch checked={capture} label="Botón + de captura en la barra" disabled={pending} onChange={(v) => save(tabs, v)} />
      </div>
      <Button type="button" variant="secondary" className="self-start" disabled={pending} onClick={() => start(async () => { const r = await resetMobileTabs(); if (r.ok) { setTabs(defaultTabs); setCapture(false); } setMsg(r.ok ? "Barra restablecida" : r.error); })}>Restablecer</Button>
      {msg && <p role="status" className="text-muted">{msg}</p>}
    </div>
  );
}

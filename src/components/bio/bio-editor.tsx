"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, Copy, ExternalLink, GripVertical, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { deleteBioLink, reorderBioLinks, saveBioLink, saveBioPage, setBioLinkEnabled } from "@/app/(app)/bio/actions";
import { Paywall } from "@/components/billing/paywall";
import { BioView, LINK_ICON, themeClass } from "@/components/bio/bio-view";
import { EmptyState } from "@/components/empty/empty-state";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { BIO_THEME_LABEL, BIO_THEMES, type BioTheme, type PublicBio } from "@/lib/bio/kit";
import { LINK_INPUT_HINT, LINK_KIND_LABEL, LINK_KINDS, normalizeSlug, productWhatsappUrl, slugError, type LinkKind } from "@/lib/bio/slug";
import { NETWORK_LABEL, type Network } from "@/lib/marketplace/catalog";
import { formatDecimal } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Editor del Link in bio (Crear › «Link in bio»). Sin Zod: valida el servidor. Arrastrar con asa (`touch-none`) para iOS. */

export type EditorPage = {
  slug: string; display_name: string; bio: string; avatar_url: string; whatsapp: string; theme: BioTheme;
  published: boolean; show_media_kit: boolean; show_contact: boolean; kit_account_ids: string[] | null;
};
export type EditorLink = { id: string; kind: LinkKind; label: string; url: string | null; price_cents: number | null; image_url: string | null; enabled: boolean; clicks: number };

const host = (origin: string) => origin.replace(/^https?:\/\//, "");

/** Primera vez: elegir el @usuario y el nombre. */
export function BioSetup({ suggestedName, suggestedSlug, origin }: { suggestedName: string; suggestedSlug: string; origin: string }) {
  const [name, setName] = useState(suggestedName);
  const [slug, setSlug] = useState(suggestedSlug.length >= 3 ? suggestedSlug : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const local = slug ? slugError(normalizeSlug(slug)) : null;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <EmptyState size="inline" buru="surprise" title="Tu página de" highlight="enlaces"
        text="Un solo enlace para tu bio: tus redes, tu tienda, productos que se piden por WhatsApp y un botón para que las marcas te escriban." />
      <form className="flex flex-col gap-4 rounded-[20px] border border-border bg-surface p-4" onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await saveBioPage({ slug, display_name: name, theme: "cristal", published: false, show_contact: true, show_media_kit: false });
          if (!r.ok) setError(r.error); else router.refresh();
        });
      }}>
        <Field label="Tu nombre" htmlFor="bio-name"><Input id="bio-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></Field>
        <Field label="Tu usuario" htmlFor="bio-slug" hint={`${host(origin)}/@${normalizeSlug(slug) || "tuusuario"}`}>
          <Input id="bio-slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={31} required autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="tuusuario" />
        </Field>
        {(local || error) && <p role="alert" className="text-sm text-[var(--color-error)]">{local ?? error}</p>}
        <Button type="submit" disabled={pending || !!local || !slug || !name.trim()} className="min-h-12">{pending ? "Creando…" : "Crear mi página"}</Button>
        <p className="text-xs text-muted">Puedes prepararla y verla aquí gratis. Para que se vea en internet necesitas el plan Básico.</p>
      </form>
    </div>
  );
}

export function BioEditor({ origin, page: initial, links: initialLinks, canPublish, canKit, canPro = true, accounts, products }: {
  origin: string; page: EditorPage; links: EditorLink[]; canPublish: boolean; canKit: boolean;
  /** Plan de pago (bioPro): sin la marca «Hecho con biburu» y con los clics de cada botón. */
  canPro?: boolean;
  accounts: { id: string; platform: string; username: string | null }[];
  products: { id: string; name: string; price_cents: number }[];
}) {
  const [page, setPage] = useState(initial);
  const [links, setLinks] = useState(initialLinks);
  const [editing, setEditing] = useState<EditorLink | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const url = `${origin}/@${page.slug}`;

  const savePage = (patch: Partial<EditorPage>, okMsg?: string) => {
    const next = { ...page, ...patch };
    const prev = page;
    setPage(next);
    start(async () => {
      const r = await saveBioPage(next);
      if (!r.ok) { setPage(prev); toast({ message: r.error }); } else if (okMsg) toast({ message: okMsg });
    });
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = links.findIndex((l) => l.id === active.id);
    const to = links.findIndex((l) => l.id === over.id);
    const next = arrayMove(links, from, to);
    const prev = links;
    setLinks(next);
    start(async () => { const r = await reorderBioLinks(next.map((l) => l.id)); if (!r.ok) { setLinks(prev); toast({ message: r.error }); } });
  };

  const preview: PublicBio = useMemo(() => ({
    slug: page.slug, displayName: page.display_name, bio: page.bio || null, avatarUrl: page.avatar_url.startsWith("https://") ? page.avatar_url : null, theme: page.theme,
    whatsapp: /^\d{6,15}$/.test(page.whatsapp) ? page.whatsapp : null, showContact: page.show_contact, updatedAt: null,
    links: links.filter((l) => l.enabled).map((l) => ({ id: l.id, kind: l.kind, label: l.label, url: l.url, priceCents: l.price_cents, imageUrl: l.image_url })),
    kit: null,
  }), [page, links]);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Estado: publicada o no, y el enlace para la bio. */}
        <section className="rounded-[20px] border border-border bg-surface p-4">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{page.published ? (canPublish ? "Publicada" : "Publicada, pero no activa") : "Sin publicar"}</p>
              <p className="truncate text-sm text-muted">{host(origin)}/@{page.slug}</p>
            </div>
            <Switch checked={page.published} label="Publicar mi página" disabled={pending} onChange={(v) => savePage({ published: v }, v ? (canPublish ? "Página publicada" : "Guardado: se verá al activar tu plan") : "Página oculta")} />
          </div>
          {page.published && canPublish && (
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={() => { navigator.clipboard?.writeText(url).then(() => toast({ message: "Enlace copiado: pégalo en tu bio" }), () => toast({ message: url })); }}>
                <Copy className="size-4" strokeWidth={1.75} aria-hidden />Copiar enlace
              </Button>
              <a href={`/@${page.slug}`} target="_blank" rel="noopener" className="press inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-medium md:min-h-10 md:text-sm">
                <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />Ver
              </a>
            </div>
          )}
          {!canPublish && <Paywall feature="linkInBio" className="mt-4" />}
        </section>

        {/* Botones: arrastrar con el asa para ordenar. */}
        <section className="rounded-[20px] border border-border bg-surface p-2" aria-labelledby="bio-links-title">
          <div className="flex items-center justify-between gap-2 px-2 pt-2">
            <h2 id="bio-links-title" className="font-semibold">Botones</h2>
            {canPro && <span className="text-xs text-muted">Clics en 30 días</span>}
          </div>
          {links.length === 0
            ? <p className="px-2 py-4 text-sm text-muted">Añade tu primer botón: tu Instagram, tu WhatsApp, tu tienda o un producto.</p>
            : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={links.map((l) => l.id)} strategy={verticalListSortingStrategy}>
                  <ul className="mt-1 flex flex-col">
                    {links.map((l) => (
                      <LinkRow key={l.id} link={l} showClicks={canPro} onEdit={() => setEditing(l)} onToggle={(v) => {
                        setLinks((ls) => ls.map((x) => (x.id === l.id ? { ...x, enabled: v } : x)));
                        start(async () => { const r = await setBioLinkEnabled(l.id, v); if (!r.ok) toast({ message: r.error }); });
                      }} />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            )}
          <Button type="button" variant="ghost" className="mt-1 w-full justify-start" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden />Añadir botón</Button>
        </section>
        {!canPro && <Paywall feature="bioPro" />}

        {/* Lo que menos se toca, plegado. */}
        <section className="rounded-[20px] border border-border bg-surface">
          <button type="button" className="flex min-h-12 w-full items-center justify-between px-4 text-left font-semibold" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((o) => !o)}>
            Perfil, tema y contacto <span className="text-sm font-normal text-muted">{settingsOpen ? "Cerrar" : "Editar"}</span>
          </button>
          {settingsOpen && <PageSettings page={page} accounts={accounts} canKit={canKit} origin={origin} pending={pending} onSave={(next) => savePage(next, "Guardado")} />}
        </section>
      </div>

      {/* Vista previa (en escritorio, fija al lado). */}
      <aside className="min-w-0 md:sticky md:top-6" aria-label="Vista previa">
        <p className="mb-2 text-sm font-semibold text-muted">Así se ve</p>
        <div className={cn("max-h-[38rem] overflow-y-auto overflow-x-hidden rounded-[28px] border border-border shadow-[var(--card-shadow)]", themeClass(page.theme) || "bg-background")}>
          <div className="pointer-events-none select-none" inert>
            <BioView bio={preview} preview branded={!canPro} hrefFor={(l) => l.url} productHrefFor={(l) => l.url ?? (preview.whatsapp ? productWhatsappUrl(preview.whatsapp, l.label, l.priceCents) : null)}
              contact={page.show_contact ? <div className="w-full rounded-[22px] border border-border bg-surface p-5"><p className="font-display text-xl">Trabaja conmigo</p><p className="mt-1 text-sm text-muted">Aquí va el formulario para marcas.</p></div> : null} />
          </div>
        </div>
      </aside>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nuevo botón" : "Editar botón"}>
        {editing !== null && (
          <LinkForm key={editing === "new" ? "new" : editing.id} link={editing === "new" ? null : editing} products={products} hasWhatsapp={!!preview.whatsapp}
            onDone={(saved) => {
              setEditing(null);
              if (saved === "deleted" && editing !== "new") setLinks((ls) => ls.filter((x) => x.id !== editing.id));
              router.refresh();
            }} />
        )}
      </Sheet>
    </div>
  );
}

function LinkRow({ link, showClicks, onEdit, onToggle }: { link: EditorLink; showClicks: boolean; onEdit: () => void; onToggle: (v: boolean) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: link.id });
  const Icon = LINK_ICON[link.kind];
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("flex items-center gap-1 rounded-2xl bg-surface pr-1", isDragging && "relative z-10 shadow-[var(--card-shadow)]")}>
      <button ref={setActivatorNodeRef} type="button" className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted" aria-label={`Mover ${link.label}`} {...attributes} {...listeners}>
        <GripVertical className="size-5" aria-hidden />
      </button>
      <Icon className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
      <button type="button" onClick={onEdit} className={cn("flex min-h-12 min-w-0 flex-1 flex-col justify-center px-2 text-left", !link.enabled && "opacity-50")}>
        <span className="truncate text-[15px] font-medium">{link.label}</span>
        <span className="truncate text-xs text-muted">{link.kind === "product" ? (link.price_cents != null ? `${formatDecimal(link.price_cents)} €` : "Producto") : (link.url ?? "").replace(/^https:\/\/(www\.)?/, "")}</span>
      </button>
      {showClicks && <span className="num w-10 shrink-0 text-right text-sm tabular-nums text-muted" aria-label={`${link.clicks} clics en 30 días`}>{link.clicks}</span>}
      <Switch checked={link.enabled} label={`Mostrar ${link.label}`} onChange={onToggle} className="w-12" />
    </li>
  );
}

function LinkForm({ link, products, hasWhatsapp, onDone }: {
  link: EditorLink | null; products: { id: string; name: string; price_cents: number }[]; hasWhatsapp: boolean; onDone: (r: "saved" | "deleted") => void;
}) {
  const [kind, setKind] = useState<LinkKind>(link?.kind ?? "link");
  const [label, setLabel] = useState(link?.label ?? "");
  const [value, setValue] = useState(link?.url ?? "");
  const [price, setPrice] = useState(link?.price_cents != null ? formatDecimal(link.price_cents) : "");
  const [image, setImage] = useState(link?.image_url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const defaultLabel: Partial<Record<LinkKind, string>> = { whatsapp: "Escríbeme por WhatsApp", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", shop: "Mi tienda" };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      setError(null);
      start(async () => {
        const r = await saveBioLink({ id: link?.id, kind, label, value, price, image_url: image, enabled: link?.enabled ?? true });
        if (!r.ok) setError(r.error); else onDone("saved");
      });
    }}>
      <Field label="Tipo" htmlFor="link-kind">
        <Select id="link-kind" value={kind} onChange={(e) => { const k = e.target.value as LinkKind; setKind(k); if (!label && defaultLabel[k]) setLabel(defaultLabel[k]!); }}>
          {LINK_KINDS.map((k) => <option key={k} value={k}>{LINK_KIND_LABEL[k]}</option>)}
        </Select>
      </Field>
      {kind === "product" && products.length > 0 && !link && (
        <Field label="Desde tus productos (opcional)" htmlFor="link-product">
          <Select id="link-product" defaultValue="" onChange={(e) => { const p = products.find((x) => x.id === e.target.value); if (p) { setLabel(p.name.slice(0, 60)); setPrice(p.price_cents ? formatDecimal(p.price_cents) : ""); } }}>
            <option value="">Elegir…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label={kind === "product" ? "Nombre del producto" : "Texto del botón"} htmlFor="link-label"><Input id="link-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} required /></Field>
      <Field label={kind === "whatsapp" ? "Número" : kind === "instagram" || kind === "tiktok" ? "Usuario" : "Enlace"} htmlFor="link-value" hint={LINK_INPUT_HINT[kind]}>
        <Input id="link-value" value={value} onChange={(e) => setValue(e.target.value)} maxLength={2000} required={kind !== "product"} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          inputMode={kind === "whatsapp" ? "tel" : "url"} />
      </Field>
      {kind === "product" && (
        <>
          <Field label="Precio (€)" htmlFor="link-price"><Input id="link-price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="25,00" maxLength={20} /></Field>
          <Field label="Foto (enlace https, opcional)" htmlFor="link-image"><Input id="link-image" value={image} onChange={(e) => setImage(e.target.value)} maxLength={2000} inputMode="url" autoCapitalize="none" /></Field>
          {!value && !hasWhatsapp && <p className="text-sm text-muted">Sin enlace, el producto se pide por WhatsApp: pon tu número en «Perfil, tema y contacto».</p>}
        </>
      )}
      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
      <div className="flex gap-2">
        {link && (
          <Button type="button" variant="secondary" disabled={pending} aria-label="Borrar botón" onClick={() => start(async () => { const r = await deleteBioLink(link.id); if (!r.ok) setError(r.error); else onDone("deleted"); })}>
            <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        )}
        <Button type="submit" disabled={pending} className="flex-1">{pending ? "Guardando…" : <><Check className="size-4" aria-hidden />Guardar</>}</Button>
      </div>
    </form>
  );
}

function PageSettings({ page, accounts, canKit, origin, pending, onSave }: {
  page: EditorPage; accounts: { id: string; platform: string; username: string | null }[]; canKit: boolean; origin: string; pending: boolean; onSave: (p: EditorPage) => void;
}) {
  const [f, setF] = useState(page);
  const set = <K extends keyof EditorPage>(k: K, v: EditorPage[K]) => setF((x) => ({ ...x, [k]: v }));
  const slugErr = slugError(normalizeSlug(f.slug));
  const kitIds = f.kit_account_ids;
  return (
    <form className="flex flex-col gap-4 border-t border-border p-4" onSubmit={(e) => { e.preventDefault(); if (!slugErr) onSave({ ...f, slug: normalizeSlug(f.slug) }); }}>
      <Field label="Nombre" htmlFor="bp-name"><Input id="bp-name" value={f.display_name} onChange={(e) => set("display_name", e.target.value)} maxLength={60} required /></Field>
      <Field label="Usuario" htmlFor="bp-slug" hint={`${host(origin)}/@${normalizeSlug(f.slug)}`}>
        <Input id="bp-slug" value={f.slug} onChange={(e) => set("slug", e.target.value)} maxLength={31} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </Field>
      {slugErr && <p role="alert" className="-mt-2 text-sm text-[var(--color-error)]">{slugErr}</p>}
      <Field label="Bio (máx. 200)" htmlFor="bp-bio"><Textarea id="bp-bio" value={f.bio} onChange={(e) => set("bio", e.target.value)} maxLength={200} className="min-h-20" /></Field>
      <Field label="Foto (enlace https)" htmlFor="bp-avatar" hint="Por ejemplo, la de tu perfil de Instagram (clic derecho → copiar dirección de la imagen)."><Input id="bp-avatar" value={f.avatar_url} onChange={(e) => set("avatar_url", e.target.value)} maxLength={2000} inputMode="url" autoCapitalize="none" /></Field>
      <Field label="WhatsApp para pedidos" htmlFor="bp-wa" hint="Con prefijo de país. Los productos sin enlace se piden aquí con el mensaje ya escrito.">
        <Input id="bp-wa" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} inputMode="tel" maxLength={30} placeholder="34600111222" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Tema</legend>
        <div className="grid grid-cols-3 gap-2">
          {BIO_THEMES.map((t) => (
            <label key={t} className={cn("flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-sm", f.theme === t ? "border-accent ring-2 ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]" : "border-border")}>
              <input type="radio" name="theme" value={t} checked={f.theme === t} onChange={() => set("theme", t)} className="sr-only" />
              <span className={cn("h-6 w-10 rounded-full border border-border", t === "cristal" ? "bg-[var(--color-paper)]" : t === "noche" ? "bg-[#0b1433]" : "bg-[#1951fc]")} aria-hidden />
              {BIO_THEME_LABEL[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-sm font-medium">«Trabaja conmigo»</p><p className="text-xs text-muted">Formulario para que las marcas te escriban.</p></div>
        <Switch checked={f.show_contact} label="Formulario Trabaja conmigo" onChange={(v) => set("show_contact", v)} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-sm font-medium">Media kit</p><p className="text-xs text-muted">Seguidores, alcance y lo que mejor te funcionó, de tus cuentas conectadas.</p></div>
        <Switch checked={f.show_media_kit} label="Mostrar media kit" onChange={(v) => set("show_media_kit", v)} />
      </div>
      {f.show_media_kit && accounts.length > 1 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">Cuentas del media kit</legend>
          {accounts.map((a) => {
            const on = !kitIds || kitIds.includes(a.id);
            return (
              <label key={a.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="size-5" checked={on} onChange={() => {
                  const all = accounts.map((x) => x.id);
                  const cur = kitIds ?? all;
                  const next = on ? cur.filter((x) => x !== a.id) : [...cur, a.id];
                  set("kit_account_ids", next.length === all.length ? null : next);
                }} />
                {NETWORK_LABEL[a.platform as Network] ?? a.platform}{a.username ? ` · @${a.username}` : ""}
              </label>
            );
          })}
        </fieldset>
      )}
      {f.show_media_kit && accounts.length === 0 && <p className="text-sm text-muted">Conecta Instagram o TikTok en Crear › Contenido, o indica tus seguidores en tu ficha de Marcas.</p>}
      {f.show_media_kit && (canKit
        ? page.published && <a href={`/@${page.slug}/kit`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent">Media kit para enviar a marcas <ExternalLink className="size-4" aria-hidden /></a>
        : <Paywall feature="mediaKit" />)}
      <Button type="submit" disabled={pending || !!slugErr}>{pending ? "Guardando…" : "Guardar"}</Button>
    </form>
  );
}

/* eslint-disable @next/next/no-img-element -- fotos y miniaturas de dominios externos (Instagram/TikTok/tienda), sin optimizador */
import { AtSign, Globe, MessageCircle, Music2, SquarePlay, ShoppingBag, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { NETWORK_LABEL } from "@/lib/marketplace/catalog";
import { formatFollowers } from "@/lib/marketplace/requirements";
import { formatEUR } from "@/lib/money";
import type { MediaKit, PublicBio, PublicLink } from "@/lib/bio/kit";
import type { LinkKind } from "@/lib/bio/slug";
import { cn } from "@/lib/utils";

/**
 * Página de bio (pública y vista previa del editor). Sin Zod ni servidor: sirve en los dos lados.
 * Temas que respetan Cristal: «cristal» (el de la app, claro u oscuro según el sistema), «noche» (siempre oscuro) y «cielo» (fondo azul BiBuru).
 */
export const LINK_ICON: Record<LinkKind, LucideIcon> = {
  link: Globe, whatsapp: MessageCircle, instagram: AtSign, tiktok: Music2, youtube: SquarePlay, shop: ShoppingBag, product: ShoppingBag,
};

export function themeClass(theme: PublicBio["theme"]) {
  return theme === "noche" ? "dark bg-background" : theme === "cielo" ? "bio-cielo" : "";
}

export function BioView({ bio, hrefFor, productHrefFor, contact, kitHref, preview, branded = true }: {
  bio: PublicBio;
  /** Destino de cada botón (en público, el contador de clics). */
  hrefFor: (l: PublicLink) => string | null;
  /** «Pedir por WhatsApp» de un producto (null = sin botón). */
  productHrefFor: (l: PublicLink) => string | null;
  contact?: React.ReactNode;
  kitHref?: string | null;
  preview?: boolean;
  /** Marca «Hecho con biburu» (plan Gratis; los planes de pago la quitan con bioPro). */
  branded?: boolean;
}) {
  const buttons = bio.links.filter((l) => l.kind !== "product");
  const products = bio.links.filter((l) => l.kind === "product");
  const initial = bio.displayName.trim().charAt(0).toUpperCase();
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-4 pb-10 pt-10">
      <header className="flex flex-col items-center text-center">
        {bio.avatarUrl
          ? <img src={bio.avatarUrl} alt="" width={96} height={96} className="size-24 rounded-full border-2 border-white/70 object-cover shadow-[var(--card-shadow)]" />
          : <span className="key-primary flex size-24 items-center justify-center rounded-full font-display text-4xl" aria-hidden>{initial}</span>}
        <h1 className="bio-name mt-4 font-display text-[1.75rem] leading-tight">{bio.displayName}</h1>
        <p className="bio-sub text-[15px]">@{bio.slug}</p>
        {bio.bio && <p className="bio-sub mt-2 max-w-[34ch] text-pretty text-[15px]">{bio.bio}</p>}
      </header>

      {buttons.length > 0 && (
        <ul className="flex w-full flex-col gap-3">
          {buttons.map((l) => {
            const Icon = LINK_ICON[l.kind];
            const href = hrefFor(l);
            const body = <><Icon className="absolute left-5 size-5 text-accent" strokeWidth={1.75} aria-hidden /><span className="px-10 text-center">{l.label}</span></>;
            const cls = "press relative flex min-h-14 w-full items-center justify-center rounded-full border border-border bg-surface text-[16px] font-semibold";
            return <li key={l.id}>{href ? <a href={href} className={cls} rel="noopener nofollow" {...(preview ? { tabIndex: -1 } : {})}>{body}</a> : <span className={cls}>{body}</span>}</li>;
          })}
        </ul>
      )}

      {products.length > 0 && (
        <section className="w-full" aria-labelledby="bio-products">
          <h2 id="bio-products" className="bio-sub mb-3 text-sm font-semibold">Productos</h2>
          <ul className="flex flex-col gap-3">
            {products.map((p) => {
              const href = productHrefFor(p);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-[20px] border border-border bg-surface p-3">
                  {p.imageUrl
                    ? <img src={p.imageUrl} alt="" width={64} height={64} loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
                    : <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-fill text-accent" aria-hidden><ShoppingBag className="size-6" strokeWidth={1.75} /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.label}</p>
                    {p.priceCents != null && <p className="num text-sm text-muted">{formatEUR(p.priceCents)}</p>}
                  </div>
                  {href && (
                    <a href={href} rel="noopener nofollow" className="key-primary press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold" {...(preview ? { tabIndex: -1 } : {})}>
                      {p.url ? "Comprar" : <><MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />Pedir</>}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          {products.some((p) => !p.url) && <p className="bio-sub mt-2 text-center text-xs">«Pedir» abre WhatsApp con el mensaje ya escrito.</p>}
        </section>
      )}

      {bio.kit && <KitCard kit={bio.kit} href={kitHref ?? null} />}

      {contact}

      {branded && (
        <footer className="bio-sub pt-4 text-center text-xs">
          <Link href="/conoce" className="inline-flex min-h-11 items-center" {...(preview ? { tabIndex: -1 } : {})}>Hecho con <span className="ml-1 font-display text-sm">biburu</span></Link>
        </footer>
      )}
    </div>
  );
}

/** Media kit resumido (en la bio) o completo (en /@usuario/kit). */
export function KitCard({ kit, href, full }: { kit: MediaKit; href: string | null; full?: boolean }) {
  if (!kit.accounts.length && !kit.top.length) return null;
  return (
    <section className="w-full rounded-[22px] border border-border bg-surface p-5" aria-labelledby="bio-kit">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bio-kit" className="font-display text-xl">Media kit</h2>
        {href && !full && <a href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">Ver completo</a>}
      </div>
      <p className="mt-3 text-sm text-muted">Seguidores en total</p>
      <p className="num font-display text-[2.5rem] leading-none tracking-[-0.03em]">{formatFollowers(kit.totalFollowers)}</p>
      <ul className={cn("mt-4 grid gap-2", kit.accounts.length > 1 && "grid-cols-2")}>
        {kit.accounts.map((a) => (
          <li key={a.platform + (a.username ?? "")} className="rounded-2xl bg-fill p-3">
            <p className="text-xs text-muted">{NETWORK_LABEL[a.platform]}{a.username ? ` · @${a.username}` : ""}</p>
            <p className="num mt-0.5 text-lg font-semibold">{a.followers != null ? formatFollowers(a.followers) : "—"}</p>
            {full && a.reach30d != null && <p className="text-xs text-muted">Alcance 30 días: <span className="num">{formatFollowers(a.reach30d)}</span></p>}
            {a.declared && <p className="text-xs text-muted">Dato que indica la creadora</p>}
          </li>
        ))}
      </ul>
      {kit.reach30d != null && !full && <p className="mt-3 text-sm text-muted">Alcance de los últimos 30 días: <span className="num font-semibold text-foreground">{formatFollowers(kit.reach30d)}</span></p>}
      {kit.top.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Lo que mejor funcionó</h3>
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {kit.top.map((t, i) => {
              const inner = (
                <>
                  {t.thumbnailUrl ? <img src={t.thumbnailUrl} alt="" loading="lazy" className="aspect-[3/4] w-full rounded-xl object-cover" /> : <span className="block aspect-[3/4] w-full rounded-xl bg-fill" />}
                  <span className="num mt-1 block text-xs text-muted">{t.views != null ? `${formatFollowers(t.views)} vistas` : t.interactions != null ? `${formatFollowers(t.interactions)} interacciones` : NETWORK_LABEL[t.platform]}</span>
                </>
              );
              return <li key={i}>{t.permalink ? <a href={t.permalink} rel="noopener nofollow" target="_blank" aria-label={`Publicación ${i + 1} en ${NETWORK_LABEL[t.platform]}`}>{inner}</a> : inner}</li>;
            })}
          </ul>
        </>
      )}
    </section>
  );
}

import { headers } from "next/headers";
import { BioEditor, BioSetup } from "@/components/bio/bio-editor";
import { Inquiries } from "@/components/bio/inquiries";
import { CreateTabs } from "@/components/layout/create-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { BIO_THEMES, type BioTheme } from "@/lib/bio/kit";
import { loadMyBio } from "@/lib/bio/service";
import { getContext } from "@/lib/context";
import { normalizeSlug } from "@/lib/bio/slug";
import { getFeatures } from "@/lib/features-server";
import type { LinkKind } from "@/lib/bio/slug";

export const metadata = { title: "Link in bio" };

/** Crear › «Link in bio»: editor con vista previa (se puede usar sin plan), clics de 30 días y propuestas «Trabaja conmigo». */
export default async function BioPage() {
  const [data, ent, features, h] = await Promise.all([loadMyBio(), getEntitlements(), getFeatures(), headers()]);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "bi-buru.vercel.app"}`;
  const header = features.simpleNav
    ? <PageHeader title="Crear" subtitle="Tu página de enlaces: lo tuyo, tus productos y un botón para que las marcas te escriban." />
    : <PageHeader title="Link in bio" subtitle="Tu página de enlaces con productos, media kit y contacto para marcas." />;
  if (!data.page) {
    return (
      <>
        {header}
        <CreateTabs active="bio" />
        <BioSetup suggestedName={data.displayName ?? ""} suggestedSlug={normalizeSlug(data.displayName ?? "")} origin={origin} />
      </>
    );
  }
  const { page } = data;
  const { supabase, workspaceId } = await getContext();
  const [{ data: accounts }, { data: products }] = await Promise.all([
    supabase.from("social_accounts").select("id, platform, username").eq("workspace_id", workspaceId).order("platform"),
    supabase.from("products").select("id, name, price_cents").eq("workspace_id", workspaceId).eq("active", true).order("name").limit(100),
  ]);
  return (
    <>
      {header}
      <CreateTabs active="bio" />
      <BioEditor
        key={data.links.map((l) => `${l.id}:${l.updated_at}`).join(",")}
        origin={origin}
        canPublish={ent.can("linkInBio")}
        canKit={ent.can("mediaKit")}
        canPro={ent.can("bioPro")}
        page={{
          slug: page.slug, display_name: page.display_name, bio: page.bio ?? "", avatar_url: page.avatar_url ?? "", whatsapp: page.whatsapp ?? "",
          theme: (BIO_THEMES as readonly string[]).includes(page.theme) ? (page.theme as BioTheme) : "cristal",
          published: page.published, show_media_kit: page.show_media_kit, show_contact: page.show_contact, kit_account_ids: page.kit_account_ids,
        }}
        links={data.links.map((l) => ({ id: l.id, kind: l.kind as LinkKind, label: l.label, url: l.url, price_cents: l.price_cents, image_url: l.image_url, enabled: l.enabled, clicks: data.clicks[l.id] ?? 0 }))}
        accounts={(accounts ?? []).map((a) => ({ id: a.id, platform: a.platform, username: a.username }))}
        products={(products ?? []).map((p) => ({ id: p.id, name: p.name, price_cents: p.price_cents }))}
      />
      <Inquiries items={data.inquiries} />
    </>
  );
}

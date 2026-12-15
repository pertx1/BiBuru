import Link from "next/link";
import { notFound } from "next/navigation";
import { BusinessFormButton } from "@/components/businesses/business-form";
import { BusinessIcon } from "@/components/businesses/business-icon";
import { BusinessTabs } from "@/components/businesses/business-tabs";
import { isOwner } from "@/lib/owner-server";
import { getBusiness } from "@/lib/data";
import { listFeeRules } from "@/lib/orders/data";
import { z } from "zod";

export default async function BusinessLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [business, owner, feeRules] = await Promise.all([
    getBusiness(id), isOwner(),
    listFeeRules(id).catch((e) => { console.error("[negocio] comisiones:", e instanceof Error ? e.message : e); return null; }),
  ]);
  if (!business) notFound();
  return (
    <>
      <Link href="/negocios" className="mb-1 inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground">← Negocios</Link>
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <BusinessIcon name={business.icon} color={business.color} className="size-11" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[2rem] leading-tight">{business.name}{business.archived && <span className="ml-2 text-sm font-normal text-muted">archivado</span>}</h1>
          {business.description && <p className="line-clamp-2 text-sm text-muted">{business.description}</p>}
        </div>
        <BusinessFormButton business={business} canProduction={owner} feeRules={feeRules} />
      </header>
      <BusinessTabs id={id} production={business.production_enabled} />
      <div className="mt-5">{children}</div>
    </>
  );
}

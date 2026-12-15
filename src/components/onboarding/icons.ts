import {
  AtSign, Boxes, Briefcase, Camera, CheckSquare, Clapperboard, Ellipsis, Handshake, Layers, Lightbulb, Package, Palette,
  Printer, Receipt, Shirt, ShoppingBag, Sparkles, Sprout, Store, Target, TrendingUp, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { Kind, ModuleId, Stage, UseCase } from "@/lib/onboarding/catalog";

export const USE_ICONS: Record<UseCase, LucideIcon> = { products: Package, services: Handshake, content: Clapperboard, clients: Users, personal: CheckSquare };
export const KIND_ICONS: Record<Kind, LucideIcon> = { online_shop: ShoppingBag, local_shop: Store, custom_apparel: Shirt, services: Briefcase, creator: Camera, personal_brand: Sparkles, agency: Palette, other: Ellipsis };
export const MODULE_ICONS: Record<ModuleId, LucideIcon> = { sales: Receipt, stock: Boxes, expenses: Wallet, content: Clapperboard, social: AtSign, goals: Target, production: Printer };
export const STAGE_ICONS: Record<Stage, LucideIcon> = { idea: Lightbulb, starting: Sprout, growing: TrendingUp, several: Layers };

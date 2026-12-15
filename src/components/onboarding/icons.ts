import {
  Aperture, AtSign, Boxes, Briefcase, Camera, CheckSquare, Clapperboard, Download, Ellipsis, Handshake, Layers, Lightbulb, MessageCircle, Music2, Package, Palette,
  Play, Printer, Receipt, Repeat2, Search, Shirt, ShoppingBag, Sparkles, Sprout, Store, Target, TrendingUp, Users, Video, Wallet, WandSparkles, type LucideIcon,
} from "lucide-react";
import type { ApparelMode, HeardFrom, Kind, ModuleId, Stage, StartPoint, UseCase } from "@/lib/onboarding/catalog";

export const USE_ICONS: Record<UseCase, LucideIcon> = { products: Package, services: Handshake, content: Clapperboard, clients: Users, personal: CheckSquare };
export const KIND_ICONS: Record<Kind, LucideIcon> = { online_shop: ShoppingBag, local_shop: Store, custom_apparel: Shirt, services: Briefcase, creator: Camera, personal_brand: Sparkles, agency: Palette, other: Ellipsis,
  resale: Repeat2, digital: Download, custom_made: WandSparkles, photo_video: Aperture, ugc: Video,
};
export const MODULE_ICONS: Record<ModuleId, LucideIcon> = { sales: Receipt, stock: Boxes, expenses: Wallet, content: Clapperboard, social: AtSign, goals: Target, production: Printer };
export const START_ICONS: Record<StartPoint, LucideIcon> = { sell: ShoppingBag, create: Clapperboard, both: Layers, zero: Sprout };
export const STAGE_ICONS: Record<Stage, LucideIcon> = { idea: Lightbulb, starting: Sprout, growing: TrendingUp, several: Layers };
export const HEARD_ICONS: Record<HeardFrom, LucideIcon> = { tiktok: Music2, instagram: Camera, youtube: Play, friend: Users, google: Search, other: MessageCircle };
export const APPAREL_ICONS: Record<ApparelMode, LucideIcon> = { print: Printer, stock: Package };

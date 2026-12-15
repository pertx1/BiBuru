import { Aperture, Briefcase, Camera, Code, Download, Dumbbell, Home, Music, Palette, Repeat2, Shirt, ShoppingBag, Sparkles, Store, Utensils, Video, WandSparkles, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase, shirt: Shirt, "shopping-bag": ShoppingBag, store: Store, palette: Palette, camera: Camera,
  code: Code, utensils: Utensils, dumbbell: Dumbbell, music: Music, home: Home, sparkles: Sparkles,
  repeat: Repeat2, download: Download, wand: WandSparkles, aperture: Aperture, video: Video,
};

export function BusinessIcon({ name, color, className = "size-9" }: { name: string; color: string; className?: string }) {
  const Icon = ICONS[name] ?? Briefcase;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg ${className}`} style={{ backgroundColor: `${color}1f`, color }}>
      <Icon className="size-1/2" aria-hidden />
    </span>
  );
}

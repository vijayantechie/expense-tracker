import {
  BookOpen,
  Briefcase,
  Car,
  CircleEllipsis,
  CirclePlus,
  Coins,
  Dumbbell,
  Gift,
  HeartPulse,
  House,
  Laptop,
  PawPrint,
  Plane,
  ShoppingBag,
  Smartphone,
  Ticket,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  zap: Zap,
  house: House,
  ticket: Ticket,
  "heart-pulse": HeartPulse,
  "book-open": BookOpen,
  "circle-ellipsis": CircleEllipsis,
  briefcase: Briefcase,
  laptop: Laptop,
  coins: Coins,
  gift: Gift,
  "circle-plus": CirclePlus,
  wallet: Wallet,
  dumbbell: Dumbbell,
  plane: Plane,
  smartphone: Smartphone,
  "paw-print": PawPrint,
};

/** Coloured rounded square with the category's icon. */
export function CategoryIcon({ icon, color, size = 36 }: { icon: string; color: string; size?: number }) {
  const Icon = CATEGORY_ICONS[icon] ?? CircleEllipsis;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[10px]"
      style={{ width: size, height: size, color, backgroundColor: `color-mix(in srgb, ${color} 14%, white)` }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={2} aria-hidden />
    </span>
  );
}

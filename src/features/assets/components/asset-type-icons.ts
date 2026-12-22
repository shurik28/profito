import {
  Banknote,
  Briefcase,
  Car,
  CreditCard,
  Globe,
  Landmark,
  Gem,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

/** Icon per asset type, so cash, a card or a wallet are recognizable at a glance. */
const TYPE_ICONS: Record<string, LucideIcon> = {
  cash: Banknote,
  bank_account: CreditCard,
  e_wallet: Smartphone,
  foreign_currency: Globe,
  deposit: Landmark,
  vehicle: Car,
  business: Briefcase,
  collectible: Gem,
};

/** Falls back to the category icon for types without their own. */
export function iconForType(typeKey: string, fallback: LucideIcon): LucideIcon {
  return TYPE_ICONS[typeKey] ?? fallback;
}

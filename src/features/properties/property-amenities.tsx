import { BatteryCharging, Landmark, ShieldCheck, type LucideIcon } from "lucide-react";

import type { Amenity } from "@/lib/db/property-amenities";
import { AMENITY_LABELS } from "./property-labels";

const ICONS: Record<Amenity, LucideIcon> = {
  eoselya: Landmark,
  shelter: ShieldCheck,
  backup_power: BatteryCharging,
};

type PropertyAmenitiesProps = { amenities: readonly Amenity[] };

/** The signs of a property on its card: an icon with a short label (an icon alone says nothing on a phone). */
export const PropertyAmenities = ({ amenities }: PropertyAmenitiesProps) => {
  if (amenities.length === 0) return null;
  return (
    <ul aria-label="Зручності" className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm font-medium text-foreground">
      {amenities.map((amenity) => {
        const Icon = ICONS[amenity];
        return (
          <li key={amenity} className="inline-flex items-center gap-1.5">
            <Icon className="size-4 shrink-0 text-brand-text" aria-hidden="true" />
            {AMENITY_LABELS[amenity]}
          </li>
        );
      })}
    </ul>
  );
};

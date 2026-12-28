import { CircleAlert, CircleCheck, CircleMinus, Clock } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { DELIVERY_STATUS_LABELS, type DeliveryStatus } from "./delivery-labels";

const ICONS: Record<DeliveryStatus, LucideIcon> = {
  sent: CircleCheck,
  pending: Clock,
  failed: CircleAlert,
  skipped: CircleMinus,
};

type DeliveryBadgeProps = {
  status: DeliveryStatus;
  /** Visible channel name before the badge (the lead page); in the list the column header names it. */
  channel?: string;
};

/** Delivery state of one channel: icon + word, never colour alone. */
export const DeliveryBadge = ({ status, channel }: DeliveryBadgeProps) => {
  const Icon = ICONS[status];
  return (
    <span className="dh-delivery">
      {channel && <span className="dh-delivery__channel">{channel}</span>}
      <span className={`dh-badge dh-badge--${status}`}>
        <Icon size={14} aria-hidden="true" />
        {DELIVERY_STATUS_LABELS[status]}
      </span>
    </span>
  );
};

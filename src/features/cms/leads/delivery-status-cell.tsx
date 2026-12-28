"use client";

import type { DefaultCellComponentProps } from "payload";

import { DeliveryBadge } from "./delivery-badge";
import { isDeliveryStatus } from "./delivery-labels";

/** List cell of `plektan_status` / `telegram_status`: a badge instead of a bare word. */
export const DeliveryStatusCell = ({ cellData }: DefaultCellComponentProps) =>
  isDeliveryStatus(cellData) ? <DeliveryBadge status={cellData} /> : <span className="dh-muted">—</span>;

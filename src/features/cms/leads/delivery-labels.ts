// Relative imports only: the Payload config (leads collection) loads this file too.

export const DELIVERY_STATUSES = ["pending", "sent", "failed", "skipped"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** One word per delivery state, the same in the list, the lead page and the filters. */
export const DELIVERY_STATUS_LABELS = {
  sent: "Надіслано",
  pending: "Очікує",
  failed: "Помилка",
  skipped: "Вимкнено",
} as const satisfies Record<DeliveryStatus, string>;

export const isDeliveryStatus = (value: unknown): value is DeliveryStatus =>
  DELIVERY_STATUSES.some((status) => status === value);

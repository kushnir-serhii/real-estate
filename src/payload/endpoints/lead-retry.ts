// Relative imports only: the Payload CLI loads this file too.
import type { PayloadHandler } from "payload";

import { isSameOriginRequest } from "../../lib/http/same-origin";
import { isStaffUser } from "../access";

/** `POST /api/cms/leads/:id/retry` with `{ "channel": "plektan" | "telegram" }`: «Надіслати ще раз» (spec 007). */
export const retryLeadEndpoint: PayloadHandler = async (req) => {
  if (!isStaffUser(req.user)) return Response.json({ message: "Немає доступу" }, { status: 403 });
  if (!isSameOriginRequest(req as unknown as Request)) return Response.json({ message: "Запит відхилено" }, { status: 403 });
  const body: unknown = await req.json?.().catch(() => null);
  const channel = typeof body === "object" && body !== null && "channel" in body ? body.channel : null;
  if (channel !== "plektan" && channel !== "telegram") return Response.json({ message: "Невідомий канал" }, { status: 400 });

  // Loaded on demand: server-only code the CLI must not load.
  const { retryLeadChannel } = await import("../../features/leads/deliver-lead");
  const result = await retryLeadChannel(String(req.routeParams?.id ?? ""), channel);
  return Response.json(result);
};

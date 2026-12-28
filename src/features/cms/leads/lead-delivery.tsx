"use client";

import { CircleAlert, CircleCheck, Info, LoaderCircle, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";

import { formatKyivDateTime } from "@/lib/format/format-kyiv-date-time";
import { DeliveryBadge } from "./delivery-badge";
import { isDeliveryStatus, type DeliveryStatus } from "./delivery-labels";
import { describeDeliveryError } from "./describe-delivery-error";
import type { RetryChannel } from "./retry-state";

/** How many automatic attempts the cron makes (`MAX_DELIVERY_ATTEMPTS`, kept out of this client bundle). */
type DeliveryLimits = { maxAttempts: number; skippedRequeueDays: number };

export type ChannelState = {
  status: DeliveryStatus;
  attempts: number;
  error: string | null;
  nextAttemptAt: string | null;
  alertedAt: string | null;
  /** Plektan only. */
  itemId?: string | null;
};

type LeadDeliveryProps = {
  leadId: string;
  channels: Record<RetryChannel, ChannelState>;
  /** The channel is configured now (keys or a fixture mode): decides what a `skipped` one offers. */
  channelOn: Record<RetryChannel, boolean>;
  limits: DeliveryLimits;
};

const SERVICE: Record<RetryChannel, string> = { plektan: "Plektan", telegram: "Telegram" };
const CHANNELS: RetryChannel[] = ["plektan", "telegram"];

const SUMMARY: Record<Exclude<DeliveryStatus, "failed">, Record<RetryChannel, string>> = {
  sent: { plektan: "Заявка є в Plektan.", telegram: "Менеджер отримав повідомлення в Telegram." },
  pending: {
    plektan: "Ще надсилається. Сайт спробує сам, нічого робити не треба.",
    telegram: "Ще надсилається. Сайт спробує сам, нічого робити не треба.",
  },
  skipped: {
    plektan: "Канал вимкнено (немає ключів). Заявка збережена тут, в адмінці.",
    telegram: "Канал вимкнено (немає ключів). Заявка збережена тут, в адмінці.",
  },
};

const OUTCOMES = ["sent", "failed", "skipped", "not_due"] as const;
type Outcome = (typeof OUTCOMES)[number];
type Result = { tone: "success" | "error" | "info"; text: string };
type Phase = { status: "idle" } | { status: "pending" } | { status: "done"; result: Result };

const ICONS = { success: CircleCheck, error: CircleAlert, info: Info } as const;

const dateTime = (iso: string) => {
  const { date, time } = formatKyivDateTime(iso);
  return `${date}, ${time}`;
};

const readString = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const readNumber = (value: unknown): number => (typeof value === "number" ? value : 0);

/** A lead from `GET /api/cms/leads/:id` → the two channel states (anything unexpected → `null`). */
const channelsFrom = (doc: unknown): Record<RetryChannel, ChannelState> | null => {
  if (typeof doc !== "object" || doc === null) return null;
  const row: Record<string, unknown> = { ...doc };
  const read = (channel: RetryChannel): ChannelState | null => {
    const status = row[`${channel}_status`];
    if (!isDeliveryStatus(status)) return null;
    return {
      status,
      attempts: readNumber(row[`${channel}_attempts`]),
      error: readString(row[`${channel}_error`]),
      nextAttemptAt: readString(row[`${channel}_next_attempt_at`]),
      alertedAt: readString(row[`${channel}_alerted_at`]),
      ...(channel === "plektan" ? { itemId: readString(row.plektan_item_id) } : {}),
    };
  };
  const plektan = read("plektan");
  const telegram = read("telegram");
  return plektan && telegram ? { plektan, telegram } : null;
};

const outcomeOf = (body: unknown): { found: boolean; outcome: Outcome } | null => {
  if (typeof body !== "object" || body === null || !("found" in body) || !("outcome" in body)) return null;
  const outcome = OUTCOMES.find((value) => value === body.outcome);
  return outcome && typeof body.found === "boolean" ? { found: body.found, outcome } : null;
};

const resultOf = (channel: RetryChannel, outcome: Outcome, state: ChannelState | undefined): Result => {
  const service = SERVICE[channel];
  switch (outcome) {
    case "sent":
      return { tone: "success", text: `Надіслано в ${service}.` };
    case "failed":
      return { tone: "error", text: `Не вдалося: ${describeDeliveryError(channel, state?.error ?? null)}.` };
    case "skipped":
      return { tone: "info", text: `${service} вимкнено (немає ключів), тож нічого не надіслано. Заявка збережена тут.` };
    case "not_due":
      return { tone: "info", text: "Повторювати вже не треба: стан доставки змінився, його оновлено." };
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
};

type ChannelBlockProps = {
  leadId: string;
  channel: RetryChannel;
  state: ChannelState;
  on: boolean;
  limits: DeliveryLimits;
  onUpdated: (channels: Record<RetryChannel, ChannelState>) => void;
};

/** One channel: state, attempts, the error in plain words, what happens next, «Повторити». */
const ChannelBlock = ({ leadId, channel, state, on, limits, onUpdated }: ChannelBlockProps) => {
  const [phase, setPhase] = useState<Phase>({ status: "idle" });
  const statusRef = useRef<HTMLParagraphElement>(null);
  const service = SERVICE[channel];
  const failed = state.status === "failed";
  const canRetry = failed || (state.status === "skipped" && on);
  const exhausted = failed && state.attempts >= limits.maxAttempts;
  const scheduled = state.nextAttemptAt !== null && (state.status === "failed" || state.status === "pending");

  const retry = async () => {
    setPhase({ status: "pending" });
    let result: Result;
    try {
      const response = await fetch(`/api/cms/leads/${encodeURIComponent(leadId)}/retry`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const parsed = outcomeOf(await response.json().catch(() => null));
      if (!response.ok || !parsed) throw new Error(`retry ${response.status}`);
      if (!parsed.found) {
        result = { tone: "error", text: "Заявку не знайдено: можливо, її видалили." };
      } else {
        // The new state of both channels (attempts, error, next attempt) from the database.
        const fresh = await fetch(`/api/cms/leads/${encodeURIComponent(leadId)}?depth=0`, { credentials: "same-origin" });
        const channels = fresh.ok ? channelsFrom(await fresh.json()) : null;
        if (channels) onUpdated(channels);
        result = resultOf(channel, parsed.outcome, channels?.[channel]);
      }
    } catch {
      result = { tone: "error", text: "Не вдалося зв’язатися із сервером. Перевірте інтернет і спробуйте ще раз." };
    }
    setPhase({ status: "done", result });
    // The button may be gone now (sent): keep the focus on the result.
    statusRef.current?.focus();
  };

  const result = phase.status === "done" ? phase.result : null;
  const ResultIcon = result ? ICONS[result.tone] : null;
  const attemptsText =
    state.attempts > limits.maxAttempts
      ? `${state.attempts} (більше за ліміт ${limits.maxAttempts} — через повтори вручну)`
      : `${state.attempts} з ${limits.maxAttempts}`;

  return (
    <div className="dh-channel">
      <div className="dh-row">
        <h3 className="dh-channel__title">{service}</h3>
        <DeliveryBadge status={state.status} />
      </div>

      {state.status === "failed" ? (
        <div className="dh-stack dh-channel__failed">
          <p className="dh-result dh-result--error">
            <CircleAlert size={16} aria-hidden="true" />
            {describeDeliveryError(channel, state.error)}
          </p>
          <p className="dh-muted dh-small">
            {exhausted
              ? "Автоматичні спроби вичерпано: сайт більше не надсилатиме сам. Натисніть «Повторити», коли проблему усунуто."
              : "Сайт ще спробує надіслати сам. Можна не чекати й повторити зараз."}
          </p>
        </div>
      ) : (
        <p className="dh-muted dh-small">
          {state.status === "skipped" && on
            ? `Заявка прийшла, коли канал ще не був підключений. Сайт надішле її сам, якщо їй менше ${limits.skippedRequeueDays} днів, або натисніть «Надіслати».`
            : SUMMARY[state.status][channel]}
        </p>
      )}

      <dl className="dh-facts">
        <div>
          <dt>Спроб</dt>
          <dd className="dh-num">{attemptsText}</dd>
        </div>
        {scheduled && state.nextAttemptAt && (
          <div>
            <dt>Наступна спроба</dt>
            <dd className="dh-num">{dateTime(state.nextAttemptAt)}</dd>
          </div>
        )}
        {state.itemId && (
          <div>
            <dt>Номер у Plektan</dt>
            <dd className="dh-num">{state.itemId}</dd>
          </div>
        )}
      </dl>

      {state.alertedAt && (
        <p className="dh-muted dh-small">Менеджера повідомлено в Telegram {dateTime(state.alertedAt)}</p>
      )}

      {canRetry && (
        <div className="dh-row">
          <button type="button" className="dh-button" disabled={phase.status === "pending"} onClick={retry}>
            {phase.status === "pending" ? (
              <LoaderCircle size={18} className="dh-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={18} aria-hidden="true" />
            )}
            {phase.status === "pending" ? "Надсилаємо…" : failed ? "Повторити" : "Надіслати"}
            <span className="dh-visually-hidden">{failed ? ` надсилання в ${service}` : ` в ${service}`}</span>
          </button>
        </div>
      )}

      <p
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className={`dh-result dh-result--${phase.status === "pending" ? "info" : (result?.tone ?? "info")}`}
      >
        {phase.status === "pending"
          ? `Надсилаємо в ${service}…`
          : result &&
            ResultIcon && (
              <>
                <ResultIcon size={16} aria-hidden="true" />
                {result.text}
              </>
            )}
      </p>
    </div>
  );
};

/** Delivery to Plektan and the manager's Telegram, with «Повторити» for a failed channel (spec 007). */
export const LeadDelivery = ({ leadId, channels: initial, channelOn, limits }: LeadDeliveryProps) => {
  const [channels, setChannels] = useState(initial);
  return (
    <section className="dh-panel dh-stack dh-lead__delivery" aria-labelledby="dh-lead-delivery">
      <h2 id="dh-lead-delivery" className="dh-panel__title">
        Доставка
      </h2>
      <p className="dh-muted dh-small">Заявка вже збережена на сайті. Тут видно, чи дійшла вона до CRM і менеджера.</p>
      <div className="dh-channels">
        {CHANNELS.map((channel) => (
          <ChannelBlock
            key={channel}
            leadId={leadId}
            channel={channel}
            state={channels[channel]}
            on={channelOn[channel]}
            limits={limits}
            onUpdated={setChannels}
          />
        ))}
      </div>
    </section>
  );
};

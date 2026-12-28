import { ExternalLink, Mail, Phone } from "lucide-react";
import type { UIFieldServerProps } from "payload";
import type { ReactNode } from "react";

import { PROPERTY_TYPE_LABELS } from "@/features/properties/property-labels";
import { MAX_DELIVERY_ATTEMPTS, SKIPPED_REQUEUE_DAYS } from "@/features/leads/retry-schedule";
import { getLeadTranscript, type LeadTranscript } from "@/lib/db/assistant";
import { formatKyivDateTime } from "@/lib/format/format-kyiv-date-time";
import { formatUaPhone } from "@/lib/format/format-phone";
import { toTel } from "@/lib/format/to-tel";
import { resolvePlektanLeadsMode } from "@/lib/plektan";
import { getTelegramMode } from "@/lib/telegram";
import type { Lead, Property } from "@/payload-types";
import { aiWishFacts } from "./ai-wish-facts";
import { isDeliveryStatus } from "./delivery-labels";
import { LeadDelivery, type ChannelState } from "./lead-delivery";
import { LEAD_KIND_LABELS } from "./lead-kind-labels";
import { readLeadUtm } from "./read-lead-utm";
import { readLeadWishes } from "./read-lead-wishes";

type Fact = { label: string; value: ReactNode; numeric?: boolean };

const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="dh-facts">
    {facts.map((fact) => (
      <div key={fact.label}>
        <dt>{fact.label}</dt>
        <dd className={fact.numeric ? "dh-num" : undefined}>{fact.value}</dd>
      </div>
    ))}
  </dl>
);

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section className="dh-panel dh-stack" aria-labelledby={id}>
    <h2 id={id} className="dh-panel__title">
      {title}
    </h2>
    {children}
  </section>
);

const OutLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="dh-link dh-out-link">
    {children}
    <ExternalLink size={14} aria-hidden="true" />
    <span className="dh-visually-hidden"> (відкриється в новій вкладці)</span>
  </a>
);

const dateTime = (iso: string) => {
  const { date, time } = formatKyivDateTime(iso);
  return `${date}, ${time}`;
};

const DEAL_WISH = { buy: "купити", rent: "орендувати" } as const;

const UTM_LABELS: Record<string, string> = {
  utm_source: "Джерело",
  utm_medium: "Канал",
  utm_campaign: "Кампанія",
  utm_content: "Оголошення",
  utm_term: "Ключове слово",
};

/** Only our own paths and http(s) URLs become links; anything else is shown as text. */
const pageHref = (url: string): string | null => {
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return /^https?:\/\//i.test(url) ? url : null;
};

type LeadProperty = Pick<Property, "id" | "title" | "slug" | "status" | "source" | "external_id">;

const PropertyValue = ({ property }: { property: LeadProperty }) => (
  <span className="dh-stack dh-stack--tight">
    {property.status === "published" ? (
      <OutLink href={`/catalog/${property.slug}`}>{property.title}</OutLink>
    ) : (
      <span>{property.title}</span>
    )}
    <span className="dh-row dh-small">
      <a href={`/admin/collections/properties/${property.id}`} className="dh-link">
        Відкрити в адмінці
      </a>
      {property.source === "plektan" && property.external_id && (
        <span className="dh-muted dh-num">№ у Plektan {property.external_id}</span>
      )}
    </span>
    {property.status === "hidden" && <span className="dh-muted dh-small">Об’єкт знято з публікації, на сайті його не видно.</span>}
  </span>
);

const ROLE_LABELS = { user: "Відвідувач", assistant: "Асистент" } as const;

const Transcript = ({ transcript }: { transcript: LeadTranscript | { status: "error" } }) => {
  switch (transcript.status) {
    case "available":
      return transcript.messages.length > 0 ? (
        <ol className="dh-transcript">
          {transcript.messages.map((message, index) => (
            <li key={`${message.created_at}-${index}`} className={`dh-transcript__item dh-transcript__item--${message.role}`}>
              <p className="dh-row dh-small">
                <span className="dh-transcript__role">{ROLE_LABELS[message.role]}</span>
                <span className="dh-muted dh-num">{dateTime(message.created_at)}</span>
              </p>
              <p className="dh-transcript__text">{message.content}</p>
              {message.properties && message.properties.length > 0 && (
                <ul className="dh-transcript__found">
                  {message.properties.map((property, i) => (
                    <li key={`${property.url}-${i}`}>
                      <OutLink href={property.url}>{property.title}</OutLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="dh-muted">У переписці немає повідомлень.</p>
      );
    case "deleted":
      return <p className="dh-muted">Переписку видалено автоматично через 30 днів. Побажання клієнта збережено в заявці.</p>;
    case "error":
      return (
        <p role="alert" className="dh-result dh-result--error">
          Не вдалося завантажити переписку. Заявка на місці — оновіть сторінку, щоб спробувати ще раз.
        </p>
      );
    default: {
      const unreachable: never = transcript;
      return unreachable;
    }
  }
};

const channelState = (lead: Partial<Lead>, channel: "plektan" | "telegram"): ChannelState => {
  const status = lead[`${channel}_status`];
  return {
    status: isDeliveryStatus(status) ? status : "pending",
    attempts: lead[`${channel}_attempts`] ?? 0,
    error: lead[`${channel}_error`] ?? null,
    nextAttemptAt: lead[`${channel}_next_attempt_at`] ?? null,
    alertedAt: lead[`${channel}_alerted_at`] ?? null,
    ...(channel === "plektan" ? { itemId: lead.plektan_item_id ?? null } : {}),
  };
};

/**
 * A `ui` field at the top of a lead (spec 007): who, what they asked for, where from, the delivery with «Повторити» and
 * the assistant chat. Leads are read-only; the raw fields stay below in «Усі поля заявки».
 */
export const LeadOverview = async ({ data, req }: UIFieldServerProps) => {
  // The edit view's document; on «create» (never offered: leads come from the site) there is none.
  const lead: Partial<Lead> = data ?? {};
  if (!lead.id) return null;

  const propertyId = typeof lead.property === "string" ? lead.property : (lead.property?.id ?? null);
  const property: LeadProperty | null = propertyId
    ? await req.payload
        .findByID({
          collection: "properties",
          id: propertyId,
          depth: 0,
          select: { title: true, slug: true, status: true, source: true, external_id: true },
          overrideAccess: false,
          user: req.user,
          req,
          disableErrors: true,
        })
        .catch(() => null)
    : null;

  const transcript = lead.kind === "ai" ? await getLeadTranscript(lead.id).catch(() => ({ status: "error" }) as const) : null;

  const phone = lead.phone ? formatUaPhone(lead.phone) : null;
  const contact: Fact[] = [
    {
      label: "Телефон",
      value: lead.phone ? (
        <a href={phone?.href ?? `tel:${toTel(lead.phone)}`} className="dh-link dh-out-link dh-num">
          <Phone size={14} aria-hidden="true" />
          {phone?.display ?? lead.phone}
        </a>
      ) : (
        "—"
      ),
    },
  ];
  if (lead.email) {
    contact.push({
      label: "Пошта",
      value: (
        <a href={`mailto:${lead.email}`} className="dh-link dh-out-link">
          <Mail size={14} aria-hidden="true" />
          {lead.email}
        </a>
      ),
    });
  }
  if (lead.kind) contact.push({ label: "Вид", value: LEAD_KIND_LABELS[lead.kind] });
  if (lead.createdAt) contact.push({ label: "Надіслано", value: dateTime(lead.createdAt), numeric: true });

  const wishes = readLeadWishes(lead.payload);
  const request: Fact[] = [];
  if (property) request.push({ label: "Об’єкт", value: <PropertyValue property={property} /> });
  else if (propertyId) request.push({ label: "Об’єкт", value: <span className="dh-muted">Об’єкт видалено</span> });
  if (wishes.deal) request.push({ label: "Хоче", value: DEAL_WISH[wishes.deal] });
  if (wishes.propertyType) request.push({ label: "Тип", value: PROPERTY_TYPE_LABELS[wishes.propertyType] });
  if (wishes.similarTo) {
    request.push({ label: "Схожий на", value: <OutLink href={`/catalog/${wishes.similarTo.slug}`}>{wishes.similarTo.title}</OutLink> });
  }
  for (const fact of aiWishFacts(wishes)) {
    request.push({ label: fact.label, value: <span className="dh-pre">{fact.text}</span>, numeric: fact.numeric });
  }

  const order = Object.keys(UTM_LABELS);
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  const utm = readLeadUtm(lead.utm).toSorted(([a], [b]) => rank(a) - rank(b));
  const source: Fact[] = [];
  if (lead.page_url) {
    const href = pageHref(lead.page_url);
    source.push({ label: "Сторінка", value: href ? <OutLink href={href}>{lead.page_url}</OutLink> : lead.page_url });
  }
  if (lead.consent_at) source.push({ label: "Згода на обробку даних", value: dateTime(lead.consent_at), numeric: true });
  for (const [key, value] of utm) source.push({ label: UTM_LABELS[key] ?? key, value });

  return (
    <div className="dh-lead">
      <Section id="dh-lead-contact" title={lead.name ?? "Клієнт"}>
        <Facts facts={contact} />
      </Section>

      <Section id="dh-lead-request" title="Запит">
        {request.length > 0 && <Facts facts={request} />}
        {lead.message ? (
          <div className="dh-stack dh-stack--tight">
            <p className="dh-label">Повідомлення</p>
            <p className="dh-pre dh-quote">{lead.message}</p>
          </div>
        ) : request.length === 0 ? (
          <p className="dh-muted">
            Клієнт нічого не уточнив: ні об’єкта, ні побажань, ні повідомлення. Зателефонуйте й розпитайте.
          </p>
        ) : null}
      </Section>

      <LeadDelivery
        leadId={lead.id}
        channels={{ plektan: channelState(lead, "plektan"), telegram: channelState(lead, "telegram") }}
        channelOn={{ plektan: resolvePlektanLeadsMode() !== "off", telegram: getTelegramMode() !== "off" }}
        limits={{ maxAttempts: MAX_DELIVERY_ATTEMPTS, skippedRequeueDays: SKIPPED_REQUEUE_DAYS }}
      />

      <Section id="dh-lead-source" title="Звідки">
        <Facts facts={source} />
      </Section>

      {transcript && (
        <Section id="dh-lead-transcript" title="Переписка з асистентом">
          <Transcript transcript={transcript} />
        </Section>
      )}
    </div>
  );
};

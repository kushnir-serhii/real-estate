"use client";

import { useListQuery } from "@payloadcms/ui";
import { Inbox, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { ADMIN_LEAD_KINDS, hasLeadFilters, leadFiltersFromQuery, SEARCH_MAX_LENGTH } from "@/lib/db/lead-list-filters";
import type { LeadListFilters as Filters } from "@/lib/db/lead-list-filters";
import { pluralUk } from "@/lib/format/count-objects";
import { LEAD_KIND_LABELS } from "./lead-kind-labels";

const SEARCH_DELAY_MS = 400;

const countText = (n: number) =>
  `Знайдено ${n.toLocaleString("uk-UA")} ${pluralUk(n, { one: "заявку", few: "заявки", many: "заявок" })}`;

/** The filters as URL values: an empty one is `undefined`, so it drops out of the query string. */
const toQuery = (filters: Filters) => ({
  kind: filters.kind,
  from: filters.from,
  to: filters.to,
  q: filters.q,
  failed: filters.failed ? "1" : undefined,
});

/**
 * `beforeListTable` of the leads list (spec 007): kind, Kyiv days, «не доставлено» and a search by name or phone. They
 * live in the URL next to Payload's own keys; the collection's `baseFilter` turns them into a `where` on the server.
 */
export const LeadListFilters = () => {
  const id = useId();
  const { query, data, refineListData } = useListQuery();
  const filters = leadFiltersFromQuery(query);
  const [search, setSearch] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Back / forward or «Скинути фільтри» change the URL: the box follows it.
  const urlSearch = filters.q ?? "";
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch);
  if (seenUrlSearch !== urlSearch) {
    setSeenUrlSearch(urlSearch);
    setSearch(urlSearch);
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const apply = (next: Filters) => {
    if (timer.current) clearTimeout(timer.current);
    void refineListData({ ...toQuery(next), page: 1 });
  };
  const change = (patch: Filters) => apply({ ...filters, ...patch });

  const onSearch = (value: string) => {
    setSearch(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => change({ q: value.trim() || undefined }), SEARCH_DELAY_MS);
  };

  const filtered = hasLeadFilters(filters) || Boolean(query.where) || Boolean(query.search);
  const reset = () => {
    setSearch("");
    if (timer.current) clearTimeout(timer.current);
    void refineListData({ ...toQuery({}), where: undefined, search: undefined, page: 1 });
  };
  const total = data?.totalDocs;

  return (
    <div className="dh-lead-filters" data-empty={total === 0 ? "" : undefined}>
      <form
        role="search"
        aria-label="Фільтри заявок"
        className="dh-lead-filters__form"
        onSubmit={(event) => {
          event.preventDefault();
          change({ q: search.trim() || undefined });
        }}
      >
        <div className="dh-lead-filters__search">
          <label htmlFor={`${id}-q`} className="dh-label">
            Ім’я або телефон
          </label>
          <div className="dh-input-icon">
            <Search size={18} aria-hidden="true" />
            <input
              id={`${id}-q`}
              type="search"
              className="dh-input"
              value={search}
              maxLength={SEARCH_MAX_LENGTH}
              autoComplete="off"
              placeholder="Наприклад, Олена або 067 123"
              onChange={(event) => onSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="dh-lead-filters__field">
          <label htmlFor={`${id}-kind`} className="dh-label">
            Вид
          </label>
          <select
            id={`${id}-kind`}
            className="dh-input"
            value={filters.kind ?? ""}
            onChange={(event) => {
              const kind = ADMIN_LEAD_KINDS.find((value) => value === event.target.value);
              change({ kind });
            }}
          >
            <option value="">Усі заявки</option>
            {ADMIN_LEAD_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {LEAD_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </div>

        <div className="dh-lead-filters__field">
          <label htmlFor={`${id}-from`} className="dh-label">
            Від
          </label>
          <input
            id={`${id}-from`}
            type="date"
            className="dh-input"
            value={filters.from ?? ""}
            max={filters.to}
            onChange={(event) => change({ from: event.target.value || undefined })}
          />
        </div>

        <div className="dh-lead-filters__field">
          <label htmlFor={`${id}-to`} className="dh-label">
            До
          </label>
          <input
            id={`${id}-to`}
            type="date"
            className="dh-input"
            value={filters.to ?? ""}
            min={filters.from}
            onChange={(event) => change({ to: event.target.value || undefined })}
          />
        </div>

        <label htmlFor={`${id}-failed`} className="dh-check dh-lead-filters__failed">
          <input
            id={`${id}-failed`}
            type="checkbox"
            checked={filters.failed === true}
            onChange={(event) => change({ failed: event.target.checked || undefined })}
          />
          <span>Лише не доставлені</span>
        </label>
      </form>

      <div className="dh-row dh-lead-filters__summary">
        <p role="status" className="dh-muted dh-small">
          {typeof total === "number" ? countText(total) : ""}
        </p>
        {filtered && (
          <button type="button" className="dh-button dh-button--ghost" onClick={reset}>
            <X size={18} aria-hidden="true" />
            Скинути фільтри
          </button>
        )}
      </div>

      {total === 0 && (
        <div className="dh-empty">
          <Inbox size={28} aria-hidden="true" />
          {filtered ? (
            <>
              <p className="dh-empty__title">Немає заявок, що підходять під фільтри</p>
              <p className="dh-muted">Змініть дати чи вид заявки або скиньте фільтри.</p>
            </>
          ) : (
            <>
              <p className="dh-empty__title">Заявок ще немає</p>
              <p className="dh-muted">
                Щойно відвідувач надішле форму на сайті або залишить запит асистенту, заявка з’явиться тут.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

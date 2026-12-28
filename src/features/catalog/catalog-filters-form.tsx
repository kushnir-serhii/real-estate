import Form from "next/form";
import Link from "next/link";

import { FormSelect } from "@/components/form-select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AMENITY_LABELS, PROP_KIND_LABELS, PROPERTY_TYPE_LABELS } from "@/features/properties/property-labels";
import { ROOM_OPTIONS } from "@/lib/db/properties";
import type { PublishedPlaces } from "@/lib/db/properties";
import { AMENITIES, amenityApplies } from "@/lib/db/property-amenities";
import { PROP_KINDS_BY_PROPERTY, PROPERTY_TYPES } from "@/lib/db/property-values";
import { cn } from "@/lib/utils";
import { resetHref, typeHasArea, typeHasRooms } from "./catalog-params";
import type { CatalogState } from "./catalog-params";
import { DEAL_OPTIONS } from "./catalog-labels";
import { LocationPicker } from "./location-picker";
import { PriceRangeField } from "./price-range/price-range-field";

type CatalogFiltersFormProps = {
  state: CatalogState;
  places: PublishedPlaces;
  /** Unique per rendered instance (sidebar, sheet, no-JS fallback) so ids don't clash. */
  idPrefix: string;
  /** Action buttons stick to the bottom of the scrolling panel: the phone sheet or the desktop sidebar. */
  stickyActions?: "sheet" | "side";
};

// `relative` holds the hidden checkbox inside its chip: otherwise focusing it scrolls the whole panel.
const CHIP_CLASS =
  "relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-control border border-control bg-background px-4 text-sm font-medium transition-colors select-none hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-checked:hover:bg-primary dark:has-checked:bg-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 dark:bg-input/30";

const LEGEND_CLASS = "mb-2 text-sm leading-none font-medium text-foreground";

/** Keep a place from the URL selectable even if no published property is there any more. */
const withChosen = (names: string[], chosen: string[]) => [...chosen.filter((name) => !names.includes(name)), ...names];

type FieldProps = { label: string; htmlFor: string; children: React.ReactNode };

const Field = ({ label, htmlFor, children }: FieldProps) => (
  <div className="flex flex-col gap-2">
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
  </div>
);

type RangeProps = {
  idPrefix: string;
  name: "area";
  label: string;
  from?: number;
  to?: number;
};

const Range = ({ idPrefix, name, label, from, to }: RangeProps) => (
  <div className="grid grid-cols-2 gap-2">
    <div>
      <Label htmlFor={`${idPrefix}-${name}-from`} className="sr-only">
        {label} від
      </Label>
      <Input
        id={`${idPrefix}-${name}-from`}
        name={`${name}_from`}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="від"
        defaultValue={from}
        className="tabular-nums"
      />
    </div>
    <div>
      <Label htmlFor={`${idPrefix}-${name}-to`} className="sr-only">
        {label} до
      </Label>
      <Input
        id={`${idPrefix}-${name}-to`}
        name={`${name}_to`}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="до"
        defaultValue={to}
        className="tabular-nums"
      />
    </div>
  </div>
);

/**
 * Catalog filters: a plain GET form (works without JS; `next/form` navigates client-side with JS).
 * The kind list depends on the type in the URL: after changing the type, «Показати» updates it.
 */
export const CatalogFiltersForm = ({
  state,
  places,
  idPrefix,
  stickyActions,
}: CatalogFiltersFormProps) => {
  const kinds = state.property_type ? PROP_KINDS_BY_PROPERTY[state.property_type] : [];
  const amenities = AMENITIES.filter((amenity) => amenityApplies(amenity, state));
  const chosenPlaces = { district: state.district, microdistrict: state.microdistrict, metro: state.metro };
  const placeOptions = {
    district: withChosen(places.district, state.district),
    microdistrict: withChosen(places.microdistrict, state.microdistrict),
    metro: withChosen(places.metro, state.metro),
  };

  return (
    <Form action="/catalog" aria-label="Фільтри" className="flex flex-col gap-6">
      <Field label="Що потрібно" htmlFor={`${idPrefix}-deal`}>
        <FormSelect
          id={`${idPrefix}-deal`}
          name="deal"
          defaultValue={state.deal ?? ""}
          options={[{ value: "", label: "Усі варіанти" }, ...DEAL_OPTIONS]}
        />
      </Field>

      <Field label="Тип нерухомості" htmlFor={`${idPrefix}-type`}>
        <FormSelect
          id={`${idPrefix}-type`}
          name="property_type"
          defaultValue={state.property_type ?? ""}
          options={[
            { value: "", label: "Будь-який" },
            ...PROPERTY_TYPES.map((t) => ({ value: t, label: PROPERTY_TYPE_LABELS[t] })),
          ]}
        />
      </Field>

      {kinds.length > 0 && (
        <Field label="Вид" htmlFor={`${idPrefix}-kind`}>
          <FormSelect
            id={`${idPrefix}-kind`}
            name="prop_kind"
            defaultValue={state.prop_kind ?? ""}
            options={[
              { value: "", label: "Будь-який" },
              ...kinds.map((k) => ({ value: k, label: PROP_KIND_LABELS[k] })),
            ]}
          />
        </Field>
      )}

      {typeHasRooms(state.property_type) && (
        <fieldset>
          <legend className={LEGEND_CLASS}>Кімнат</legend>
          <div className="flex flex-wrap gap-2">
            {ROOM_OPTIONS.map((r) => (
              <label key={r} className={CHIP_CLASS}>
                <input
                  type="checkbox"
                  name="rooms"
                  value={r}
                  defaultChecked={state.rooms.includes(r)}
                  className="sr-only"
                />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className={LEGEND_CLASS}>Ціна</legend>
        <PriceRangeField
          variant="inline"
          id={`${idPrefix}-price`}
          defaultFrom={state.price_from}
          defaultTo={state.price_to}
          defaultCurrency={state.currency}
        />
      </fieldset>

      {typeHasArea(state.property_type) && (
        <fieldset>
          <legend className={LEGEND_CLASS}>Площа, м²</legend>
          <Range idPrefix={idPrefix} name="area" label="Площа" from={state.area_from} to={state.area_to} />
        </fieldset>
      )}

      {amenities.length > 0 && (
        <fieldset>
          <legend className={LEGEND_CLASS}>Зручності</legend>
          <div className="flex flex-wrap gap-2">
            {amenities.map((amenity) => (
              <label key={amenity} className={CHIP_CLASS}>
                <input
                  type="checkbox"
                  name="amenities"
                  value={amenity}
                  defaultChecked={state.amenities.includes(amenity)}
                  className="sr-only"
                />
                {AMENITY_LABELS[amenity]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {Object.values(placeOptions).some((names) => names.length > 0) && (
        <fieldset className="min-w-0">
          <legend className={LEGEND_CLASS}>Розташування</legend>
          <LocationPicker id={`${idPrefix}-places`} options={placeOptions} defaultValue={chosenPlaces} />
        </fieldset>
      )}

      {/* Keep the chosen order when filters change. */}
      {state.sort !== "newest" && <input type="hidden" name="sort" value={state.sort} />}

      <div
        className={cn(
          "grid grid-cols-2 gap-2",
          stickyActions && "sticky bottom-0 z-10 border-t",
          stickyActions === "sheet" && "-mx-4 bg-popover px-4 py-3",
          stickyActions === "side" && "-mx-5 bg-card px-5 py-4",
        )}
      >
        <Link href={resetHref(state)} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Скинути
        </Link>
        <Button type="submit" variant="default" size="lg">
          Показати
        </Button>
      </div>
    </Form>
  );
};

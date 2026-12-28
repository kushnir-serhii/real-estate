"use client";

import { SelectInput, useField } from "@payloadcms/ui";
import type { TextFieldClientProps } from "payload";
import type { CSSProperties } from "react";

import { METRO_STATIONS, MICRODISTRICTS } from "@/constants/places";

type PlaceSelectFieldProps = TextFieldClientProps & { list: "microdistrict" | "metro" };

const LISTS = { microdistrict: MICRODISTRICTS, metro: METRO_STATIONS } as const satisfies Record<string, readonly string[]>;

/** A neighbourhood or a metro station from the agency's list. The column stays text: a value from Plektan outside the list is kept. */
export const PlaceSelectField = ({ field, path, readOnly, list }: PlaceSelectFieldProps) => {
  const { value, setValue, showError } = useField<string | null>({ potentiallyStalePath: path });
  const names: readonly string[] = LISTS[list];
  const options = (value && !names.includes(value) ? [value, ...names] : names).map((name) => ({ value: name, label: name }));

  return (
    <SelectInput
      path={path}
      name={field.name}
      label={field.label}
      options={options}
      value={value ?? ""}
      readOnly={readOnly}
      showError={showError}
      isClearable
      placeholder="Не вказано"
      style={field.admin?.width ? ({ "--field-width": field.admin.width } as CSSProperties) : { flex: "1 1 auto" }}
      onChange={(option) => {
        const next: unknown = Array.isArray(option) ? null : option?.value;
        setValue(typeof next === "string" ? next : null);
      }}
    />
  );
};

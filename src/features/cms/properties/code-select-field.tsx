"use client";

import { SelectInput, useField, useFormFields } from "@payloadcms/ui";
import type { OptionObject, TextFieldClientProps } from "payload";
import { type CSSProperties, useEffect, useRef } from "react";

import {
  HOUSING_CLASS_LABELS,
  PROP_KIND_LABELS,
  REPAIR_LABELS,
  WALL_MATERIAL_LABELS,
} from "@/features/properties/property-labels";
import { HOUSING_CLASSES, PROP_KINDS_BY_PROPERTY, PROPERTY_TYPES, REPAIRS, WALL_MATERIALS } from "@/lib/db/property-values";

/** Which Plektan list the field shows (`clientProps.list` in the collection). */
export type CodeList = "prop_kind" | "repair" | "wall_material" | "housing_class";

type CodeSelectFieldProps = TextFieldClientProps & { list: CodeList };

const optionsOf = <K extends string>(codes: readonly K[], labels: Record<K, string>): OptionObject[] =>
  codes.map((value) => ({ value, label: labels[value] }));

const STATIC_OPTIONS: Record<Exclude<CodeList, "prop_kind">, OptionObject[]> = {
  repair: optionsOf(REPAIRS, REPAIR_LABELS),
  wall_material: optionsOf(WALL_MATERIALS, WALL_MATERIAL_LABELS),
  housing_class: optionsOf(HOUSING_CLASSES, HOUSING_CLASS_LABELS),
};

const isPropertyType = (value: unknown): value is (typeof PROPERTY_TYPES)[number] =>
  PROPERTY_TYPES.some((type) => type === value);

const readCode = (option: unknown): string | null => {
  if (typeof option === "object" && option !== null && "value" in option && typeof option.value === "string") return option.value;
  return null;
};

/**
 * A Plektan code (`prop_kind`, `repair`, `wall_material`, `housing_class`) picked from a list with Ukrainian names. The
 * column stays text (Plektan may send a code the lists don't know yet): such a value shows as «Код Plektan: …».
 * `prop_kind` offers only the kinds of the chosen property type.
 */
export const CodeSelectField = ({ field, path, readOnly, list }: CodeSelectFieldProps) => {
  const { value, setValue, showError } = useField<string | null>({ potentiallyStalePath: path });
  const propertyType = useFormFields(([fields]) => fields.property_type?.value);

  // A new property type: a kind of the old type no longer fits, so it is cleared (as in the old form).
  const previousType = useRef(propertyType);
  useEffect(() => {
    if (list !== "prop_kind" || previousType.current === propertyType) return;
    previousType.current = propertyType;
    const fits = isPropertyType(propertyType) && PROP_KINDS_BY_PROPERTY[propertyType].some((kind) => kind === value);
    if (value && !fits) setValue(null);
  }, [list, propertyType, setValue, value]);

  let options: OptionObject[];
  if (list === "prop_kind") {
    options = isPropertyType(propertyType) ? optionsOf(PROP_KINDS_BY_PROPERTY[propertyType], PROP_KIND_LABELS) : [];
  } else {
    options = STATIC_OPTIONS[list];
  }
  if (value && !options.some((option) => option.value === value)) {
    options = [{ value, label: `Код Plektan: ${value}` }, ...options];
  }

  const placeholder =
    list === "prop_kind" && !isPropertyType(propertyType) ? "Спершу оберіть тип об’єкта" : "Не вказано";

  return (
    <SelectInput
      path={path}
      name={field.name}
      label={field.label}
      description={field.admin?.description}
      options={options}
      value={value ?? ""}
      readOnly={readOnly || options.length === 0}
      required={field.required}
      showError={showError}
      isClearable
      placeholder={placeholder}
      // Payload's own fields take their share of a row the same way (`mergeFieldStyles`).
      style={field.admin?.width ? { "--field-width": field.admin.width } as CSSProperties : { flex: "1 1 auto" }}
      onChange={(option) => setValue(readCode(option))}
    />
  );
};

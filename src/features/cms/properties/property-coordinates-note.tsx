"use client";

import { useDocumentInfo, useFormFields } from "@payloadcms/ui";
import { MapPinOff, MapPin } from "lucide-react";

const isNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value);

/**
 * A `ui` field under the coordinates (spec 008): they are found from the address on save; a saved property without
 * them gets no map on its page.
 */
export const PropertyCoordinatesNote = () => {
  const { id, docPermissions } = useDocumentInfo();
  const { lat, lng } = useFormFields(([fields]) => ({ lat: fields.lat?.value, lng: fields.lng?.value }));
  // In Plektan mode the coordinates come from Plektan and can't be typed here.
  const fields = docPermissions?.fields;
  const canType = fields === true || (fields !== undefined && (fields.lat === true || fields.lat?.update === true));
  const placed = isNumber(lat) && isNumber(lng);
  if (placed) return null;

  if (!id) {
    return (
      <p className="dh-note dh-coordinates-note">
        <MapPin size={18} aria-hidden="true" />
        <span>Координати знайдуться самі за адресою, коли ви збережете об’єкт.</span>
      </p>
    );
  }
  return (
    <p className="dh-note dh-note--warning dh-coordinates-note">
      <MapPinOff size={18} aria-hidden="true" />
      <span>
        Адресу не знайдено, тож карти на сторінці об’єкта не буде.
        {canType ? " Перевірте населений пункт і вулицю або впишіть координати вручну." : ""}
      </span>
    </p>
  );
};

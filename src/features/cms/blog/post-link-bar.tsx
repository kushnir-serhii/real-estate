"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { normalizeLinkHref } from "./post-link";

type PostLinkBarProps = {
  /** The link under the cursor, if any. */
  initialHref: string;
  onApply: (href: string) => void;
  /** Null when the cursor is not inside a link. */
  onRemove: (() => void) | null;
  onClose: () => void;
};

/** Inline link form under the toolbar (no `window.prompt`). Enter applies, Escape closes. */
export const PostLinkBar = ({ initialHref, onApply, onRemove, onClose }: PostLinkBarProps) => {
  const id = useId();
  const [value, setValue] = useState(initialHref);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const apply = () => {
    const href = normalizeLinkHref(value);
    if (href === null) {
      setError("Вкажіть адресу, що починається з https://, http://, /, mailto: або tel:");
      inputRef.current?.focus();
      return;
    }
    onApply(href);
  };

  return (
    <div
      role="group"
      aria-label="Посилання"
      className="dh-editor__link"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <label htmlFor={`${id}-href`} className="dh-label">
        Адреса посилання
      </label>
      <div className="dh-editor__link-row">
        <input
          ref={inputRef}
          id={`${id}-href`}
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="https://…"
          className="dh-input"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
        />
        <div className="dh-row">
          <button type="button" className="dh-button" onClick={apply}>
            Застосувати
          </button>
          {onRemove && (
            <button type="button" className="dh-button dh-button--secondary" onClick={onRemove}>
              Прибрати
            </button>
          )}
          <button type="button" className="dh-button dh-button--ghost" onClick={onClose}>
            Закрити
          </button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="dh-result dh-result--error">
          <CircleAlert size={16} aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
};

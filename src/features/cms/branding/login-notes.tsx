import { Info } from "lucide-react";

import { isDemoMode } from "@/lib/data-driver";

/** `admin.components.beforeLogin`: in the demo the form is filled in already, one click signs in. */
export const LoginDemoNote = () =>
  isDemoMode() ? (
    <p className="dh-note dh-login-note">
      <Info size={18} aria-hidden="true" />
      <span>
        Демо: пошту й пароль уже вписано, натисніть «Увійти».
      </span>
    </p>
  ) : null;

/** `admin.components.afterLogin`: there is no password mail (spec 022), an admin sets a new password. */
export const LoginPasswordNote = () => (
  <p className="dh-muted dh-small dh-login-help">
    Забули пароль? Попросіть адміністратора агентства встановити новий.
  </p>
);

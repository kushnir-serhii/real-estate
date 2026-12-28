import Link from "next/link";

import { AdminLogo } from "./admin-logo";

/**
 * `admin.components.views.forgot`: the site sends no mail (spec 022), so there is no reset link to request. Staff ask
 * an admin, who sets a new password on their account in «Працівники».
 */
export const ForgotPasswordView = () => (
  <div className="dh-forgot">
    <div className="dh-forgot__brand">
      <AdminLogo />
    </div>
    <div className="dh-stack">
      <h1 className="dh-forgot__title">Забули пароль?</h1>
      <p className="dh-muted">
        Листів для відновлення сайт не надсилає. Попросіть адміністратора агентства: він встановить вам новий пароль у
        розділі «Працівники». Потім ви зможете змінити його у своєму профілі.
      </p>
      <p>
        <Link href="/admin/login" className="dh-link">
          Повернутися до входу
        </Link>
      </p>
    </div>
  </div>
);

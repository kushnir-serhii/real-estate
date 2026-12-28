import { isDemoMode } from "@/lib/data-driver";
import { DemoResetButton } from "@/features/cms/demo-reset-button";

/** `admin.components.beforeDashboard`: only in the demo (SQLite), a way back to the starting data. */
export const DemoResetPanel = () =>
  isDemoMode() ? (
    <section className="dh-panel dh-panel--muted dh-stack dh-dashboard-demo" aria-labelledby="dh-demo-title">
      <h2 id="dh-demo-title" className="dh-panel__title">
        Це демо
      </h2>
      <p className="dh-muted">
        Тут можна пробувати що завгодно: змінювати об’єкти, писати статті, перемикати налаштування. Якщо щось пішло не
        так, поверніть початкові дані.
      </p>
      <DemoResetButton />
    </section>
  ) : null;

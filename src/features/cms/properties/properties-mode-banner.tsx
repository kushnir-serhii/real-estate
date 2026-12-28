import { Info } from "lucide-react";
import Link from "next/link";
import type { ServerProps } from "payload";

import { isAdminUser } from "@/payload/access";

/** `beforeListTable` of the properties list: in Plektan mode there is no «Створити», and this says why. */
export const PropertiesModeBanner = async ({ payload, user }: ServerProps) => {
  const settings = await payload.findGlobal({ slug: "settings", depth: 0, overrideAccess: true });
  if (settings.properties_source !== "plektan") return null;
  return (
    <div className="dh-note dh-properties-banner">
      <Info size={18} aria-hidden="true" />
      <p>
        Зараз об’єкти ведуться в Plektan: нові з’являються тут після синхронізації, а змінити тут можна лише тексти для
        пошуку, позначки («Ексклюзив», «єОселя», укриття, резервне живлення), мікрорайон і стан об’єктів, доданих на сайті.{" "}
        {isAdminUser(user ?? null) ? (
          <>
            Щоб додавати й редагувати об’єкти тут, змініть джерело в{" "}
            <Link href="/admin/globals/settings" className="dh-link">
              налаштуваннях
            </Link>
            .
          </>
        ) : (
          "Щоб додавати об’єкти тут, попросіть адміністратора змінити джерело в налаштуваннях."
        )}
      </p>
    </div>
  );
};

import { ExternalLink, Info } from "lucide-react";
import Link from "next/link";
import type { UIFieldServerProps } from "payload";

import { isAdminUser } from "@/payload/access";
import type { Property } from "@/payload-types";

const LOCKED: Record<"plektan" | "admin", string> = {
  plektan:
    "Каталог зараз веде Plektan, і цей об’єкт приходить звідти. Тут можна змінити лише тексти для пошукових систем, мікрорайон і позначки: «Ексклюзив», «єОселя», укриття, резервне живлення. Решту редагуйте в Plektan: зміни з’являться після наступної синхронізації.",
  admin:
    "Каталог зараз веде Plektan. Цей об’єкт додано на сайті: його можна опублікувати чи сховати, а змінити — лише тексти для пошукових систем, мікрорайон і позначки: «Ексклюзив», «єОселя», укриття, резервне живлення.",
};

/**
 * A `ui` field at the top of a property (spec 008): in Plektan mode, why the fields are greyed out and where to change
 * that; for a published property, a link to its page.
 */
export const PropertyModeNote = async ({ data, req }: UIFieldServerProps) => {
  // The edit view's document; empty on «create».
  const property: Partial<Property> = data ?? {};
  const settings = await req.payload.findGlobal({ slug: "settings", depth: 0, overrideAccess: true, req });
  const plektanMode = settings.properties_source === "plektan";
  const published = property.status === "published" && property.slug;

  if (!plektanMode && !published) return null;

  return (
    <div className="dh-stack dh-property-top">
      {plektanMode && (
        <div className="dh-note">
          <Info size={18} aria-hidden="true" />
          <p>
            {LOCKED[property.source === "admin" ? "admin" : "plektan"]}{" "}
            {isAdminUser(req.user) ? (
              <>
                Щоб редагувати об’єкти тут, змініть джерело в{" "}
                <Link href="/admin/globals/settings" className="dh-link">
                  налаштуваннях
                </Link>
                .
              </>
            ) : (
              "Щоб редагувати об’єкти тут, попросіть адміністратора змінити джерело в налаштуваннях."
            )}
          </p>
        </div>
      )}
      {published && (
        <p className="dh-row">
          <a href={`/catalog/${property.slug}`} target="_blank" rel="noopener noreferrer" className="dh-link dh-out-link">
            Відкрити на сайті
            <ExternalLink size={14} aria-hidden="true" />
            <span className="dh-visually-hidden"> (відкриється в новій вкладці)</span>
          </a>
        </p>
      )}
    </div>
  );
};

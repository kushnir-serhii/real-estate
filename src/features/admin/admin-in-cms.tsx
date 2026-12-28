import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

import { AdminAuthCard } from "./admin-auth-card";

/** `DATA_DRIVER=payload`: this admin has no data there, the CMS does (until spec 022 slice 5 moves it to /admin). */
export const AdminInCms = () => (
  <AdminAuthCard title="Керування сайтом у CMS" description="Об’єкти, заявки, статті й сторінки редагуються в новій панелі.">
    <Link href="/cms" prefetch={false} className={buttonVariants({ size: "lg" })}>
      Відкрити CMS
    </Link>
  </AdminAuthCard>
);

import { redirect } from "next/navigation";

import { AdminForbidden } from "@/features/admin/admin-forbidden";
import { AdminInCms } from "@/features/admin/admin-in-cms";
import { AdminHeader } from "@/features/admin/admin-header";
import { DemoBanner } from "@/features/admin/demo-banner";
import { AdminUnconfigured } from "@/features/admin/admin-unconfigured";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getDataDriver, isDemoMode } from "@/lib/data-driver";

const PanelLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await getAdminSession();

  switch (session.state) {
    case "unconfigured":
      return getDataDriver() === "payload" ? <AdminInCms /> : <AdminUnconfigured />;
    case "anonymous":
      redirect("/admin/sign-in");
    case "forbidden":
      return <AdminForbidden email={session.email} />;
    case "admin":
      return (
        <div className="flex min-h-dvh flex-col">
          {isDemoMode() ? <DemoBanner /> : null}
          <AdminHeader email={session.email} />
          <main className="site-container flex-1 py-6 sm:py-8">{children}</main>
        </div>
      );
    default: {
      const unreachable: never = session;
      return unreachable;
    }
  }
};

export default PanelLayout;

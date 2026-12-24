import { notFound } from "next/navigation";

import { AdminNav } from "@/app/_components/admin-nav";
import { requireAdmin } from "@/lib/data/support/session";

/**
 * Chrome shared by the admin console's pages: the rail listing them, then the page.
 *
 * Checked here so a non-admin's 404 comes without the rail. Each page still checks for itself, as
 * moving between pages does not render the layout again.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await requireAdmin())) notFound();

  return (
    <div className="doc-shell">
      <AdminNav />
      <div className="doc-content">{children}</div>
    </div>
  );
}

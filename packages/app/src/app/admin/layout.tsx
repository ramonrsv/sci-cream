import { notFound } from "next/navigation";

import { AdminNav } from "@/app/_components/admin-nav";
import { fetchOpenReportCount } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/support/session";

/**
 * Chrome shared by the admin console's pages: the rail listing them, with how many reports are
 * open, then the page.
 *
 * Checked here so a non-admin's 404 comes without the rail. Each page still checks for itself, as
 * moving between pages does not render the layout again. The rail refreshes its count itself.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await requireAdmin())) notFound();

  const openReports = await fetchOpenReportCount();

  return (
    <div className="doc-shell">
      <AdminNav openReports={openReports.ok ? openReports.value : 0} />
      <div className="doc-content">{children}</div>
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminOverview } from "@/app/_components/admin-overview";
import { fetchAdminTotals } from "@/lib/data/admin";
import { requireAdmin } from "@/lib/data/support/session";

/** The totals are for admins only, and read afresh on every visit. */
export const dynamic = "force-dynamic";

/** Kept out of search indexes, as the console's other pages are. */
export const metadata: Metadata = { title: "Admin Overview", robots: { index: false } };

/** The admin console's landing page. Not found for anyone else, as with `/admin/reports`. */
export default async function AdminPage() {
  if (!(await requireAdmin())) notFound();

  const totals = await fetchAdminTotals();

  return (
    <>
      <h1 className="text-txt-prim mb-4 text-2xl font-bold">Overview</h1>
      {totals.ok ? (
        <AdminOverview totals={totals.value} />
      ) : (
        <p className="text-secondary text-sm">Totals unavailable.</p>
      )}
    </>
  );
}

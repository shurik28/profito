import { createFileRoute } from "@tanstack/react-router";
import { TopBar } from "@/components/shared/TopBar";
import { HistoryTable } from "@/features/transactions/components/HistoryTable";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({ meta: [{ title: "History — Profito" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  const { t } = useTranslation();
  return (
    <>
      <TopBar title={t("nav.history")} description={t("hist.desc")} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <HistoryTable />
      </main>
    </>
  );
}

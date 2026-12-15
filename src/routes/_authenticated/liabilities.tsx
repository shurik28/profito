import { createFileRoute } from "@tanstack/react-router";
import { Scale } from "lucide-react";
import { TopBar } from "@/components/shared/TopBar";
import { EmptyState } from "@/components/shared/EmptyState";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/liabilities")({
  head: () => ({ meta: [{ title: "Liabilities — Profito" }] }),
  component: LiabilitiesPage,
});

function LiabilitiesPage() {
  const { t } = useTranslation();
  return (
    <>
      <TopBar title={t("nav.liabilities")} description={t("liab.desc")} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <EmptyState
          icon={<Scale className="size-5" />}
          title={t("liab.emptyTitle")}
          description={t("liab.emptyBody")}
        />
      </main>
    </>
  );
}

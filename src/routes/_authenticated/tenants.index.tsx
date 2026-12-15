import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Users, Home, Banknote, Pencil, CalendarDays } from "lucide-react";
import { useMemo, useState } from "react";

import { RealEstateTabs } from "@/features/properties/components/RealEstateTabs";
import { TopBar } from "@/components/shared/TopBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TenantFormDialog } from "@/features/tenants/components/TenantFormDialog";
import { listTenants, type Tenant } from "@/features/tenants/services/tenants";
import { getDashboard, type DashboardData } from "@/features/dashboard/services/dashboard";
import { formatCurrency, formatDate } from "@/shared/i18n/utils";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { usePropertyPhoto } from "@/features/properties/hooks/use-property-photo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/shared/i18n";

export const Route = createFileRoute("/_authenticated/tenants/")({
  head: () => ({ meta: [{ title: "Tenants — Profito" }] }),
  component: TenantsPage,
});

function TenantCard({
  tenant,
  dashboard,
}: {
  tenant: Tenant;
  dashboard: DashboardData | undefined;
}) {
  const propertyStat = dashboard?.byProperty.find((p) => p.property.id === tenant.property_id);
  const property = propertyStat?.property;
  const { data: photoUrl } = usePropertyPhoto(property?.photo_url);

  const isArchived = tenant.status === "archived";
  const isActive = tenant.status === "active";
  const isUpcoming = tenant.status === "upcoming";

  return (
    <div
      className={`group relative rounded-2xl border bg-card p-5 shadow-sm transition hover:shadow-md ${isArchived ? "opacity-60 grayscale-[0.2]" : ""}`}
    >
      <div className="absolute right-3 top-3 transition-opacity opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 z-10">
        <TenantFormDialog
          tenant={tenant}
          trigger={
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full bg-background/80 text-muted-foreground hover:text-foreground"
            >
              <Pencil className="size-4" />
            </Button>
          }
        />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-12 rounded-full border">
            {photoUrl && <AvatarImage src={photoUrl} className="object-cover" />}
            <AvatarFallback className="bg-primary/10 text-primary font-medium">
              {tenant.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="pr-8">
            <h3 className="font-semibold text-lg leading-tight flex items-center gap-2">
              {tenant.name}
            </h3>
            {tenant.email && (
              <p className="text-sm text-muted-foreground leading-snug">{tenant.email}</p>
            )}
            {tenant.phone && (
              <p className="text-sm text-muted-foreground leading-snug">{tenant.phone}</p>
            )}
          </div>
        </div>

        {/* Badges */}
        <div className="shrink-0 flex flex-col items-end gap-1">
          {isActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600 dark:text-green-400">
              <span className="size-1.5 rounded-full bg-green-500 animate-pulse" />
              Active
            </span>
          )}
          {isUpcoming && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              Upcoming
            </span>
          )}
        </div>
      </div>

      {property && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl bg-muted/50 p-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Home className="size-4 text-primary/70" />
            <span className="font-medium text-foreground">{property.name}</span>
          </div>
          {tenant.rent_amount ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Banknote className="size-4 text-primary/70" />
              <span className="font-medium text-foreground">
                {formatCurrency(tenant.rent_amount, (property.currency as "ISK" | "EUR") ?? "ISK")}{" "}
                / mo
              </span>
            </div>
          ) : tenant.security_deposit ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Banknote className="size-4 text-primary/70" />
              <span className="font-medium text-foreground">
                Deposit:{" "}
                {formatCurrency(
                  tenant.security_deposit,
                  (property.currency as "ISK" | "EUR") ?? "ISK",
                )}
              </span>
            </div>
          ) : null}
          {tenant.lease_start && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="size-4 text-primary/70" />
              <span className="font-medium text-foreground">
                {isArchived ? (
                  <span>
                    Archived{" "}
                    <span className="text-muted-foreground font-normal">
                      ({formatDate(tenant.lease_start)} -{" "}
                      {tenant.lease_end ? formatDate(tenant.lease_end) : "Ongoing"})
                    </span>
                  </span>
                ) : isUpcoming ? (
                  <span>
                    Starts{" "}
                    {formatDistanceToNowStrict(parseISO(tenant.lease_start), { addSuffix: true })}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({formatDate(tenant.lease_start)})
                    </span>
                  </span>
                ) : (
                  <span>
                    {formatDistanceToNowStrict(parseISO(tenant.lease_start))}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({formatDate(tenant.lease_start)})
                    </span>
                  </span>
                )}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TenantsPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");

  const { data: allTenants, isLoading } = useQuery({
    queryKey: ["tenants"],
    queryFn: listTenants,
  });

  const { data: dashboard } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const tenants = useMemo(() => {
    if (!allTenants) return [];
    return allTenants.filter((t) => t.status === activeTab);
  }, [allTenants, activeTab]);

  return (
    <>
      <TopBar
        title="Tenants"
        description="Manage your tenants and their details."
        action={
          <TenantFormDialog
            trigger={
              <Button size="sm">
                <Plus className="size-4" /> Add tenant
              </Button>
            }
          />
        }
      />
      <RealEstateTabs />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : !allTenants || allTenants.length === 0 ? (
          <EmptyState
            icon={<Users className="size-5" />}
            title="No tenants yet"
            description="Add your first tenant to manage their documents and contact details."
            action={
              <TenantFormDialog
                trigger={
                  <Button size="sm">
                    <Plus className="size-4" /> Add tenant
                  </Button>
                }
              />
            }
          />
        ) : (
          <div className="space-y-6">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
              <TabsList>
                <TabsTrigger value="active">{t("tenants.active")}</TabsTrigger>
                <TabsTrigger value="archived">{t("tenants.archived")}</TabsTrigger>
              </TabsList>
            </Tabs>

            {tenants.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-12 text-center">
                <Users className="mx-auto size-8 text-muted-foreground/50" />
                <h3 className="mt-4 font-semibold">
                  {activeTab === "active" ? t("tenants.active") : t("tenants.archived")}
                </h3>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tenants.map((tenant) => (
                  <TenantCard key={tenant.id} tenant={tenant} dashboard={dashboard} />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";

import { TopBar } from "@/components/shared/TopBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { TenantFormDialog } from "@/features/tenants/components/TenantFormDialog";
import { listTenants } from "@/features/tenants/services/tenants";

export const Route = createFileRoute("/_authenticated/tenants/")({
  head: () => ({ meta: [{ title: "Tenants — Profito" }] }),
  component: TenantsPage,
});

function TenantsPage() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: ["tenants"],
    queryFn: listTenants,
  });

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
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : !tenants || tenants.length === 0 ? (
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tenants.map((tenant) => (
              <div key={tenant.id} className="rounded-2xl border bg-card p-5 shadow-sm">
                <h3 className="font-semibold text-lg">{tenant.name}</h3>
                {tenant.email && <p className="text-sm text-muted-foreground">{tenant.email}</p>}
                {tenant.phone && <p className="text-sm text-muted-foreground">{tenant.phone}</p>}
                <div className="mt-4 flex justify-end">
                  <TenantFormDialog
                    tenant={tenant}
                    trigger={
                      <Button variant="outline" size="sm">
                        Edit
                      </Button>
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}

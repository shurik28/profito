import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Building2 } from "lucide-react";

import { RealEstateOverview } from "@/features/properties/components/RealEstateOverview";
import { RealEstateTabs } from "@/features/properties/components/RealEstateTabs";
import { TopBar } from "@/components/shared/TopBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { SortableGrid } from "@/components/shared/SortableGrid";
import { PropertyCard } from "@/features/properties/components/PropertyCard";
import { PropertyFormDialog } from "@/features/properties/components/PropertyFormDialog";
import { getDashboard } from "@/features/dashboard/services/dashboard";

export const Route = createFileRoute("/_authenticated/properties/")({
  head: () => ({ meta: [{ title: "Properties — Profito" }] }),
  component: PropertiesPage,
});

function PropertiesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  return (
    <>
      <TopBar
        title="Real estate"
        description="Every asset in your portfolio."
        action={
          <PropertyFormDialog
            trigger={
              <Button size="sm">
                <Plus className="size-4" /> Add property
              </Button>
            }
          />
        }
      />
      <RealEstateTabs />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-72 w-full rounded-2xl" />
            ))}
          </div>
        ) : (data?.byProperty.length ?? 0) === 0 ? (
          <EmptyState
            icon={<Building2 className="size-5" />}
            title="No properties yet"
            description="Add your first property to start tracking income, expenses and returns."
            action={
              <PropertyFormDialog
                trigger={
                  <Button size="sm">
                    <Plus className="size-4" /> Add property
                  </Button>
                }
              />
            }
          />
        ) : (
          <div className="space-y-6">
            {data!.byProperty.length > 1 && (
              <SortableGrid
                storageKey="profito.order.properties"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                handleClassName="left-3 right-auto bg-background/80 backdrop-blur"
                items={data!.byProperty.map((stat) => ({ id: stat.property.id, stat }))}
                renderItem={({ stat }) => <PropertyCard stat={stat} />}
              />
            )}
            <RealEstateOverview data={data!} />
          </div>
        )}
      </main>
    </>
  );
}

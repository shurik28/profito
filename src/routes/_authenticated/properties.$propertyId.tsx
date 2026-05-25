import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

import { TopBar } from "@/components/app/TopBar";
import { SectionCard } from "@/components/app/SectionCard";
import { KpiCard } from "@/components/app/KpiCard";
import { Money } from "@/components/app/Money";
import { EmptyState } from "@/components/app/EmptyState";
import { PropertyFormDialog } from "@/components/app/PropertyFormDialog";
import { ExpenseFormDialog } from "@/components/app/ExpenseFormDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteProperty, getProperty } from "@/services/properties";
import { listExpenses } from "@/services/expenses";
import { listIncome, createIncome } from "@/services/income";
import { roi as roiFn, capRate as capRateFn } from "@/analytics/finance";
import { usePropertyPhoto } from "@/hooks/use-property-photo";
import { formatPercent } from "@/lib/format";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/properties/$propertyId")({
  head: () => ({ meta: [{ title: "Property — Rentiva" }] }),
  component: PropertyDetailPage,
});

function PropertyDetailPage() {
  const { propertyId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [rentAmount, setRentAmount] = useState("");

  const propertyQ = useQuery({
    queryKey: ["property", propertyId],
    queryFn: () => getProperty(propertyId),
  });
  const expensesQ = useQuery({
    queryKey: ["expenses", { propertyId }],
    queryFn: () => listExpenses({ propertyId }),
  });
  const incomeQ = useQuery({
    queryKey: ["income", { propertyId }],
    queryFn: () => listIncome(propertyId),
  });

  const recordIncome = useMutation({
    mutationFn: async () => {
      const n = Number(rentAmount);
      if (!Number.isFinite(n) || n <= 0) throw new Error("Enter a valid amount");
      return createIncome({
        property_id: propertyId,
        amount: n,
        source: "rent",
        received_on: new Date().toISOString().slice(0, 10),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["income"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Income recorded");
      setRentAmount("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => deleteProperty(propertyId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      toast.success("Property removed");
      navigate({ to: "/properties" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const property = propertyQ.data;
  const { data: photoUrl } = usePropertyPhoto(property?.photo_url);
  const monthlyIncome = avgMonthly(incomeQ.data?.map((i) => ({ amount: Number(i.amount), date: i.received_on })) ?? []);
  const monthlyExpenses = avgMonthly(expensesQ.data?.map((e) => ({ amount: Number(e.amount), date: e.spent_on })) ?? []);
  const cashFlow = monthlyIncome - monthlyExpenses;
  const invested = Number(property?.purchase_price ?? 0) + Number(property?.renovation_cost ?? 0);
  const roi = roiFn({ annualNetCashFlow: cashFlow * 12, totalInvested: invested });
  const cap = capRateFn({
    annualNetOperatingIncome: (monthlyIncome - monthlyExpenses) * 12,
    currentValue: Number(property?.current_value ?? property?.purchase_price ?? 0),
  });

  return (
    <>
      <TopBar
        title={property?.name ?? "Property"}
        description={property?.address ?? undefined}
        action={
          property && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" /> Edit
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-9 text-destructive">
                    <Trash2 className="size-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this property?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This cannot be undone. Associated income and expenses remain in
                      your records.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => remove.mutate()}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )
        }
      />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/properties">
            <ArrowLeft className="size-4" /> All properties
          </Link>
        </Button>

        {propertyQ.isLoading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : !property ? (
          <EmptyState
            icon={<Building2 className="size-5" />}
            title="Property not found"
            description="It may have been deleted."
          />
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div className="overflow-hidden rounded-2xl border bg-card">
                {property.photo_url ? (
                  <img
                    src={property.photo_url}
                    alt={property.name}
                    className="aspect-[16/9] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/9] w-full items-center justify-center bg-muted text-muted-foreground">
                    <Building2 className="size-10" />
                  </div>
                )}
                <div className="space-y-2 p-5">
                  <h3 className="text-sm font-semibold">About</h3>
                  <p className="text-sm text-muted-foreground">
                    {property.notes || "No notes yet."}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <KpiCard
                  label="Current value"
                  value={<Money value={Number(property.current_value ?? property.purchase_price ?? 0)} />}
                  className="col-span-2"
                />
                <KpiCard label="Monthly income" value={<Money value={monthlyIncome} />} />
                <KpiCard label="Monthly expenses" value={<Money value={monthlyExpenses} />} />
                <KpiCard label="Cash flow" value={<Money value={cashFlow} signed />} />
                <KpiCard label="ROI" value={formatPercent(roi, 1)} hint={`Cap rate ${formatPercent(cap, 1)}`} />
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard
                title="Record rent"
                description="Quickly log an incoming payment for this property."
              >
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    recordIncome.mutate();
                  }}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="Amount"
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                  />
                  <Button type="submit" disabled={recordIncome.isPending}>
                    <Plus className="size-4" /> Add
                  </Button>
                </form>
              </SectionCard>

              <SectionCard
                title="Add expense"
                description="Track a one-off or recurring charge."
                action={
                  <ExpenseFormDialog
                    trigger={
                      <Button size="sm" variant="outline">
                        <Plus className="size-4" /> New
                      </Button>
                    }
                  />
                }
              >
                <p className="text-xs text-muted-foreground">
                  Total recorded: <Money value={(expensesQ.data ?? []).reduce((s, e) => s + Number(e.amount), 0)} />
                  {" · "}
                  {expensesQ.data?.length ?? 0} entries
                </p>
              </SectionCard>
            </div>

            <SectionCard title="Recent activity">
              {(incomeQ.data?.length ?? 0) + (expensesQ.data?.length ?? 0) === 0 ? (
                <EmptyState title="Nothing logged yet" description="Record income or expenses to see them here." />
              ) : (
                <ul className="divide-y">
                  {[
                    ...(incomeQ.data ?? []).map((i) => ({
                      id: `i-${i.id}`,
                      label: `Income · ${i.source}`,
                      date: i.received_on,
                      amount: Number(i.amount),
                      kind: "in" as const,
                    })),
                    ...(expensesQ.data ?? []).map((e) => ({
                      id: `e-${e.id}`,
                      label: `Expense · ${e.category}`,
                      date: e.spent_on,
                      amount: Number(e.amount),
                      kind: "out" as const,
                    })),
                  ]
                    .sort((a, b) => (a.date < b.date ? 1 : -1))
                    .slice(0, 12)
                    .map((row) => (
                      <li key={row.id} className="flex items-center justify-between py-3 text-sm">
                        <div>
                          <div className="font-medium capitalize">{row.label}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(row.date).toLocaleDateString()}
                          </div>
                        </div>
                        <Money value={row.kind === "in" ? row.amount : -row.amount} signed />
                      </li>
                    ))}
                </ul>
              )}
            </SectionCard>

            <PropertyFormDialog
              property={property}
              open={editOpen}
              onOpenChange={setEditOpen}
            />
          </>
        )}
      </main>
    </>
  );
}

function avgMonthly(entries: { amount: number; date: string }[]) {
  if (!entries.length) return 0;
  const now = new Date();
  const ninety = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
  const sum = entries
    .filter((e) => new Date(e.date) >= ninety)
    .reduce((s, e) => s + e.amount, 0);
  return sum / 3;
}

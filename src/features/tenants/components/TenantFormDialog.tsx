import { useState, useEffect, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { addMonths, addYears, format } from "date-fns";
import { toast } from "sonner";
import { Plus, Users, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { createTenant, updateTenant, deleteTenant, type Tenant } from "@/features/tenants/services/tenants";
import { updateProperty } from "@/features/properties/services/properties";
import { uploadDocument } from "@/features/documents/services/documents";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { useTranslation } from "@/shared/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export function TenantFormDialog({
  tenant,
  trigger,
  open,
  onOpenChange,
  onSuccess,
}: {
  tenant?: Tenant;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  onSuccess?: (tenant: Tenant) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const qc = useQueryClient();
  const { t } = useTranslation();

  const [name, setName] = useState(tenant?.name ?? "");
  const [email, setEmail] = useState(tenant?.email ?? "");
  const [phone, setPhone] = useState(tenant?.phone ?? "");
  const [notes, setNotes] = useState(tenant?.notes ?? "");
  const [documents, setDocuments] = useState<{ path: string; name: string }[]>(() => 
    Array.isArray(tenant?.documents) ? tenant.documents : []
  );
  const [propertyId, setPropertyId] = useState<string>(tenant?.property_id ?? "");
  const [rentAmount, setRentAmount] = useState<string>("");
  const [leaseStart, setLeaseStart] = useState<string>(tenant?.lease_start ?? "");
  const [leaseEnd, setLeaseEnd] = useState<string>(tenant?.lease_end ?? "");
  const [archiveDate, setArchiveDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: dashboard } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const properties = useMemo(() => dashboard?.byProperty ?? [], [dashboard?.byProperty]);

  useEffect(() => {
    if (isOpen) {
      setName(tenant?.name ?? "");
      setEmail(tenant?.email ?? "");
      setPhone(tenant?.phone ?? "");
      setNotes(tenant?.notes ?? "");
      setPropertyId(tenant?.property_id ?? "");
      setLeaseStart(tenant?.lease_start ?? "");
      setLeaseEnd(tenant?.lease_end ?? "");
      setArchiveDate(format(new Date(), "yyyy-MM-dd"));
      setShowDeleteConfirm(false);
      setDocuments((prev) => {
        const next = Array.isArray(tenant?.documents) ? tenant.documents : [];
        if (prev.length === 0 && next.length === 0) return prev;
        return next;
      });
      
      if (tenant?.property_id) {
        const stat = properties.find((x) => x.property.id === tenant.property_id);
        if (stat) {
          setRentAmount(stat.property.estimated_monthly_rent?.toString() ?? "");
          if (!tenant?.lease_start && stat.property.rental_start_date) {
            setLeaseStart(stat.property.rental_start_date);
          }
        }
      } else {
        setRentAmount("");
      }
    }
  }, [isOpen, tenant, properties]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        name,
        email: email || undefined,
        phone: phone || undefined,
        notes: notes || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);

      const payload = {
        ...parsed.data,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        notes: parsed.data.notes || null,
        property_id: propertyId || null,
        lease_start: leaseStart || null,
        lease_end: leaseEnd || null,
        status: tenant?.status ?? "active",
        documents,
      };

      let savedTenant: Tenant;
      if (tenant) {
        savedTenant = await updateTenant(tenant.id, payload);
      } else {
        savedTenant = await createTenant(payload);
      }

      if (propertyId) {
        const parsedRent = parseFloat(rentAmount);
        const propertyPatch: any = {};
        
        if (!isNaN(parsedRent) && parsedRent >= 0) {
          propertyPatch.estimated_monthly_rent = parsedRent;
        }
        
        // Sync lease start date to property
        propertyPatch.rental_start_date = leaseStart || null;

        if (Object.keys(propertyPatch).length > 0) {
          await updateProperty(propertyId, propertyPatch);
        }
      }

      return savedTenant;
    },
    onSuccess: (savedTenant) => {
      qc.invalidateQueries({ queryKey: ["tenants"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(tenant ? "Tenant updated" : "Tenant added");
      setOpen(false);
      onSuccess?.(savedTenant);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const archiveMutation = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      return await updateTenant(tenant.id, { status: "archived", lease_end: archiveDate || null });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenants"] });
      toast.success(t("tenants.archiveAction" as any));
      setShowDeleteConfirm(false);
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      return await deleteTenant(tenant.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenants"] });
      toast.success("Tenant deleted");
      setShowDeleteConfirm(false);
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tenant ? "Edit Tenant" : "Add Tenant"}</DialogTitle>
          <DialogDescription>Enter the details of the tenant.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="john@example.com"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 890"
              />
            </div>
          </div>
          
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Property</Label>
              <Select
                value={propertyId || "none"}
                onValueChange={(val) => {
                  const newId = val === "none" ? "" : val;
                  setPropertyId(newId);
                  const stat = properties.find((x) => x.property.id === newId);
                  if (stat) {
                    setRentAmount(stat.property.estimated_monthly_rent?.toString() ?? "");
                    if (!leaseStart && stat.property.rental_start_date) {
                      setLeaseStart(stat.property.rental_start_date);
                    }
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Assign to property..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {properties.map((p) => (
                    <SelectItem key={p.property.id} value={p.property.id}>
                      {p.property.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {propertyId && (
              <div className="grid gap-2">
                <Label htmlFor="rentAmount">Rent Amount</Label>
                <Input
                  id="rentAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={rentAmount}
                  onChange={(e) => setRentAmount(e.target.value)}
                  placeholder="e.g. 1500"
                />
              </div>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="leaseStart">{t("tenants.leaseStart" as any)}</Label>
              <Input
                id="leaseStart"
                type="date"
                value={leaseStart}
                onChange={(e) => setLeaseStart(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="leaseEnd">{t("tenants.leaseEnd" as any)}</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-1.5 text-[10px]"
                    onClick={() => {
                      const base = leaseStart ? new Date(leaseStart) : new Date();
                      setLeaseEnd(format(addMonths(base, 6), "yyyy-MM-dd"));
                    }}
                  >
                    {t("tenants.term6m" as any)}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-1.5 text-[10px]"
                    onClick={() => {
                      const base = leaseStart ? new Date(leaseStart) : new Date();
                      setLeaseEnd(format(addYears(base, 1), "yyyy-MM-dd"));
                    }}
                  >
                    {t("tenants.term1y" as any)}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-1.5 text-[10px]"
                    onClick={() => {
                      const base = leaseStart ? new Date(leaseStart) : new Date();
                      setLeaseEnd(format(addYears(base, 2), "yyyy-MM-dd"));
                    }}
                  >
                    {t("tenants.term2y" as any)}
                  </Button>
                </div>
              </div>
              <Input
                id="leaseEnd"
                type="date"
                value={leaseEnd}
                onChange={(e) => setLeaseEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional information..."
              rows={3}
            />
          </div>

          <div className="grid gap-2">
            <Label>Documents</Label>
            <div className="flex flex-col gap-2">
              {documents.map((doc, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                >
                  <span className="truncate">{doc.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setDocuments((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  type="file"
                  disabled={isUploadingDoc}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setIsUploadingDoc(true);
                      const res = await uploadDocument(file, "tenants");
                      setDocuments((prev) => [...prev, res]);
                    } catch (err: any) {
                      toast.error(err.message);
                    } finally {
                      setIsUploadingDoc(false);
                      e.target.value = "";
                    }
                  }}
                />
                {isUploadingDoc && (
                  <span className="text-sm text-muted-foreground">Uploading...</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <div>
            {tenant && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : "Save Tenant"}
            </Button>
          </div>
        </div>
      </DialogContent>

      {/* Delete/Archive Confirmation */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("tenants.archiveConfirm" as any)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("tenants.archiveDesc" as any)}
            </AlertDialogDescription>
            <div className="mt-4 grid gap-2 text-left">
              <Label htmlFor="archiveDate">{t("tenants.archiveDateLabel" as any)}</Label>
              <Input
                id="archiveDate"
                type="date"
                value={archiveDate}
                onChange={(e) => setArchiveDate(e.target.value)}
              />
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-between">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending || archiveMutation.isPending}
              >
                {t("tenants.deleteAction" as any)}
              </Button>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  archiveMutation.mutate();
                }}
                disabled={deleteMutation.isPending || archiveMutation.isPending}
              >
                {t("tenants.archiveAction" as any)}
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}

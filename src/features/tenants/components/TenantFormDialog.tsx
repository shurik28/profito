import { useState, useEffect, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { addMonths, addYears, format } from "date-fns";
import { toast } from "sonner";
import { Plus, Users, Trash2, Paperclip, Upload } from "lucide-react";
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
import { uploadDocument } from "@/features/documents/services/documents";
import { getDashboard } from "@/features/dashboard/services/dashboard";
import { useTranslation } from "@/shared/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  const [rentAmount, setRentAmount] = useState<string>(tenant?.rent_amount?.toString() ?? "");
  const [leaseStart, setLeaseStart] = useState<string>(tenant?.lease_start ?? "");
  const [leaseEnd, setLeaseEnd] = useState<string>(tenant?.lease_end ?? "");
  const [archiveDate, setArchiveDate] = useState(format(new Date(), "yyyy-MM-dd"));
  
  const [securityDeposit, setSecurityDeposit] = useState<string>(tenant?.security_deposit?.toString() ?? "");
  const [paymentDate, setPaymentDate] = useState<string>(tenant?.payment_date?.toString() ?? "");
  const [paymentMethod, setPaymentMethod] = useState<string>(tenant?.payment_method ?? "");
  const [otherPayments, setOtherPayments] = useState<string>(tenant?.other_payments ?? "");
  const [activeTab, setActiveTab] = useState<"general" | "additional">("general");
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [status, setStatus] = useState<string>(tenant?.status ?? "active");
  const [showActivePrompt, setShowActivePrompt] = useState<{ existingTenantId: string, name: string } | null>(null);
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
      setStatus(tenant?.status ?? "active");
      
      setSecurityDeposit(tenant?.security_deposit?.toString() ?? "");
      setPaymentDate(tenant?.payment_date?.toString() ?? "");
      setPaymentMethod(tenant?.payment_method ?? "");
      setOtherPayments(tenant?.other_payments ?? "");
      setActiveTab("general");
      setShowDeleteConfirm(false);
      setDocuments((prev) => {
        const next = Array.isArray(tenant?.documents) ? tenant.documents : [];
        if (prev.length === 0 && next.length === 0) return prev;
        return next;
      });
      
      setRentAmount(tenant?.rent_amount?.toString() ?? "");
      
      if (!tenant && propertyId) {
        const stat = properties.find((x) => x.property.id === propertyId);
        if (stat) {
          setRentAmount(stat.property.estimated_monthly_rent?.toString() ?? "");
        }
      } else if (!tenant) {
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

      if (!propertyId) throw new Error("Property is required.");
      if (status === "active") {
        if (!leaseStart) throw new Error("Lease Start is required for active tenants.");
        if (!rentAmount) throw new Error("Rent Amount is required for active tenants.");
      }
      if (status === "archived") {
        if (!leaseEnd) throw new Error("End Date is required for archived tenants.");
        if (leaseStart && new Date(leaseEnd) < new Date(leaseStart)) {
          throw new Error("End Date cannot be before Lease Start.");
        }
      }

      // Check date overlaps
      const { listTenants } = await import("@/features/tenants/services/tenants");
      const allTenants = await listTenants();
      const propertyTenants = allTenants.filter(t => t.property_id === propertyId && t.id !== tenant?.id);
      
      if (status === "active") {
        const existingActive = propertyTenants.find(t => t.status === "active");
        if (existingActive) {
          throw new Error("ACTIVE_CONFLICT:" + existingActive.id + ":" + existingActive.name);
        }
      }

      // Overlap logic:
      if (leaseStart) {
        const aStart = new Date(leaseStart).getTime();
        const aEnd = leaseEnd ? new Date(leaseEnd).getTime() : Infinity;

        for (const pt of propertyTenants) {
          if (!pt.lease_start) continue;
          const bStart = new Date(pt.lease_start).getTime();
          const bEnd = pt.lease_end ? new Date(pt.lease_end).getTime() : Infinity;

          if (aStart < bEnd && aEnd > bStart) {
            throw new Error(`Lease period overlaps with existing tenant ${pt.name} (${pt.lease_start} - ${pt.lease_end || 'ongoing'}).`);
          }
        }
      }

      const payload = {
        ...parsed.data,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        notes: parsed.data.notes || null,
        property_id: propertyId,
        lease_start: leaseStart || null,
        lease_end: leaseEnd || null,
        rent_amount: rentAmount ? Number(rentAmount) : null,
        security_deposit: securityDeposit ? Number(securityDeposit) : null,
        payment_date: paymentDate ? Number(paymentDate) : null,
        payment_method: paymentMethod || null,
        other_payments: otherPayments || null,
        status: status,
        documents,
      };

      let savedTenant: Tenant;
      if (tenant) {
        savedTenant = await updateTenant(tenant.id, payload as any);
      } else {
        savedTenant = await createTenant(payload as any);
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
    onError: (e: Error) => {
      if (e.message.startsWith("ACTIVE_CONFLICT:")) {
        const [, existingId, name] = e.message.split(":");
        setShowActivePrompt({ existingTenantId: existingId, name });
      } else {
        toast.error(e.message);
      }
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      if (!archiveDate) throw new Error("End Date is required for archived tenants.");
      if (tenant.lease_start && new Date(archiveDate) < new Date(tenant.lease_start)) {
        throw new Error("End Date cannot be before Lease Start.");
      }
      return await updateTenant(tenant.id, { status: "archived", lease_end: archiveDate });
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

        
        <Tabs value={activeTab} onValueChange={setActiveTab as any} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="general">General Info</TabsTrigger>
            <TabsTrigger value="additional">Additional Info</TabsTrigger>
          </TabsList>
          
          <TabsContent value="general" className="grid gap-4 py-2">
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
                    setPropertyId(newId);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Assign to property..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {properties.map((stat) => (
                      <SelectItem key={stat.property.id} value={stat.property.id}>
                        {stat.property.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
                <p className="text-xs text-muted-foreground">Pre-filled from property estimate. Please confirm final contract rent.</p>
              </div>
            )}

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
                <Label htmlFor="leaseEnd">{t("tenants.leaseEnd" as any)}</Label>
                <Input
                  id="leaseEnd"
                  type="date"
                  value={leaseEnd}
                  onChange={(e) => setLeaseEnd(e.target.value)}
                />
              </div>
            </div>
            
            <div className="grid gap-2">
              <Label>Tenancy Duration</Label>
              <Select onValueChange={(val) => {
                const base = leaseStart ? new Date(leaseStart) : new Date();
                if (val === "6m") setLeaseEnd(format(addMonths(base, 6), "yyyy-MM-dd"));
                if (val === "1y") setLeaseEnd(format(addYears(base, 1), "yyyy-MM-dd"));
                if (val === "2y") setLeaseEnd(format(addYears(base, 2), "yyyy-MM-dd"));
                if (val === "3y") setLeaseEnd(format(addYears(base, 3), "yyyy-MM-dd"));
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Quick select duration..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6m">6 months</SelectItem>
                  <SelectItem value="1y">1 year</SelectItem>
                  <SelectItem value="2y">2 years</SelectItem>
                  <SelectItem value="3y">3 years</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          <TabsContent value="additional" className="grid gap-4 py-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="securityDeposit">Security Deposit</Label>
                <Input
                  id="securityDeposit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  placeholder="e.g. 1500"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="paymentDate">Payment Date (Day of Month)</Label>
                <Input
                  id="paymentDate"
                  type="number"
                  min="1"
                  max="31"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  placeholder="e.g. 1"
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="paymentMethod">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select method..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="otherPayments">Other Payments</Label>
                <Input
                  id="otherPayments"
                  value={otherPayments}
                  onChange={(e) => setOtherPayments(e.target.value)}
                  placeholder="e.g. Utilities, Parking"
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
                rows={2}
              />
            </div>

            <div className="grid gap-2">
              <Label>Documents</Label>
              <div className="flex flex-col gap-2">
                {documents.map((doc, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-sm bg-muted/30"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <Paperclip className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.preventDefault();
                        setDocuments((prev) => prev.filter((_, idx) => idx !== i));
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                ))}
                
                <div className="relative">
                  <Input
                    type="file"
                    disabled={isUploadingDoc}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full h-full"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploadingDoc(true);
                      try {
                        const doc = await uploadDocument(file);
                        setDocuments((prev) => [...prev, doc]);
                        toast.success("Document uploaded");
                      } catch (err: any) {
                        toast.error(err.message || "Failed to upload");
                      } finally {
                        setIsUploadingDoc(false);
                      }
                    }}
                  />
                  <div className="flex items-center justify-center gap-2 border-2 border-dashed rounded-md p-4 text-muted-foreground hover:bg-muted/50 transition-colors">
                    {isUploadingDoc ? (
                      <span className="animate-pulse">Uploading...</span>
                    ) : (
                      <>
                        <Upload className="size-4" />
                        <span className="text-sm">Click or drag file to upload</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center justify-between border-t pt-4 mt-2">
          <div className="flex items-center gap-2">
            {tenant && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10"
                onClick={(e) => {
                  e.preventDefault();
                  setShowDeleteConfirm(true);
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={(e) => {
              e.preventDefault();
              setOpen(false);
            }}>
              Cancel
            </Button>
            <Button onClick={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving..." : "Save Tenant"}
            </Button>
          </div>
        </div>
      
      </DialogContent>

      
      {/* Active Conflict Prompt */}
      <AlertDialog open={!!showActivePrompt} onOpenChange={(v) => { if (!v) setShowActivePrompt(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Active Tenant Conflict</AlertDialogTitle>
            <AlertDialogDescription>
              This property already has an active tenant ({showActivePrompt?.name}). A property can only have one active tenant at a time.
              <br /><br />
              Please archive or replace the current active tenant first, or change this tenant's status to upcoming/archived.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, Home, Sparkles, Trash2, Wallet } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/shared/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EUROPEAN_COUNTRIES } from "@/features/settings/services/countries";
import { useCurrency } from "@/hooks/use-profile";
import { useTranslation, t, type TranslationKey } from "@/shared/i18n";

import {
  createProperty,
  deleteProperty,
  updateProperty,
  USAGE_STATUS_LABELS,
  type Property,
  type PropertyType,
  type RenovationLevel,
  type UsageStatus,
} from "@/features/properties/services/properties";
import {
  calcMonthlyPayment,
  deleteMortgageForProperty,
  getMortgageByProperty,
  upsertMortgageForProperty,
} from "@/features/properties/services/mortgages";
import { uploadDocument } from "@/features/documents/services/documents";
import { listTenants, updateTenant } from "@/features/tenants/services/tenants";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  address: z.string().trim().max(240).optional(),
  property_type: z
    .enum([
      "apartment",
      "house",
      "studio",
      "commercial",
      "garage",
      "office",
      "warehouse",
      "land",
      "other",
    ])
    .optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(120).optional(),
  area_sqm: z.coerce.number().min(0).optional(),
  rooms: z.coerce.number().int().min(0).optional(),
  bedrooms: z.coerce.number().int().min(0).optional(),
  build_year: z.coerce.number().int().min(1000).max(2100).optional(),
  epc_rating: z.string().trim().toUpperCase().max(10).optional(),
  furnished: z.boolean().optional(),
  renovation_level: z.enum(["needs_renovation", "basic", "modern", "premium"]).optional(),
  usage_status: z.enum(["rented", "vacant", "personal", "renovating", "not_ready"]).optional(),
  purchase_date: z.string().optional(),
  purchase_price: z.coerce.number().min(0),
  currency: z.string().length(3).optional(),
  renovation_cost: z.coerce.number().min(0).optional(),
  estimated_monthly_rent: z.coerce.number().min(0).optional(),
  rental_start_date: z.string().optional(),
  notes: z.string().trim().max(2000).optional(),
});

const PROPERTY_TYPES: PropertyType[] = [
  "apartment",
  "house",
  "studio",
  "commercial",
  "garage",
  "office",
  "warehouse",
  "land",
  "other",
];

const RENOVATION_LEVELS: RenovationLevel[] = ["needs_renovation", "basic", "modern", "premium"];

const EDIT_STEPS = [
  {
    id: "story",
    title: "Property story",
    helper: "Name it, place it, make it feel like yours.",
    icon: Home,
  },
  {
    id: "numbers",
    title: "Investment picture",
    helper: "The simple numbers Profito needs for useful guidance.",
    icon: Wallet,
  },
  {
    id: "details",
    title: "Helpful details",
    helper: "Optional context that improves your property intelligence.",
    icon: Sparkles,
  },
] as const;

export function PropertyFormDialog({
  property,
  trigger,
  open,
  onOpenChange,
}: {
  property?: Property;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const profileCurrency = useCurrency();
  const [propertyCurrency, setPropertyCurrency] = useState(
    property?.currency ?? profileCurrency ?? "ISK",
  );
  const symbol = { USD: "$", EUR: "€", ISK: "kr", GBP: "£" }[propertyCurrency] ?? propertyCurrency;
  const [step, setStep] = useState(0);
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);
  const [showTenantPrompt, setShowTenantPrompt] = useState<Property | null>(null);

  const { t } = useTranslation();
  const [name, setName] = useState(property?.name ?? "");
  const [address, setAddress] = useState(property?.address ?? "");
  const [propertyType, setPropertyType] = useState<PropertyType | undefined>(
    (property?.property_type as PropertyType | undefined) ?? undefined,
  );
  const [country, setCountry] = useState(property?.country ?? "");
  const [city, setCity] = useState(property?.city ?? "");

  const [isCustomCountry, setIsCustomCountry] = useState(() => {
    if (!property?.country) return false;
    return !EUROPEAN_COUNTRIES.some(
      (c) => c.name.toLowerCase() === property.country!.toLowerCase(),
    );
  });

  const [isCustomCity, setIsCustomCity] = useState(() => {
    if (!property?.city) return false;
    if (!property?.country) return true;
    const match = EUROPEAN_COUNTRIES.find(
      (c) => c.name.toLowerCase() === property.country!.toLowerCase(),
    );
    if (!match) return true;
    return !match.cities.some((cit) => cit.toLowerCase() === property.city!.toLowerCase());
  });

  const selectedCountryObj = useMemo(() => {
    return EUROPEAN_COUNTRIES.find((c) => c.name.toLowerCase() === country.toLowerCase());
  }, [country]);
  const [areaSqm, setAreaSqm] = useState(property?.area_sqm?.toString() ?? "");
  const [rooms, setRooms] = useState(property?.rooms?.toString() ?? "");
  const [bedrooms, setBedrooms] = useState(property?.bedrooms?.toString() ?? "");
  const [documents, setDocuments] = useState<{ path: string; name: string }[]>(
    Array.isArray(property?.documents) ? property.documents : [],
  );
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [buildYear, setBuildYear] = useState(property?.build_year?.toString() ?? "");
  const [epcRating, setEpcRating] = useState(property?.epc_rating ?? "");
  const [furnished, setFurnished] = useState<boolean>(property?.furnished ?? false);
  const [renovationLevel, setRenovationLevel] = useState<RenovationLevel | undefined>(
    (property?.renovation_level as RenovationLevel | undefined) ?? undefined,
  );
  const [purchaseDate, setPurchaseDate] = useState(property?.purchase_date ?? "");
  const [purchasePrice, setPurchasePrice] = useState(property?.purchase_price?.toString() ?? "");
  const [renovationCost, setRenovationCost] = useState(
    property?.renovation_cost?.toString() ?? "0",
  );
  const [estimatedRent, setEstimatedRent] = useState(
    property?.estimated_monthly_rent?.toString() ?? "",
  );
  const [rentalStartDate, setRentalStartDate] = useState(property?.rental_start_date ?? "");
  const [notes, setNotes] = useState(property?.notes ?? "");
  const [usageStatus, setUsageStatus] = useState<UsageStatus | undefined>(
    (property?.usage_status as UsageStatus | undefined) ?? undefined,
  );

  // Mortgage (optional progressive section)
  const [hasMortgage, setHasMortgage] = useState(false);
  const [mPrincipal, setMPrincipal] = useState("");
  const [mRate, setMRate] = useState("");
  const [mTerm, setMTerm] = useState("");
  const [mStart, setMStart] = useState("");

  const existingMortgageQ = useQuery({
    queryKey: ["mortgage", property?.id],
    queryFn: () => getMortgageByProperty(property!.id),
    enabled: !!property?.id && isOpen,
  });

  useEffect(() => {
    if (!isOpen) return;

    setName(property?.name ?? "");
    setAddress(property?.address ?? "");
    setPropertyType((property?.property_type as PropertyType | undefined) ?? undefined);
    const initialCountry = property?.country ?? "";
    setCountry(initialCountry);
    setCity(property?.city ?? "");

    const customCountry = initialCountry
      ? !EUROPEAN_COUNTRIES.some((c) => c.name.toLowerCase() === initialCountry.toLowerCase())
      : false;
    setIsCustomCountry(customCountry);

    const customCity = property?.city
      ? !initialCountry
        ? true
        : (() => {
            const match = EUROPEAN_COUNTRIES.find(
              (c) => c.name.toLowerCase() === initialCountry.toLowerCase(),
            );
            if (!match) return true;
            return !match.cities.some((cit) => cit.toLowerCase() === property.city!.toLowerCase());
          })()
      : false;
    setIsCustomCity(customCity);
    setAreaSqm(property?.area_sqm?.toString() ?? "");
    setRooms(property?.rooms?.toString() ?? "");
    setBedrooms(property?.bedrooms?.toString() ?? "");
    setDocuments(Array.isArray(property?.documents) ? property.documents : []);
    setBuildYear(property?.build_year?.toString() ?? "");
    setEpcRating(property?.epc_rating ?? "");
    setFurnished(property?.furnished ?? false);
    setRenovationLevel((property?.renovation_level as RenovationLevel | undefined) ?? undefined);
    setPurchaseDate(property?.purchase_date ?? "");
    setPurchasePrice(property?.purchase_price?.toString() ?? "");
    setPropertyCurrency(property?.currency ?? profileCurrency ?? "ISK");
    setRenovationCost(property?.renovation_cost?.toString() ?? "0");
    setEstimatedRent(property?.estimated_monthly_rent?.toString() ?? "");
    setRentalStartDate(property?.rental_start_date ?? "");
    setNotes(property?.notes ?? "");
    setUsageStatus((property?.usage_status as UsageStatus | undefined) ?? undefined);
    setShowAdvancedDetails(false);
    setHasMortgage(false);
    setMPrincipal("");
    setMRate("");
    setMTerm("");
    setMStart("");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally reset only when dialog opens or property id changes
  }, [isOpen, property?.id]);

  // Hydrate mortgage fields when existing mortgage loads
  useEffect(() => {
    const m = existingMortgageQ.data;
    if (!m) return;
    setHasMortgage(true);
    setMPrincipal(String(m.principal ?? ""));
    setMRate(String(m.interest_rate ?? ""));
    setMTerm(String(m.term_months ?? ""));
    setMStart(m.start_date ?? "");
  }, [existingMortgageQ.data]);

  const activeStep = EDIT_STEPS[step];
  const StepIcon = activeStep.icon;
  const progress = useMemo(() => ((step + 1) / EDIT_STEPS.length) * 100, [step]);
  const canMoveForward =
    step === 0 ? name.trim().length > 0 : step === 1 ? purchasePrice.trim().length > 0 : true;
  const handleOpenChange = (nextOpen: boolean) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) setStep(0);
  };
  const handleSaveClick = () => {
    mutation.mutate();
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        name,
        address: address.trim() || undefined,
        property_type: propertyType,
        country: country.trim() || undefined,
        city: city.trim() || undefined,
        area_sqm: areaSqm.trim() ? Number(areaSqm) : undefined,
        rooms: rooms.trim() ? Number(rooms) : undefined,
        bedrooms: bedrooms.trim() ? Number(bedrooms) : undefined,
        build_year: buildYear.trim() ? Number(buildYear) : undefined,
        epc_rating: epcRating.trim() ? epcRating.toUpperCase() : undefined,
        furnished,
        renovation_level: renovationLevel,
        usage_status: usageStatus,
        purchase_date: purchaseDate || undefined,
        purchase_price: purchasePrice.trim() ? Number(purchasePrice) : 0,
        currency: propertyCurrency,
        renovation_cost: renovationCost.trim() ? Number(renovationCost) : 0,
        estimated_monthly_rent: estimatedRent.trim() ? Number(estimatedRent) : undefined,
        rental_start_date: rentalStartDate || undefined,
        notes: notes.trim() || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const d = parsed.data;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payload: Record<string, any> = {
        name: d.name,
        address: d.address ?? null,
        property_type: d.property_type ?? null,
        country: d.country ?? null,
        city: d.city ?? null,
        area_sqm: d.area_sqm ?? null,
        rooms: d.rooms ?? null,
        bedrooms: d.bedrooms ?? null,
        documents,
        build_year: d.build_year ?? null,
        epc_rating: d.epc_rating ?? null,
        furnished: d.furnished ?? false,
        renovation_level: d.renovation_level ?? null,
        usage_status: d.usage_status ?? null,
        purchase_date: d.purchase_date ?? null,
        purchase_price: d.purchase_price,
        currency: d.currency ?? "ISK",
        renovation_cost: d.renovation_cost,
        current_value: d.purchase_price,
        estimated_value: d.purchase_price,
        estimated_monthly_rent: d.estimated_monthly_rent ?? null,
        rental_start_date: rentalStartDate || null,
        notes: d.notes ?? null,
      };

      if (!property && d.estimated_monthly_rent && d.estimated_monthly_rent > 0) {
        const initialStart =
          rentalStartDate || d.purchase_date || new Date().toISOString().slice(0, 10);
        payload.rental_periods = [
          {
            id:
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : "rp-" + Math.random().toString(36).substring(2, 9),
            amount: d.estimated_monthly_rent,
            startDate: initialStart,
            endDate: null,
          },
        ];
      }

      const savedProperty = property
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await updateProperty(property.id, payload as any)
        : // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await createProperty(payload as any);

      // Mortgage upsert / delete (optional, progressive disclosure)
      if (hasMortgage) {
        const principal = Number(mPrincipal) || 0;
        const rate = Number(mRate) || 0;
        const term = Number(mTerm) || 0;
        if (principal > 0 && term > 0) {
          const monthly = calcMonthlyPayment(principal, rate, term);
          await upsertMortgageForProperty(savedProperty.id, {
            principal,
            interest_rate: rate,
            term_months: term,
            monthly_payment: monthly,
            start_date: mStart || null,
          });
        }
      } else if (property) {
        await deleteMortgageForProperty(savedProperty.id);
      }

      // Sync property rental_start_date to active tenant
      if (rentalStartDate) {
        const tenants = await listTenants();
        const activeTenant = tenants.find(t => t.property_id === savedProperty.id && t.status === "active");
        if (activeTenant && activeTenant.lease_start !== rentalStartDate) {
          await updateTenant(activeTenant.id, { lease_start: rentalStartDate });
        }
      }

      return savedProperty;
    },
    onSuccess: (savedProperty) => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", savedProperty.id] });
      qc.invalidateQueries({ queryKey: ["mortgage", savedProperty.id] });
      qc.invalidateQueries({ queryKey: ["mortgage", property?.id] });

      if (!property) {
        toast.success(t("toast.propAdded"));
        setShowTenantPrompt(savedProperty);
      } else {
        toast.success(t("toast.propUpdated"));
        setOpen(false);
        setStep(0);
      }
    },

    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteProperty(property!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.propDeleted"));
      setOpen(false);
      setStep(0);
      navigate({ to: "/properties" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (showTenantPrompt) {
    return (
      <AlertDialog
        open={true}
        onOpenChange={(o) => {
          if (!o) {
            setShowTenantPrompt(null);
            setOpen(false);
            setStep(0);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Property added successfully! 🎉</AlertDialogTitle>
            <AlertDialogDescription>
              Would you like to add a tenant to <strong>{showTenantPrompt.name}</strong> now? You
              can easily track lease periods, documents, and contacts.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Maybe later</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowTenantPrompt(null);
                setOpen(false);
                setStep(0);
                navigate({ to: "/tenants" });
              }}
            >
              Add Tenant
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[92vh] overflow-y-auto p-0 sm:max-w-2xl">
        <DialogHeader>
          <div className="space-y-5 border-b p-5 pb-4 sm:p-6 sm:pb-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle>
                  {property ? t("dialog.editProperty") : t("dialog.addProperty")}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Answer a few simple prompts. Profito keeps the investment logic behind the scenes.
                </DialogDescription>
              </div>
              <div className="shrink-0 whitespace-nowrap rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary mx-0 my-[10px]">
                {step + 1} of {EDIT_STEPS.length}
              </div>
            </div>
            <Progress value={progress} className="h-1.5 bg-muted" />
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-muted">
                <StepIcon className="size-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">{activeStep.title}</p>
                <p className="text-xs text-muted-foreground">{activeStep.helper}</p>
              </div>
            </div>
          </div>
        </DialogHeader>
        <div className="space-y-5 p-5 pt-0 sm:p-6 sm:pt-0">
          {step === 0 && (
            <Section title="What should we call this place?">
              <div className="space-y-1.5">
                <Label htmlFor="name">{t("dialog.propName")}</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("dialog.propNamePh")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>What type is it?</Label>
                <PillGroup
                  options={PROPERTY_TYPES.map((pt) => ({
                    value: pt,
                    label: t(`prop.type.${pt}` as TranslationKey),
                  }))}
                  value={propertyType}
                  onChange={setPropertyType}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="country">{t("dialog.country")}</Label>
                  {isCustomCountry ? (
                    <div className="flex gap-2">
                      <Input
                        id="country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="Enter country"
                        className="rounded-xl h-10"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIsCustomCountry(false);
                          setCountry("");
                        }}
                        className="text-xs shrink-0 px-2.5 h-10 rounded-xl"
                      >
                        Choose list
                      </Button>
                    </div>
                  ) : (
                    <Select
                      value={country || "none"}
                      onValueChange={(val) => {
                        if (val === "custom") {
                          setIsCustomCountry(true);
                          setCountry("");
                          setIsCustomCity(true);
                          setCity("");
                        } else {
                          setCountry(val === "none" ? "" : val);
                          setIsCustomCountry(false);
                          setCity("");
                          setIsCustomCity(false);
                        }
                      }}
                    >
                      <SelectTrigger id="country" className="rounded-xl h-10">
                        <SelectValue placeholder={t("dialog.selectCountry")} />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="none">{t("dialog.selectCountry")}</SelectItem>
                        {EUROPEAN_COUNTRIES.map((c) => (
                          <SelectItem key={c.code} value={c.name}>
                            {c.name}
                          </SelectItem>
                        ))}
                        <SelectItem value="custom" className="text-primary font-medium">
                          Other (type manually)...
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="city">{t("dialog.city")}</Label>
                  {isCustomCity || !selectedCountryObj ? (
                    <div className="flex gap-2">
                      <Input
                        id="city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={t("dialog.enterCity")}
                        className="rounded-xl h-10"
                      />
                      {!isCustomCountry && selectedCountryObj && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setIsCustomCity(false);
                            setCity("");
                          }}
                          className="text-xs shrink-0 px-2.5 h-10 rounded-xl"
                        >
                          Choose list
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Select
                      value={city || "none"}
                      onValueChange={(val) => {
                        if (val === "custom") {
                          setIsCustomCity(true);
                          setCity("");
                        } else {
                          setCity(val === "none" ? "" : val);
                          setIsCustomCity(false);
                        }
                      }}
                    >
                      <SelectTrigger id="city" className="rounded-xl h-10">
                        <SelectValue placeholder="Select city..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="none">Select city...</SelectItem>
                        {selectedCountryObj.cities.map((cit) => (
                          <SelectItem key={cit} value={cit}>
                            {cit}
                          </SelectItem>
                        ))}
                        <SelectItem value="custom" className="text-primary font-medium">
                          Other (type manually)...
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">{t("dialog.address")}</Label>
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St"
                />
              </div>
              <div className="space-y-1.5">
                <Label>How is this property currently used?</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(Object.keys(USAGE_STATUS_LABELS) as UsageStatus[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setUsageStatus(value)}
                      className={cn(
                        "rounded-2xl border px-3 py-2.5 text-left text-sm transition",
                        usageStatus === value
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "hover:bg-muted/50",
                      )}
                    >
                      <span className="font-medium">
                        {t(`prop.usage.${value}` as TranslationKey)}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Profito won't guess — pick the one that matches today.
                </p>
                <div className="space-y-1.5">
                  <Label>Documents</Label>
                  <p className="text-xs text-muted-foreground">{t("dialog.documentsHelper")}</p>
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
                            const res = await uploadDocument(file, "properties");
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
                        <span className="text-sm text-muted-foreground">
                          {t("dialog.uploading")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </Section>
          )}

          {step === 1 && (
            <Section title="What is the investment picture?">
              <div className="space-y-1.5">
                <Label htmlFor="pp">What did you pay?</Label>
                <div className="flex gap-2">
                  <Select value={propertyCurrency} onValueChange={setPropertyCurrency}>
                    <SelectTrigger className="w-[100px] shrink-0 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="ISK">ISK</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="GBP">GBP</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {symbol}
                    </span>
                    <Input
                      id="pp"
                      inputMode="decimal"
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      placeholder="0"
                      className="pl-7"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="er">Expected monthly rent</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    {symbol}
                  </span>
                  <Input
                    id="er"
                    inputMode="decimal"
                    value={estimatedRent}
                    onChange={(e) => setEstimatedRent(e.target.value)}
                    placeholder="e.g. 1500"
                    disabled={!!property}
                    className="pl-7"
                  />
                </div>
                {property ? (
                  <p className="text-[11px] text-amber-600 dark:text-amber-500 font-medium mt-1">
                    To change rent, use the "Update Rent" flow in the Rental History tab of the
                    property details view.
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Use your current rent or your best estimate. This helps Profito explain monthly
                    profit.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rsd">Rental Start Date</Label>
                <Input
                  id="rsd"
                  type="date"
                  value={rentalStartDate}
                  onChange={(e) => setRentalStartDate(e.target.value)}
                  className="rounded-xl border-border/60"
                />
                <p className="text-xs text-muted-foreground">
                  When did the property start generating rental income? (Can be before joining
                  Profito)
                </p>
              </div>
              <div className="rounded-2xl border bg-muted/30 p-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 text-primary/80">
                  <Sparkles className="size-3" />
                  Soon: Profito AI will estimate value and rent automatically using local market
                  trends.
                </p>
              </div>

              <div className="rounded-2xl border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="hasMortgage" className="text-sm font-medium">
                      Financed with a mortgage?
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Optional — helps Profito show your true monthly cost.
                    </p>
                  </div>
                  <Switch id="hasMortgage" checked={hasMortgage} onCheckedChange={setHasMortgage} />
                </div>
                {hasMortgage && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="mp">Loan amount</Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                          {symbol}
                        </span>
                        <Input
                          id="mp"
                          inputMode="decimal"
                          value={mPrincipal}
                          onChange={(e) => setMPrincipal(e.target.value)}
                          placeholder="e.g. 200000"
                          className="pl-7"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mr">Interest rate (%)</Label>
                      <Input
                        id="mr"
                        inputMode="decimal"
                        value={mRate}
                        onChange={(e) => setMRate(e.target.value)}
                        placeholder="e.g. 4.5"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mt">Term (months)</Label>
                      <Input
                        id="mt"
                        inputMode="numeric"
                        value={mTerm}
                        onChange={(e) => setMTerm(e.target.value)}
                        placeholder="e.g. 360"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ms">Start date</Label>
                      <Input
                        id="ms"
                        type="date"
                        value={mStart}
                        onChange={(e) => setMStart(e.target.value)}
                      />
                    </div>
                    {Number(mPrincipal) > 0 && Number(mTerm) > 0 && (
                      <p className="sm:col-span-2 text-xs text-muted-foreground">
                        Estimated monthly payment:{" "}
                        <span className="font-medium text-foreground tabular-nums">
                          {symbol}
                          {calcMonthlyPayment(
                            Number(mPrincipal),
                            Number(mRate) || 0,
                            Number(mTerm),
                          ).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Section>
          )}

          {step === 2 && (
            <Section title="Anything that would make the guidance smarter?">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="area">Size</Label>
                  <Input
                    id="area"
                    inputMode="decimal"
                    value={areaSqm}
                    onChange={(e) => setAreaSqm(e.target.value)}
                    placeholder="75 m2"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rooms">Rooms</Label>
                  <Input
                    id="rooms"
                    inputMode="numeric"
                    value={rooms}
                    onChange={(e) => setRooms(e.target.value)}
                    placeholder="3"
                  />
                </div>
                {["apartment", "house", "studio"].includes(propertyType || "") && (
                  <div className="space-y-1.5">
                    <Label htmlFor="bedrooms">Bedrooms</Label>
                    <Input
                      id="bedrooms"
                      inputMode="numeric"
                      value={bedrooms}
                      onChange={(e) => setBedrooms(e.target.value)}
                      placeholder="e.g. 2"
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="buildYear">Build Year</Label>
                  <Input
                    id="buildYear"
                    inputMode="numeric"
                    value={buildYear}
                    onChange={(e) => setBuildYear(e.target.value)}
                    placeholder="e.g. 2015"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="epcRating">EPC Rating</Label>
                  <Input
                    id="epcRating"
                    value={epcRating}
                    onChange={(e) => setEpcRating(e.target.value)}
                    placeholder="e.g. A, B, C"
                    className="uppercase"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-2xl border p-3">
                <div>
                  <Label htmlFor="furnished">Furnished</Label>
                  <p className="text-xs text-muted-foreground">Useful for rent comparisons.</p>
                </div>
                <Switch id="furnished" checked={furnished} onCheckedChange={setFurnished} />
              </div>
              <div className="space-y-1.5">
                <Label>Current condition</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {RENOVATION_LEVELS.map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setRenovationLevel(level)}
                      className={cn(
                        "rounded-2xl border p-3 text-left transition",
                        renovationLevel === level
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "hover:bg-muted/50",
                      )}
                    >
                      <div className="font-medium text-sm">
                        {t(`prop.renovation.${level}` as TranslationKey)}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                        {t(`prop.renovation.desc.${level}` as TranslationKey)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvancedDetails((v) => !v)}
                className="text-sm font-medium text-primary"
              >
                {showAdvancedDetails ? "Hide extra purchase details" : "Add extra purchase details"}
              </button>
              {showAdvancedDetails && (
                <div className="grid gap-3 rounded-2xl border bg-muted/20 p-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pdate">Purchase date</Label>
                    <Input
                      id="pdate"
                      type="date"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rc">Renovation spend</Label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                        {symbol}
                      </span>
                      <Input
                        id="rc"
                        inputMode="decimal"
                        value={renovationCost}
                        onChange={(e) => setRenovationCost(e.target.value)}
                        placeholder="0"
                        className="pl-7"
                      />
                    </div>
                  </div>
                </div>
              )}
              {/* Private Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="notes">Private notes</Label>
                <Textarea
                  id="notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Plans, reminders, tenant context..."
                />
              </div>
            </Section>
          )}

          <DialogFooter className="border-t pt-4 sm:justify-between">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
                {t("dialog.cancel")}
              </Button>
              {property && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="mr-1.5 size-4" /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="rounded-2xl border-border/60 bg-card">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="font-semibold text-foreground">
                        {t("dialog.deleteProperty").replace("?", "")}?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-sm text-muted-foreground">
                        This will delete the property record from your portfolio. Associated
                        transaction history (income and expenses) will remain in your primary
                        accounting sheets.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2">
                      <AlertDialogCancel className="rounded-xl border-border/40 hover:bg-secondary">
                        {t("dialog.cancel")}
                      </AlertDialogCancel>
                      <AlertDialogAction
                        className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        disabled={deleteMutation.isPending}
                        onClick={(e) => {
                          e.preventDefault();
                          deleteMutation.mutate();
                        }}
                      >
                        {deleteMutation.isPending ? "Deleting..." : "Delete"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
            <div className="flex gap-2">
              {step > 0 && (
                <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
                  <ArrowLeft className="size-4" /> Back
                </Button>
              )}
              {step < EDIT_STEPS.length - 1 ? (
                <Button
                  type="button"
                  disabled={!canMoveForward}
                  onClick={() => setStep((s) => s + 1)}
                >
                  Next <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handleSaveClick} disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    "Saving..."
                  ) : (
                    <>
                      <Check className="size-4" /> {t("dialog.saveProperty")}
                    </>
                  )}
                </Button>
              )}
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4 pt-5">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm transition",
        active ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted/50",
      )}
    >
      {children}
    </button>
  );
}

function PillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value?: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Pill key={o.value} active={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </Pill>
      ))}
    </div>
  );
}

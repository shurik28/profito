import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Home,
  ImagePlus,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";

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
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EUROPEAN_COUNTRIES } from "@/services/countries";
import { useCurrency } from "@/hooks/use-profile";

import {
  addPhotosToProperty,
  createProperty,
  deleteProperty,
  MAX_PROPERTY_PHOTO_BYTES,
  updateProperty,
  USAGE_STATUS_LABELS,
  type Property,
  type PropertyType,
  type RenovationLevel,
  type UsageStatus,
} from "@/services/properties";
import {
  calcMonthlyPayment,
  deleteMortgageForProperty,
  getMortgageByProperty,
  upsertMortgageForProperty,
} from "@/services/mortgages";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  address: z.string().trim().max(240).optional(),
  property_type: z.enum(["apartment", "house", "studio", "commercial", "land", "other"]).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(120).optional(),
  area_sqm: z.coerce.number().min(0).optional(),
  rooms: z.coerce.number().int().min(0).optional(),
  furnished: z.boolean().optional(),
  renovation_level: z.enum(["needs_renovation", "basic", "modern", "premium"]).optional(),
  usage_status: z.enum(["rented", "vacant", "personal", "renovating", "not_ready"]).optional(),
  purchase_date: z.string().optional(),
  purchase_price: z.coerce.number().min(0),
  renovation_cost: z.coerce.number().min(0),
  estimated_value: z.coerce.number().min(0).optional(),
  estimated_monthly_rent: z.coerce.number().min(0).optional(),
  notes: z.string().trim().max(2000).optional(),
});

const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: "apartment", label: "Apartment" },
  { value: "house", label: "House" },
  { value: "studio", label: "Studio" },
  { value: "commercial", label: "Commercial" },
  { value: "land", label: "Land" },
  { value: "other", label: "Other" },
];

const RENOVATION_LEVELS: { value: RenovationLevel; label: string; desc: string }[] = [
  { value: "needs_renovation", label: "Needs renovation", desc: "Outdated, requires work" },
  { value: "basic", label: "Basic", desc: "Functional, simple finishes" },
  { value: "modern", label: "Modern", desc: "Recently updated" },
  { value: "premium", label: "Premium", desc: "High-end finishes" },
];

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
  {
    id: "photos",
    title: "Photos and notes",
    helper: "Keep the property visual and personal.",
    icon: ImagePlus,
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
  const currency = useCurrency();
  const symbol = { USD: "$", EUR: "€", ISK: "kr" }[currency] ?? "$";
  const [step, setStep] = useState(0);
  const [showAdvancedDetails, setShowAdvancedDetails] = useState(false);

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
  const [furnished, setFurnished] = useState<boolean>(property?.furnished ?? false);
  const [renovationLevel, setRenovationLevel] = useState<RenovationLevel | undefined>(
    (property?.renovation_level as RenovationLevel | undefined) ?? undefined,
  );
  const [purchaseDate, setPurchaseDate] = useState(property?.purchase_date ?? "");
  const [purchasePrice, setPurchasePrice] = useState(property?.purchase_price?.toString() ?? "");
  const [renovationCost, setRenovationCost] = useState(
    property?.renovation_cost?.toString() ?? "0",
  );
  const [estimatedValue, setEstimatedValue] = useState(
    property?.estimated_value?.toString() ?? property?.current_value?.toString() ?? "",
  );
  const [estimatedRent, setEstimatedRent] = useState(
    property?.estimated_monthly_rent?.toString() ?? "",
  );
  const [notes, setNotes] = useState(property?.notes ?? "");
  const [usageStatus, setUsageStatus] = useState<UsageStatus | undefined>(
    (property?.usage_status as UsageStatus | undefined) ?? undefined,
  );
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);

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
    setFurnished(property?.furnished ?? false);
    setRenovationLevel((property?.renovation_level as RenovationLevel | undefined) ?? undefined);
    setPurchaseDate(property?.purchase_date ?? "");
    setPurchasePrice(property?.purchase_price?.toString() ?? "");
    setRenovationCost(property?.renovation_cost?.toString() ?? "0");
    setEstimatedValue(
      property?.estimated_value?.toString() ?? property?.current_value?.toString() ?? "",
    );
    setEstimatedRent(property?.estimated_monthly_rent?.toString() ?? "");
    setNotes(property?.notes ?? "");
    setUsageStatus((property?.usage_status as UsageStatus | undefined) ?? undefined);
    setPhotoFiles([]);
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
        furnished,
        renovation_level: renovationLevel,
        usage_status: usageStatus,
        purchase_date: purchaseDate || undefined,
        purchase_price: purchasePrice.trim() ? Number(purchasePrice) : 0,
        renovation_cost: renovationCost.trim() ? Number(renovationCost) : 0,
        estimated_value: estimatedValue.trim() ? Number(estimatedValue) : undefined,
        estimated_monthly_rent: estimatedRent.trim() ? Number(estimatedRent) : undefined,
        notes: notes.trim() || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const d = parsed.data;

      const payload = {
        name: d.name,
        address: d.address ?? null,
        property_type: d.property_type ?? null,
        country: d.country ?? null,
        city: d.city ?? null,
        area_sqm: d.area_sqm ?? null,
        rooms: d.rooms ?? null,
        furnished: d.furnished ?? false,
        renovation_level: d.renovation_level ?? null,
        usage_status: d.usage_status ?? null,
        purchase_date: d.purchase_date ?? null,
        purchase_price: d.purchase_price,
        renovation_cost: d.renovation_cost,
        current_value: d.estimated_value ?? d.purchase_price,
        estimated_value: d.estimated_value ?? d.purchase_price,
        estimated_monthly_rent: d.estimated_monthly_rent ?? null,
        notes: d.notes ?? null,
      };

      const savedProperty = property
        ? await updateProperty(property.id, payload)
        : await createProperty(payload);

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

      if (photoFiles.length > 0) {
        return addPhotosToProperty(savedProperty.id, photoFiles);
      }

      return savedProperty;
    },
    onSuccess: (savedProperty) => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", savedProperty.id] });
      qc.invalidateQueries({ queryKey: ["mortgage", savedProperty.id] });
      qc.invalidateQueries({ queryKey: ["mortgage", property?.id] });
      toast.success(property ? "Property updated" : "Property added");
      setOpen(false);
      setStep(0);
      setPhotoFiles([]);
    },

    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteProperty(property!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Property deleted successfully");
      setOpen(false);
      setStep(0);
      setPhotoFiles([]);
      navigate({ to: "/properties" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleAddPhotoFiles = (files: FileList | null) => {
    if (!files) return;
    const validFiles: File[] = [];
    const rejected: string[] = [];

    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > MAX_PROPERTY_PHOTO_BYTES) {
        rejected.push(file.name);
        continue;
      }
      validFiles.push(file);
    }

    if (rejected.length > 0) {
      toast.error("Photos must be 1 MB or smaller");
    }
    if (validFiles.length > 0) {
      setPhotoFiles((current) => [...current, ...validFiles]);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[92vh] overflow-y-auto p-0 sm:max-w-2xl">
        <DialogHeader>
          <div className="space-y-5 border-b p-5 pb-4 sm:p-6 sm:pb-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle>{property ? "Tune your property" : "Add a property"}</DialogTitle>
                <DialogDescription className="mt-1">
                  Answer a few simple prompts. Profito keeps the investment logic behind the scenes.
                </DialogDescription>
              </div>
              <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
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
                <Label htmlFor="name">Property name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Riverside Apartment"
                />
              </div>
              <div className="space-y-1.5">
                <Label>What type is it?</Label>
                <PillGroup
                  options={PROPERTY_TYPES}
                  value={propertyType}
                  onChange={setPropertyType}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="country">Country</Label>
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
                        <SelectValue placeholder="Select country..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="none">Select country...</SelectItem>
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
                  <Label htmlFor="city">City</Label>
                  {isCustomCity || !selectedCountryObj ? (
                    <div className="flex gap-2">
                      <Input
                        id="city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Enter city"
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
                <Label htmlFor="address">Street address (optional)</Label>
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
                      <span className="font-medium">{USAGE_STATUS_LABELS[value]}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Profito won't guess — pick the one that matches today.
                </p>
              </div>
            </Section>
          )}

          {step === 1 && (
            <Section title="What is the investment picture?">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="pp">What did you pay?</Label>
                  <div className="relative">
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
                <div className="space-y-1.5">
                  <Label htmlFor="ev">What is it worth today?</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {symbol}
                    </span>
                    <Input
                      id="ev"
                      inputMode="decimal"
                      value={estimatedValue}
                      onChange={(e) => setEstimatedValue(e.target.value)}
                      placeholder={purchasePrice || "0"}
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
                    className="pl-7"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Use your current rent or your best estimate. This helps Profito explain monthly
                  profit.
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
                  {RENOVATION_LEVELS.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setRenovationLevel(r.value)}
                      className={cn(
                        "rounded-2xl border px-3 py-2.5 text-left text-sm transition",
                        renovationLevel === r.value
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "hover:bg-muted/50",
                      )}
                    >
                      <div className="font-medium">{r.label}</div>
                      <div className="text-xs text-muted-foreground">{r.desc}</div>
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
            </Section>
          )}

          {step === 3 && (
            <Section title="Make it visual">
              <PhotoStaging
                files={photoFiles}
                existingCount={property?.photos?.length ?? 0}
                onAdd={handleAddPhotoFiles}
                onRemove={(index) =>
                  setPhotoFiles((current) => current.filter((_, i) => i !== index))
                }
              />
              <div className="space-y-1.5">
                <Label htmlFor="notes">Private notes</Label>
                <Textarea
                  id="notes"
                  rows={4}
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
                Cancel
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
                        Remove this property investment?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-sm text-muted-foreground">
                        This will delete the property record from your portfolio. Associated
                        transaction history (income and expenses) will remain in your primary
                        accounting sheets.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2">
                      <AlertDialogCancel className="rounded-xl border-border/40 hover:bg-secondary">
                        Cancel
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
                      <Check className="size-4" /> Save property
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

function PhotoStaging({
  files,
  existingCount,
  onAdd,
  onRemove,
}: {
  files: File[];
  existingCount: number;
  onAdd: (files: FileList | null) => void;
  onRemove: (index: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm transition hover:border-primary hover:bg-primary/5"
      >
        <Upload className="size-5 text-muted-foreground" />
        <span className="font-medium">Add photos before saving</span>
        <span className="text-xs text-muted-foreground">
          JPG, PNG or WebP · up to 1 MB each
          {existingCount > 0 ? ` · ${existingCount} already saved` : ""}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onAdd(e.target.files);
          e.target.value = "";
        }}
      />

      {files.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {files.map((file, index) => (
            <StagedPhoto
              key={`${file.name}-${file.lastModified}-${index}`}
              file={file}
              onRemove={() => onRemove(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StagedPhoto({ file, onRemove }: { file: File; onRemove: () => void }) {
  const previewUrl = useMemo(() => URL.createObjectURL(file), [file]);

  useEffect(() => {
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg bg-muted">
      <img src={previewUrl} alt="" className="size-full object-cover" />
      <Button
        type="button"
        size="icon"
        variant="destructive"
        className="absolute right-1.5 top-1.5 size-7 opacity-0 transition group-hover:opacity-100"
        onClick={onRemove}
      >
        <Trash2 className="size-3.5" />
      </Button>
      <div className="absolute inset-x-0 bottom-0 bg-background/85 px-2 py-1 text-[10px] backdrop-blur">
        <p className="truncate">{file.name}</p>
      </div>
    </div>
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

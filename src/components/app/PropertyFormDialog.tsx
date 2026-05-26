import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Sparkles } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  createProperty,
  updateProperty,
  type Property,
  type PropertyType,
  type RenovationLevel,
} from "@/services/properties";
import { PropertyPhotoGallery } from "./PropertyPhotoGallery";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  address: z.string().trim().max(240).optional(),
  property_type: z
    .enum(["apartment", "house", "studio", "commercial", "land", "other"])
    .optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(120).optional(),
  area_sqm: z.coerce.number().min(0).optional(),
  rooms: z.coerce.number().int().min(0).optional(),
  furnished: z.boolean().optional(),
  renovation_level: z
    .enum(["needs_renovation", "basic", "modern", "premium"])
    .optional(),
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

  const [name, setName] = useState(property?.name ?? "");
  const [address, setAddress] = useState(property?.address ?? "");
  const [propertyType, setPropertyType] = useState<PropertyType | undefined>(
    (property?.property_type as PropertyType | undefined) ?? undefined,
  );
  const [country, setCountry] = useState(property?.country ?? "");
  const [city, setCity] = useState(property?.city ?? "");
  const [areaSqm, setAreaSqm] = useState(property?.area_sqm?.toString() ?? "");
  const [rooms, setRooms] = useState(property?.rooms?.toString() ?? "");
  const [furnished, setFurnished] = useState<boolean>(property?.furnished ?? false);
  const [renovationLevel, setRenovationLevel] = useState<RenovationLevel | undefined>(
    (property?.renovation_level as RenovationLevel | undefined) ?? undefined,
  );
  const [purchaseDate, setPurchaseDate] = useState(property?.purchase_date ?? "");
  const [purchasePrice, setPurchasePrice] = useState(
    property?.purchase_price?.toString() ?? "",
  );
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

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        name,
        address: address || undefined,
        property_type: propertyType,
        country: country || undefined,
        city: city || undefined,
        area_sqm: areaSqm || undefined,
        rooms: rooms || undefined,
        furnished,
        renovation_level: renovationLevel,
        purchase_date: purchaseDate || undefined,
        purchase_price: purchasePrice || 0,
        renovation_cost: renovationCost || 0,
        estimated_value: estimatedValue || undefined,
        estimated_monthly_rent: estimatedRent || undefined,
        notes: notes || undefined,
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
        purchase_date: d.purchase_date ?? null,
        purchase_price: d.purchase_price,
        renovation_cost: d.renovation_cost,
        current_value: d.estimated_value ?? d.purchase_price,
        estimated_value: d.estimated_value ?? d.purchase_price,
        estimated_monthly_rent: d.estimated_monthly_rent ?? null,
        notes: d.notes ?? null,
      };

      if (property) {
        return updateProperty(property.id, payload);
      }
      return createProperty(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["property", property?.id] });
      toast.success(property ? "Property updated" : "Property added");
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{property ? "Edit property" : "Add a property"}</DialogTitle>
          <DialogDescription>
            Tell Profito a little about your investment. The more you share, the
            smarter your insights become.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          {/* Basics */}
          <Section title="Basics" subtitle="What should we call this property?">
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
              <Label>Type</Label>
              <PillGroup
                options={PROPERTY_TYPES}
                value={propertyType}
                onChange={setPropertyType}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="city">City</Label>
                <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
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
          </Section>

          {/* Property */}
          <Section title="The property" subtitle="A few quick details.">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="area">Area (m²)</Label>
                <Input
                  id="area"
                  inputMode="decimal"
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(e.target.value)}
                  placeholder="e.g. 75"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rooms">Rooms</Label>
                <Input
                  id="rooms"
                  inputMode="numeric"
                  value={rooms}
                  onChange={(e) => setRooms(e.target.value)}
                  placeholder="e.g. 3"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Furnished?</Label>
              <div className="flex gap-2">
                <Pill active={furnished === true} onClick={() => setFurnished(true)}>
                  Furnished
                </Pill>
                <Pill active={furnished === false} onClick={() => setFurnished(false)}>
                  Unfurnished
                </Pill>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Renovation condition</Label>
              <div className="grid grid-cols-2 gap-2">
                {RENOVATION_LEVELS.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setRenovationLevel(r.value)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-left text-sm transition",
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
          </Section>

          {/* Purchase */}
          <Section title="Purchase" subtitle="When and how much you invested.">
            <div className="grid grid-cols-2 gap-3">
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
                <Label htmlFor="pp">Purchase price</Label>
                <Input
                  id="pp"
                  inputMode="decimal"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="rc">Renovation cost</Label>
                <Input
                  id="rc"
                  inputMode="decimal"
                  value={renovationCost}
                  onChange={(e) => setRenovationCost(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
          </Section>

          {/* Value today */}
          <Section title="Value today" subtitle="What's it worth right now?">
            <div className="space-y-1.5">
              <Label htmlFor="ev">Estimated property value today</Label>
              <Input
                id="ev"
                inputMode="decimal"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                placeholder={purchasePrice || "0"}
              />
              <p className="text-xs text-muted-foreground">
                This is an approximate market value. You can update it anytime.
              </p>
              <p className="flex items-center gap-1.5 text-[11px] text-primary/80">
                <Sparkles className="size-3" />
                Soon: Profito AI will estimate this automatically using local market trends.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="er">Estimated monthly market rent (optional)</Label>
              <Input
                id="er"
                inputMode="decimal"
                value={estimatedRent}
                onChange={(e) => setEstimatedRent(e.target.value)}
                placeholder="e.g. 1500"
              />
              <p className="text-xs text-muted-foreground">
                Helps Profito compare your actual rent against the local market.
              </p>
            </div>
          </Section>

          {/* Photos — only after creation */}
          {property ? (
            <Section title="Photos" subtitle="Drag & drop or upload from your device.">
              <PropertyPhotoGallery propertyId={property.id} photos={property.photos ?? []} />
            </Section>
          ) : (
            <Section title="Photos" subtitle="">
              <p className="text-xs text-muted-foreground">
                Save the property first — you'll be able to upload photos right after.
              </p>
            </Section>
          )}

          <Section title="Notes" subtitle="Anything else worth remembering.">
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tenants, mortgage details, plans…"
            />
          </Section>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : property ? "Save changes" : "Add property"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3 border-t pt-5 first:border-t-0 first:pt-0">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="space-y-3">{children}</div>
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

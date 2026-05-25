import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { usePropertyPhoto } from "@/hooks/use-property-photo";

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
import {
  createProperty,
  updateProperty,
  uploadPropertyPhoto,
  type Property,
} from "@/services/properties";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  address: z.string().trim().max(240).optional(),
  purchase_price: z.coerce.number().min(0),
  renovation_cost: z.coerce.number().min(0),
  current_value: z.coerce.number().min(0).optional(),
  notes: z.string().trim().max(2000).optional(),
});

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
  const [purchasePrice, setPurchasePrice] = useState(
    property?.purchase_price?.toString() ?? "",
  );
  const [renovationCost, setRenovationCost] = useState(
    property?.renovation_cost?.toString() ?? "0",
  );
  const [currentValue, setCurrentValue] = useState(
    property?.current_value?.toString() ?? "",
  );
  const [notes, setNotes] = useState(property?.notes ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(property?.photo_url ?? null);
  const { data: previewUrl } = usePropertyPhoto(photoUrl);


  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.safeParse({
        name,
        address: address || undefined,
        purchase_price: purchasePrice || 0,
        renovation_cost: renovationCost || 0,
        current_value: currentValue || undefined,
        notes: notes || undefined,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);

      let uploadedUrl = photoUrl;
      if (photo) uploadedUrl = await uploadPropertyPhoto(photo);

      const payload = {
        name: parsed.data.name,
        address: parsed.data.address ?? null,
        purchase_price: parsed.data.purchase_price,
        renovation_cost: parsed.data.renovation_cost,
        current_value: parsed.data.current_value ?? null,
        notes: parsed.data.notes ?? null,
        photo_url: uploadedUrl,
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
      if (!property) {
        setName("");
        setAddress("");
        setPurchasePrice("");
        setRenovationCost("0");
        setCurrentValue("");
        setNotes("");
        setPhoto(null);
        setPhotoUrl(null);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{property ? "Edit property" : "Add property"}</DialogTitle>
          <DialogDescription>
            Track purchase price, current value, and rental performance.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Riverside Apartment"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Main St"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
            <div className="space-y-1.5">
              <Label htmlFor="rc">Renovation cost</Label>
              <Input
                id="rc"
                inputMode="decimal"
                value={renovationCost}
                onChange={(e) => setRenovationCost(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="cv">Current market value</Label>
              <Input
                id="cv"
                inputMode="decimal"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="photo">Photo</Label>
            <Input
              id="photo"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
            {previewUrl && !photo && (
              <img
                src={previewUrl}
                alt=""
                className="mt-2 h-24 w-full rounded-md object-cover"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mortgage details, tenants, anything worth remembering."
            />
          </div>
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

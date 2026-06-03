import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Trash2, Loader2, Eye, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  addPhotosToProperty,
  removePhotoFromProperty,
  resolvePhotoUrl,
  setPropertyCoverPhoto,
} from "@/services/properties";
import { getLocale, useTranslation, t } from "@/i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function PhotoUploadButton({ propertyId }: { propertyId: string }) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const imageCompression = (await import('browser-image-compression')).default;
      const compressedFiles = await Promise.all(
        files.map(async (file) => {
          const options = {
            maxSizeMB: 0.8,
            maxWidthOrHeight: 1920,
            useWebWorker: true,
            fileType: 'image/webp',
          };
          const compressedFile = await imageCompression(file, options);
          return new File([compressedFile], file.name.replace(/\.[^/.]+$/, "") + ".webp", {
            type: "image/webp",
          });
        })
      );
      return addPhotosToProperty(propertyId, compressedFiles);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.photosAdded"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleFiles = useCallback(
    (files: FileList | File[] | null) => {
      if (!files) return;
      const arr = Array.from(files).filter((f) => f.type.startsWith("image/"));
      if (arr.length === 0) return;
      upload.mutate(arr);
    },
    [upload],
  );

  return (
    <>
      <Button 
        size="sm" 
        variant="outline" 
        className="rounded-xl h-8 text-xs" 
        onClick={() => fileInputRef.current?.click()}
        disabled={upload.isPending}
      >
        {upload.isPending ? (
          <Loader2 className="size-3.5 mr-1 animate-spin" />
        ) : (
          <ImagePlus className="size-3.5 mr-1" />
        )}
        {t("dialog.addPhotos")}
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}

export function PropertyPhotoGallery({
  propertyId,
  photos,
  currentCover,
  propertyName,
}: {
  propertyId: string;
  photos: string[];
  currentCover?: string | null;
  propertyName?: string | null;
}) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const [urls, setUrls] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let cancel = false;
    Promise.all(photos.map(async (p) => [p, await resolvePhotoUrl(p)] as const)).then((entries) => {
      if (!cancel) setUrls(Object.fromEntries(entries));
    });
    return () => {
      cancel = true;
    };
  }, [photos]);

  const remove = useMutation({
    mutationFn: (path: string) => removePhotoFromProperty(propertyId, path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.photoRemoved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setCover = useMutation({
    mutationFn: (path: string) => setPropertyCoverPhoto(propertyId, path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(t("toast.coverUpdated"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (photos.length === 0) {
    return (
      <div className="py-8 text-center border border-dashed border-border/50 rounded-xl bg-muted/10">
        <p className="text-sm text-muted-foreground">{getLocale() === "uk" ? "Поки немає завантажених фото." : "No photos uploaded yet."}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
      {photos.map((p, idx) => (
        <DropdownMenu key={p}>
          <DropdownMenuTrigger asChild>
            <div className="group relative aspect-square overflow-hidden rounded-xl bg-muted cursor-pointer transition hover:ring-2 hover:ring-primary hover:ring-offset-2 hover:ring-offset-background">
              {urls[p] ? (
                <img
                  src={urls[p]!}
                  alt={`${propertyName ? `${propertyName} — ` : ""}property photo ${idx + 1} of ${photos.length}`}
                  loading="lazy"
                  className="size-full object-cover transition duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="size-full animate-pulse bg-muted/50" />
              )}

              {p === currentCover && (
                <span className="absolute left-2 top-2 rounded-md bg-primary/95 px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow-sm backdrop-blur-sm">
                  {getLocale() === "uk" ? "Обкладинка" : "Cover"}
                </span>
              )}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            <DropdownMenuItem onClick={() => {
              if (urls[p]) window.open(urls[p]!, '_blank');
            }}>
              <Eye className="mr-2 size-4" /> {getLocale() === "uk" ? "Переглянути" : "View"}
            </DropdownMenuItem>
            {p !== currentCover && (
              <DropdownMenuItem onClick={() => setCover.mutate(p)} disabled={setCover.isPending}>
                <Star className="mr-2 size-4" /> {getLocale() === "uk" ? "Зробити обкладинкою" : "Set as Cover"}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onClick={() => remove.mutate(p)} disabled={remove.isPending}>
              <Trash2 className="mr-2 size-4" /> {getLocale() === "uk" ? "Видалити" : "Delete"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  );
}

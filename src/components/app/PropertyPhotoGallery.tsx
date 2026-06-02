import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  addPhotosToProperty,
  removePhotoFromProperty,
  resolvePhotoUrl,
  setPropertyCoverPhoto,
} from "@/services/properties";
import { getLocale } from "@/i18n";

export function PropertyPhotoGallery({
  propertyId,
  photos,
  currentCover,
}: {
  propertyId: string;
  photos: string[];
  currentCover?: string | null;
}) {
  const qc = useQueryClient();
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    let cancel = false;
    Promise.all(photos.map(async (p) => [p, await resolvePhotoUrl(p)] as const)).then((entries) => {
      if (!cancel) setUrls(Object.fromEntries(entries));
    });
    return () => {
      cancel = true;
    };
  }, [photos]);

  const upload = useMutation({
    mutationFn: (files: File[]) => addPhotosToProperty(propertyId, files),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Photos added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (path: string) => removePhotoFromProperty(propertyId, path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Photo removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setCover = useMutation({
    mutationFn: (path: string) => setPropertyCoverPhoto(propertyId, path),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["property", propertyId] });
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(getLocale() === "uk" ? "Обкладинку оновлено" : "Cover photo updated");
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm transition",
          dragOver && "border-primary bg-primary/5",
          upload.isPending && "opacity-60",
        )}
      >
        {upload.isPending ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <ImagePlus className="size-5 text-muted-foreground" />
        )}
        <span className="text-sm font-medium">
          {upload.isPending ? "Uploading…" : "Drag photos here or tap to upload"}
        </span>
        <span className="text-xs text-muted-foreground">JPG, PNG · multiple files supported</span>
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
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p) => (
            <div
              key={p}
              className="group relative aspect-square overflow-hidden rounded-lg bg-muted"
            >
              {urls[p] ? (
                <img src={urls[p]!} alt="" className="size-full object-cover" />
              ) : (
                <div className="size-full animate-pulse bg-muted" />
              )}

              {p === currentCover ? (
                <span className="absolute left-1.5 top-1.5 rounded bg-primary/95 px-1.5 py-0.5 text-[9px] font-semibold text-primary-foreground shadow-sm backdrop-blur-sm">
                  {getLocale() === "uk" ? "Обкладинка" : "Cover"}
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="absolute left-1.5 top-1.5 h-6 rounded bg-background/85 px-1.5 text-[9px] font-semibold opacity-0 transition group-hover:opacity-100 hover:scale-105 active:scale-95 shadow-sm"
                  onClick={() => setCover.mutate(p)}
                  disabled={setCover.isPending}
                >
                  {getLocale() === "uk" ? "Обкладинка" : "Make Cover"}
                </Button>
              )}

              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute right-1.5 top-1.5 size-7 opacity-0 transition group-hover:opacity-100"
                onClick={() => remove.mutate(p)}
                disabled={remove.isPending || setCover.isPending}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

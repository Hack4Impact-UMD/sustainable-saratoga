import { useEffect, useRef } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@frontend/components/ui/button.tsx";
import type { FormPhoto } from "@frontend/components/records/form/recordFormValues.ts";
import { formatDate } from "@frontend/lib/formatDate.ts";

/** Editable photo grid */
export function RecordFormPhotos({
  photos,
  onChange,
}: {
  photos: FormPhoto[];
  onChange: (photos: FormPhoto[]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const objectUrls = useRef(new Set<string>());

  useEffect(() => {
    const activeSources = new Set(photos.map((photo) => photo.src));
    for (const url of objectUrls.current) {
      if (!activeSources.has(url)) {
        URL.revokeObjectURL(url);
        objectUrls.current.delete(url);
      }
    }
  }, [photos]);

  useEffect(
    () => () => {
      for (const url of objectUrls.current) URL.revokeObjectURL(url);
      objectUrls.current.clear();
    },
    [],
  );

  function remove(index: number) {
    const photo = photos[index];
    if (!photo) return;
    onChange(photos.filter((_, photoIndex) => photoIndex !== index));
  }

  function add(files: FileList | null) {
    const picked = Array.from(files ?? []);
    if (picked.length === 0) return;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const added = picked.map((file) => {
      const src = URL.createObjectURL(file);
      objectUrls.current.add(src);
      return {
        src,
        caption: file.name.replace(/\.[^.]+$/, "") || "New photo",
        takenAt: today,
      };
    });
    onChange([...photos, ...added]);
  }

  return (
    <div className="flex flex-col gap-4">
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2" data-testid="photo-grid">
          {photos.map((photo, index) => (
            <li
              key={`${photo.src}-${photo.caption}-${photo.takenAt ?? ""}`}
              className="flex min-w-0 flex-col gap-1"
            >
              <div className="relative">
                <img
                  src={photo.src}
                  alt={photo.caption}
                  className="aspect-[114/100] w-full rounded-md border border-divider bg-pressed object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove photo: ${photo.caption}`}
                  onClick={() => remove(index)}
                  className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black text-white outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <XIcon aria-hidden="true" className="size-4" />
                </button>
              </div>
              <span className="type-chip text-heading">{photo.caption}</span>
              <span className="type-caption text-body-muted">
                {formatDate(photo.takenAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="photo-file-input"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="type-btn-secondary h-12 w-full rounded-pill border-primary bg-surface px-4 text-primary hover:bg-hover"
        onClick={() => fileInput.current?.click()}
      >
        <PlusIcon aria-hidden="true" className="size-5" />
        Add photos
      </Button>
    </div>
  );
}

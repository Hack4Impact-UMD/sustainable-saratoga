import { useRef, useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@frontend/components/ui/button.tsx";
import type { FormPhoto } from "@frontend/components/records/form/recordFormValues.ts";
import {
  MAX_PHOTO_BYTES_PER_RECORD,
  MAX_PHOTOS,
  compressPhoto,
  photoKey,
} from "@frontend/lib/compressPhoto.ts";
import { formatDate } from "@frontend/lib/formatDate.ts";

/** The saved caption is at most 60 characters. */
const MAX_CAPTION_LENGTH = 60;

/** Editable photo grid */
export function RecordFormPhotos({
  photos,
  onChange,
  onProcessingChange,
}: {
  photos: FormPhoto[];
  onChange: (photos: FormPhoto[]) => void;
  onProcessingChange?: (processing: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remaining = MAX_PHOTOS - photos.length;

  function remove(index: number) {
    const photo = photos[index];
    if (!photo) return;
    setError(null);
    onChange(photos.filter((_, photoIndex) => photoIndex !== index));
  }

  async function add(files: FileList | null) {
    const picked = Array.from(files ?? []);
    if (picked.length === 0) return;
    setError(null);
    const accepted = picked.slice(0, Math.max(0, remaining));
    if (accepted.length < picked.length) {
      setError(`A record can have up to ${MAX_PHOTOS} photos.`);
    }
    if (accepted.length === 0) return;

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    setIsAdding(true);
    onProcessingChange?.(true);
    try {
      const added: FormPhoto[] = [];
      let totalBytes = photos.reduce((sum, photo) => sum + photo.src.length, 0);
      for (const file of accepted) {
        try {
          const src = await compressPhoto(file);
          if (totalBytes + src.length > MAX_PHOTO_BYTES_PER_RECORD) {
            setError("This record has no room for more photos.");
            break;
          }
          totalBytes += src.length;
          added.push({
            src,
            caption:
              file.name
                .replace(/\.[^.]+$/, "")
                .trim()
                .slice(0, MAX_CAPTION_LENGTH) || "New photo",
            takenAt: today,
          });
        } catch {
          setError(`${file.name} couldn't be added. Try a JPEG or PNG photo.`);
        }
      }
      if (added.length > 0) onChange([...photos, ...added]);
    } finally {
      setIsAdding(false);
      onProcessingChange?.(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2" data-testid="photo-grid">
          {photos.map((photo, index) => (
            <li
              // Phones often name every upload "image", so caption and date
              // can repeat; the end of the image data tells photos apart.
              key={photoKey(photo)}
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
                  disabled={isAdding}
                  onClick={() => remove(index)}
                  className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-heading text-on-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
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
          void add(e.target.files);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="type-body-sm text-error">
          {error}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        className="type-btn-secondary h-12 w-full rounded-pill border-dashed border-primary bg-surface px-4 text-primary hover:bg-hover"
        disabled={isAdding || remaining <= 0}
        onClick={() => fileInput.current?.click()}
      >
        <PlusIcon aria-hidden="true" className="size-5" />
        {isAdding
          ? "Adding photos…"
          : remaining <= 0
            ? `${MAX_PHOTOS} photos added`
            : "Add photos"}
      </Button>
    </div>
  );
}

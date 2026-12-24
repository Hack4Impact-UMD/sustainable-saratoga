import { useRef, useState } from "react";
import { PlusIcon, UploadIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@frontend/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@frontend/components/ui/dialog.tsx";
import { outlinePill } from "@frontend/components/records/desktopButtons.ts";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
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
  const isDesktop = useIsDesktop();
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);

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
        <ul
          className="grid grid-cols-3 gap-2 lg:grid-cols-4 lg:gap-x-4 lg:gap-y-6"
          data-testid="photo-grid"
        >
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
                  className="aspect-[114/100] w-full rounded-md border border-divider bg-pressed object-cover lg:aspect-[246/155]"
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
          setPicking(false);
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
        onClick={() =>
          isDesktop ? setPicking(true) : fileInput.current?.click()
        }
      >
        <PlusIcon aria-hidden="true" className="size-5" />
        {isAdding
          ? "Adding photos…"
          : remaining <= 0
            ? `${MAX_PHOTOS} photos added`
            : "Add photos"}
      </Button>
      <Dialog
        open={picking}
        onOpenChange={(open) => {
          setPicking(open);
          if (!open) setDragging(false);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-140 gap-0 rounded-lg p-7 sm:max-w-140"
        >
          <DialogTitle className="type-h1 text-heading">Add photos</DialogTitle>
          <DialogDescription className="type-body mt-2 text-body">
            Photos are dated the day they’re added.
          </DialogDescription>
          <div
            data-testid="photo-drop-zone"
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              setPicking(false);
              void add(event.dataTransfer.files);
            }}
            className={cn(
              "mt-6 flex h-55 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed px-6 text-center",
              dragging
                ? "border-primary bg-selected"
                : "border-line-strong bg-pressed",
            )}
          >
            <UploadIcon
              aria-hidden="true"
              className="mb-2 size-7 text-heading"
            />
            <p className="type-body-strong text-heading">
              {dragging ? "Drop to add them" : "Drag photos here"}
            </p>
            <p className="type-body text-body">
              or{" "}
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="type-body-strong text-primary underline-offset-2 hover:underline"
              >
                browse your files
              </button>
            </p>
            <p className="type-body-sm mt-1 text-body">
              JPG or PNG · up to {remaining} more
            </p>
          </div>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setPicking(false)}
              className={outlinePill}
            >
              Cancel
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

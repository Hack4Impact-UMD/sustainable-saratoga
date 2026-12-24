import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecordFormPhotos } from "@frontend/components/records/form/RecordFormPhotos.tsx";
import type { FormPhoto } from "@frontend/components/records/form/recordFormValues.ts";
import { MAX_PHOTOS, compressPhoto } from "@frontend/lib/compressPhoto.ts";
import type * as CompressPhotoModuleNs from "@frontend/lib/compressPhoto.ts";
import { formatDate } from "@frontend/lib/formatDate.ts";

vi.mock("@frontend/lib/compressPhoto.ts", async (importOriginal) => ({
  ...(await importOriginal<CompressPhotoModule>()),
  compressPhoto: vi.fn<(file: File) => Promise<string>>(),
}));

type CompressPhotoModule = typeof CompressPhotoModuleNs;
const compress = vi.mocked(compressPhoto);

function pick(...files: File[]) {
  fireEvent.change(screen.getByTestId("photo-file-input"), {
    target: { files },
  });
}

const jpeg = (name: string) =>
  new File(["image data"], name, { type: "image/jpeg" });

describe("RecordFormPhotos", () => {
  afterEach(() => {
    cleanup();
    compress.mockReset();
  });

  it("adds shrunken photos with captions and dates, then removes them", async () => {
    compress.mockResolvedValue("data:image/jpeg;base64,AAAA");
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    const { rerender } = render(
      <RecordFormPhotos photos={[]} onChange={onChange} />,
    );
    const file = jpeg("tree.jpg");

    pick(file);

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(compress).toHaveBeenCalledWith(file);
    const photos = onChange.mock.calls[0]?.[0];
    if (!photos?.[0]) throw new Error("Added photo was not returned");
    const takenAt = photos[0].takenAt;
    if (!takenAt) throw new Error("Added photo is missing its date");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    expect(photos[0]).toMatchObject({
      src: "data:image/jpeg;base64,AAAA",
      caption: "tree",
    });
    expect(takenAt).toBe(today);

    rerender(<RecordFormPhotos photos={photos} onChange={onChange} />);
    expect(screen.getByRole("img", { name: "tree" })).toHaveAttribute(
      "src",
      "data:image/jpeg;base64,AAAA",
    );
    const formattedDate = formatDate(takenAt);
    if (!formattedDate)
      throw new Error("Added photo date could not be formatted");
    expect(screen.getByText(formattedDate)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove photo: tree" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("reports processing and locks removal until compression finishes", async () => {
    let finish!: (src: string) => void;
    compress.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    const onProcessingChange = vi.fn<(processing: boolean) => void>();
    const existing: FormPhoto = {
      src: "data:image/jpeg;base64,BBBB",
      caption: "old",
      takenAt: "2024-01-01",
    };
    render(
      <RecordFormPhotos
        photos={[existing]}
        onChange={onChange}
        onProcessingChange={onProcessingChange}
      />,
    );

    pick(jpeg("new.jpg"));

    expect(onProcessingChange).toHaveBeenLastCalledWith(true);
    expect(
      screen.getByRole("button", { name: "Remove photo: old" }),
    ).toBeDisabled();

    finish("data:image/jpeg;base64,AAAA");
    await waitFor(() =>
      expect(onProcessingChange).toHaveBeenLastCalledWith(false),
    );
    expect(
      screen.getByRole("button", { name: "Remove photo: old" }),
    ).toBeEnabled();
  });

  it("shortens long file names to the 60-character caption limit", async () => {
    compress.mockResolvedValue("data:image/jpeg;base64,AAAA");
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    render(<RecordFormPhotos photos={[]} onChange={onChange} />);

    pick(jpeg(`${"a".repeat(80)}.jpg`));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0]?.[0][0]?.caption).toBe("a".repeat(60));
  });

  it("stops at the photo limit and says why", async () => {
    compress.mockResolvedValue("data:image/jpeg;base64,AAAA");
    const existing: FormPhoto[] = Array.from(
      { length: MAX_PHOTOS - 1 },
      (_, index) => ({
        src: "/sample-photo.jpg",
        caption: `Photo ${index}`,
        takenAt: "2026-09-14",
      }),
    );
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    render(<RecordFormPhotos photos={existing} onChange={onChange} />);

    pick(jpeg("one.jpg"), jpeg("two.jpg"));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.calls[0]?.[0]).toHaveLength(MAX_PHOTOS);
    expect(screen.getByRole("alert")).toHaveTextContent(
      `up to ${MAX_PHOTOS} photos`,
    );
  });

  it("reports a photo the browser can't read", async () => {
    compress.mockRejectedValue(new Error("decode failed"));
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    render(<RecordFormPhotos photos={[]} onChange={onChange} />);

    pick(jpeg("broken.jpg"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "broken.jpg couldn't be added",
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it("removes one photo when multiple photos share a source", () => {
    const photos: FormPhoto[] = [
      {
        src: "/sample-photo.jpg",
        caption: "Front yard",
        takenAt: "2026-09-14",
      },
      {
        src: "/sample-photo.jpg",
        caption: "Planting spot",
        takenAt: "2026-09-15",
      },
    ];
    const onChange = vi.fn<(nextPhotos: FormPhoto[]) => void>();
    render(<RecordFormPhotos photos={photos} onChange={onChange} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove photo: Front yard" }),
    );

    expect(onChange).toHaveBeenCalledWith([photos[1]]);
  });

  it("on desktop, adds photos dropped on the Add photos dialog", async () => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      matches: true,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    compress.mockResolvedValue("data:image/jpeg;base64,AAAA");
    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    render(<RecordFormPhotos photos={[]} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Add photos" }));
    const dialog = await screen.findByRole("dialog", { name: "Add photos" });
    expect(
      screen.getByRole("button", { name: "browse your files" }),
    ).toBeInTheDocument();
    const file = jpeg("street view.jpg");
    fireEvent.drop(screen.getByTestId("photo-drop-zone"), {
      dataTransfer: { files: [file], types: ["Files"] },
    });

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(compress).toHaveBeenCalledWith(file);
    expect(onChange.mock.calls[0]?.[0]?.[0]).toMatchObject({
      caption: "street view",
    });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    vi.unstubAllGlobals();
  });
});

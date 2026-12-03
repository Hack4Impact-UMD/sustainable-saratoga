import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecordFormPhotos } from "@frontend/components/records/form/RecordFormPhotos.tsx";
import type { FormPhoto } from "@frontend/components/records/form/recordFormValues.ts";
import { formatDate } from "@frontend/lib/formatDate.ts";

describe("RecordFormPhotos", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("adds photos with captions and dates, then removes them", () => {
    const createObjectURL = vi.fn<() => string>(() => "blob:uploaded-photo");
    const revokeObjectURL = vi.fn<(url: string) => void>();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    const { rerender, unmount } = render(
      <RecordFormPhotos photos={[]} onChange={onChange} />,
    );
    const file = new File(["image data"], "tree.jpg", { type: "image/jpeg" });

    fireEvent.change(screen.getByTestId("photo-file-input"), {
      target: { files: [file] },
    });

    expect(createObjectURL).toHaveBeenCalledWith(file);
    const photos = onChange.mock.calls[0]?.[0];
    if (!photos?.[0]) throw new Error("Added photo was not returned");
    const takenAt = photos[0].takenAt;
    if (!takenAt) throw new Error("Added photo is missing its date");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    expect(photos[0]).toMatchObject({
      src: "blob:uploaded-photo",
      caption: "tree",
    });
    expect(takenAt).toBe(today);

    rerender(<RecordFormPhotos photos={photos} onChange={onChange} />);
    expect(screen.getByRole("img", { name: "tree" })).toHaveAttribute(
      "src",
      "blob:uploaded-photo",
    );
    expect(screen.getByText("tree")).toBeInTheDocument();
    const formattedDate = formatDate(takenAt);
    if (!formattedDate)
      throw new Error("Added photo date could not be formatted");
    expect(screen.getByText(formattedDate)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove photo: tree" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    rerender(<RecordFormPhotos photos={[]} onChange={onChange} />);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:uploaded-photo");
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it("revokes owned object URLs when the form session ends", () => {
    const createObjectURL = vi.fn<() => string>(() => "blob:session-photo");
    const revokeObjectURL = vi.fn<(url: string) => void>();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    const onChange = vi.fn<(photos: FormPhoto[]) => void>();
    const { rerender, unmount } = render(
      <RecordFormPhotos photos={[]} onChange={onChange} />,
    );
    fireEvent.change(screen.getByTestId("photo-file-input"), {
      target: {
        files: [new File(["image data"], "tree.jpg", { type: "image/jpeg" })],
      },
    });
    const photos = onChange.mock.calls[0]?.[0];
    if (!photos?.[0]) throw new Error("Added photo was not returned");

    rerender(<RecordFormPhotos photos={photos} onChange={onChange} />);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:session-photo");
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
});

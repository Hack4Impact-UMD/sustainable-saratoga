import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { treeSpecies } from "@repo/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MemberPicker,
  SpeciesPicker,
  StatusPicker,
} from "@frontend/components/records/form/RecordFormPickers.tsx";
import type {
  MemberOption,
  SpeciesChoice,
} from "@frontend/components/records/form/RecordFormPickers.tsx";
import type { RecordStatus } from "@frontend/components/records/form/recordFormValues.ts";
import { DefaultAuthState, AuthContext } from "@frontend/lib/useAuth.ts";
import type { User } from "firebase/auth";

describe("StatusPicker", () => {
  afterEach(cleanup);

  it("shows all status options and applies a selection", () => {
    const onChange = vi.fn<(status: RecordStatus) => void>();
    render(<StatusPicker id="status" value="approved" onChange={onChange} />);

    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveTextContent("Approved");

    fireEvent.click(trigger);
    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(screen.getByRole("option", { name: "Approved" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const approvedPin = screen
      .getByRole("option", { name: "Approved" })
      .querySelector("svg");
    expect(approvedPin).not.toBeNull();
    expect(approvedPin?.getAttribute("class")).not.toContain("drop-shadow");

    const planted = screen.getByRole("option", { name: "Planted" });
    fireEvent.pointerDown(planted, { pointerType: "mouse" });
    fireEvent.click(planted);
    expect(onChange).toHaveBeenCalledWith("planted");
  });

  it("closes the anchored menu with Escape", () => {
    render(
      <StatusPicker
        id="status"
        value="requested"
        onChange={vi.fn<() => void>()}
      />,
    );
    const trigger = screen.getByRole("combobox");

    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});

describe("MemberPicker", () => {
  afterEach(cleanup);

  const members: MemberOption[] = [
    { uid: "dana", name: "Dana Ruiz", role: "volunteer" },
    { uid: "leo", name: "Leo Brandt", role: "admin" },
    { uid: "priya", name: "Priya Nair", role: "volunteer" },
    { uid: "sam", name: "Sam Okafor", role: "volunteer" },
  ];

  it("searches members, marks the signed-in user, and closes on selection", () => {
    const onChange = vi.fn<(member: string | null) => void>();
    const user = {
      uid: "dana",
      displayName: "Dana Ruiz",
    } as User;

    render(
      <AuthContext.Provider
        value={{ ...DefaultAuthState, isPending: false, isAuthed: true, user }}
      >
        <MemberPicker
          id="member"
          value="dana"
          members={members}
          onChange={onChange}
        />
      </AuthContext.Provider>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Responsible member: Dana Ruiz" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Responsible member" }),
    ).toBeInTheDocument();
    const selfOption = screen.getByRole("radio", {
      name: /Dana Ruiz \(you\).*Volunteer/,
    });
    expect(selfOption).toBeChecked();
    expect(
      selfOption.closest("label")?.querySelector('svg[fill="#EEF0EC"]'),
    ).not.toBeNull();
    const selfOptionRow = selfOption.closest("label");
    expect(selfOptionRow?.querySelector(".type-error")).toHaveClass(
      "text-primary-pressed",
    );
    const selfRoleCaption = selfOptionRow?.querySelector(
      ".type-caption.text-body-muted",
    );
    expect(selfRoleCaption).toHaveTextContent("Volunteer");

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search members" }),
      {
        target: { value: "Priya" },
      },
    );
    expect(screen.getAllByRole("radio")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("radio", { name: /Priya Nair.*Volunteer/ }),
    );
    expect(onChange).toHaveBeenCalledWith("priya");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Responsible member: Dana Ruiz" }),
    );
    expect(screen.getAllByRole("radio")).toHaveLength(5);
  });

  it("can clear the member assignment", () => {
    const onChange = vi.fn<(member: string | null) => void>();
    render(
      <MemberPicker
        id="member"
        value="sam"
        members={members}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Responsible member: Sam Okafor" }),
    );
    expect(screen.getByText("No responsible member")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("radio", {
        name: /Unassigned.*No responsible member/,
      }),
    );

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("SpeciesPicker", () => {
  afterEach(cleanup);

  it("searches common and scientific names and closes after selection", () => {
    const onChange = vi.fn<(choice: SpeciesChoice | null) => void>();
    render(
      <SpeciesPicker
        id="species"
        value={{
          species: "Swamp white oak",
          scientificName: "Quercus bicolor",
        }}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Species: Swamp white oak" }),
    );
    expect(screen.getByRole("dialog", { name: "Species" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(treeSpecies.length);
    expect(
      screen.getByRole("radio", {
        name: /Swamp white oak.*Quercus bicolor/,
      }),
    ).toBeChecked();

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search species" }),
      { target: { value: "Acer saccharum" } },
    );
    expect(screen.getAllByRole("radio")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("radio", { name: /Sugar maple.*Acer saccharum/ }),
    );
    expect(onChange).toHaveBeenCalledWith({
      species: "Sugar maple",
      scientificName: "Acer saccharum",
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Species: Swamp white oak" }),
    );
    expect(screen.getAllByRole("radio")).toHaveLength(treeSpecies.length);
  });

  it("clears the selection and closes the sheet", () => {
    const onChange = vi.fn<(choice: SpeciesChoice | null) => void>();
    render(
      <SpeciesPicker
        id="species"
        value={{ species: "Ginkgo", scientificName: "Ginkgo biloba" }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Species: Ginkgo" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

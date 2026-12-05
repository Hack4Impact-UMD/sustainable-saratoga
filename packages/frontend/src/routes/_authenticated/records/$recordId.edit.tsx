import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@frontend/components/ui/button.tsx";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@frontend/components/ui/field.tsx";
import { Input } from "@frontend/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@frontend/components/ui/select.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import type { UpdateTreeRecordInput } from "@repo/common";
import { RecordSection } from "@frontend/components/records/RecordSection.tsx";
import { fieldGuidance as g } from "@frontend/components/records/fieldGuidance.ts";

export const Route = createFileRoute("/_authenticated/records/$recordId/edit")({
  component: EditRecordPage,
});

type FormData = {
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  status: "requested" | "possible" | "approved" | "planted";
  species: string;
  scientificName: string;
  cultivar: string;
  responsibleMemberUid: string;
  ownership: string;
  locationDescription: string;
  exposure: string;
  wireConflict: string;
  treeLawnRowSpace: string;
  ifNotInRow: string;
  preparationRequired: string;
  notes: string;
  treeHost: string;
  propertyOwner: string;
  email: string;
  phone: string;
  event: string;
  eventYear: string;
  plantingDate: string;
  plantedBy: string;
};

function EditRecordPage() {
  const navigate = useNavigate();
  const { recordId } = Route.useParams();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<FormData>>({});
  const [isHydrated, setIsHydrated] = useState(false);

  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));

  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());

  const updateRecordMutation = useMutation({
    ...trpc.records.update.mutationOptions(),
    onSuccess: () => {
      void navigate({
        to: "/records/$recordId",
        params: { recordId },
      });
    },
  });

  useEffect(() => {
    if (recordQuery.data && !isHydrated) {
      const record = recordQuery.data;
      setFormData({
        address: record.address,
        city: record.city,
        state: record.state,
        zip: record.zip || "",
        lat: record.lat,
        lng: record.lng,
        status: record.status,
        species: record.species || "",
        scientificName: record.scientificName || "",
        cultivar: record.cultivar || "",
        responsibleMemberUid: record.responsibleMemberUid || "",
        ownership: record.location?.ownership || "",
        locationDescription: record.location?.description || "",
        exposure: record.siteAssessment?.exposure || "",
        wireConflict: record.siteAssessment?.wireConflict || "",
        treeLawnRowSpace: record.siteAssessment?.treeLawnRowSpace || "",
        ifNotInRow: record.siteAssessment?.ifNotInRow || "",
        preparationRequired: record.siteAssessment?.preparationRequired || "",
        notes: record.siteAssessment?.nextSteps || "",
        treeHost: record.contacts?.treeHost || "",
        propertyOwner: record.contacts?.propertyOwner || "",
        email: record.contacts?.email || "",
        phone: record.contacts?.phone || "",
        event: record.eventPlantingDetails?.event || "",
        eventYear: record.eventPlantingDetails?.year?.toString() || "",
        plantingDate: record.eventPlantingDetails?.plantingDate || "",
        plantedBy: record.eventPlantingDetails?.plantedBy || "",
      });
      setIsHydrated(true);
    }
  }, [recordQuery.data, isHydrated]);

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => {
      // Handle numeric fields
      if (field === "lat" || field === "lng") {
        const numValue = parseFloat(value);
        return { ...prev, [field]: isNaN(numValue) ? undefined : numValue };
      }
      return { ...prev, [field]: value };
    });
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    // Clear submission error on edit
    if (submissionError) {
      setSubmissionError(null);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.address?.trim()) {
      newErrors.address = "Address is required";
    }
    if (!formData.city?.trim()) {
      newErrors.city = "City is required";
    }
    if (!formData.state?.trim()) {
      newErrors.state = "State is required";
    }
    if (formData.lat === undefined || isNaN(formData.lat)) {
      newErrors.lat = "Latitude is required";
    }
    if (formData.lng === undefined || isNaN(formData.lng)) {
      newErrors.lng = "Longitude is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    // After validation, these fields are guaranteed to be defined
    const address = formData.address as string;
    const city = formData.city as string;
    const state = formData.state as string;
    const lat = formData.lat as number;
    const lng = formData.lng as number;

    const input: UpdateTreeRecordInput = {
      id: recordId,
      changes: {
        address,
        city,
        state,
        zip: formData.zip || null,
        lat,
        lng,
        status: formData.status,
        species: formData.species || null,
        scientificName: formData.scientificName || null,
        cultivar: formData.cultivar || null,
        responsibleMemberUid: formData.responsibleMemberUid || null,
        location: {
          ownership: formData.ownership || null,
          description: formData.locationDescription || null,
        },
        siteAssessment: {
          exposure: formData.exposure || null,
          wireConflict: formData.wireConflict || null,
          treeLawnRowSpace: formData.treeLawnRowSpace || null,
          ifNotInRow: formData.ifNotInRow || null,
          preparationRequired: formData.preparationRequired || null,
          nextSteps: formData.notes || null,
        },
        contacts: {
          treeHost: formData.treeHost || null,
          propertyOwner: formData.propertyOwner || null,
          email: formData.email || null,
          phone: formData.phone || null,
        },
        eventPlantingDetails: {
          event: formData.event || null,
          year: formData.eventYear ? parseInt(formData.eventYear, 10) : null,
          plantingDate: formData.plantingDate || null,
          plantedBy: formData.plantedBy || null,
        },
      },
    };

    try {
      await updateRecordMutation.mutateAsync(input);
    } catch (error) {
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Failed to update record. Please try again.",
      );
    }
  };

  if (recordQuery.isPending) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
        <div className="flex items-center justify-center p-8">
          <p className="type-body text-body-muted">Loading...</p>
        </div>
      </main>
    );
  }

  if (recordQuery.isError || !recordQuery.data) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
        <div className="flex items-center justify-center p-8">
          <p role="alert" className="type-body text-body">
            Record not found.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      <div className="sticky top-0 z-20 grid h-14 grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-divider bg-surface px-4">
        <button
          type="button"
          onClick={() =>
            navigate({ to: "/records/$recordId", params: { recordId } })
          }
          className="type-body-strong inline-flex items-center gap-1 text-heading"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          Cancel
        </button>
        <p className="type-body-strong text-center font-display text-heading">
          Edit Record
        </p>
        <div className="w-16" />
      </div>

      <form onSubmit={handleSubmit}>
        {submissionError && (
          <div className="mx-4 mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-3">
            <p role="alert" className="type-body text-destructive">
              {submissionError}
            </p>
          </div>
        )}

        <RecordSection title="Location">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="address">Address</FieldLabel>
              <FieldDescription>{g.address}</FieldDescription>
              <Input
                id="address"
                value={formData.address || ""}
                onChange={(e) => handleInputChange("address", e.target.value)}
                aria-invalid={!!errors.address}
              />
              <FieldError>{errors.address}</FieldError>
            </Field>

            <Field>
              <FieldLabel htmlFor="city">City</FieldLabel>
              <Input
                id="city"
                value={formData.city || ""}
                onChange={(e) => handleInputChange("city", e.target.value)}
                aria-invalid={!!errors.city}
              />
              <FieldError>{errors.city}</FieldError>
            </Field>

            <Field>
              <FieldLabel htmlFor="state">State</FieldLabel>
              <Input
                id="state"
                value={formData.state || ""}
                onChange={(e) => handleInputChange("state", e.target.value)}
                aria-invalid={!!errors.state}
              />
              <FieldError>{errors.state}</FieldError>
            </Field>

            <Field>
              <FieldLabel htmlFor="zip">ZIP Code</FieldLabel>
              <Input
                id="zip"
                value={formData.zip || ""}
                onChange={(e) => handleInputChange("zip", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="lat">Latitude</FieldLabel>
              <Input
                id="lat"
                type="number"
                step="any"
                value={formData.lat?.toString() || ""}
                onChange={(e) => handleInputChange("lat", e.target.value)}
                aria-invalid={!!errors.lat}
              />
              <FieldError>{errors.lat}</FieldError>
            </Field>

            <Field>
              <FieldLabel htmlFor="lng">Longitude</FieldLabel>
              <Input
                id="lng"
                type="number"
                step="any"
                value={formData.lng?.toString() || ""}
                onChange={(e) => handleInputChange("lng", e.target.value)}
                aria-invalid={!!errors.lng}
              />
              <FieldError>{errors.lng}</FieldError>
            </Field>

            <Field>
              <FieldLabel htmlFor="ownership">DPW or private</FieldLabel>
              <FieldDescription>{g.ownership}</FieldDescription>
              <Input
                id="ownership"
                value={formData.ownership || ""}
                onChange={(e) => handleInputChange("ownership", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="locationDescription">
                Location description & landmarks
              </FieldLabel>
              <FieldDescription>{g.locationDescription}</FieldDescription>
              <Input
                id="locationDescription"
                value={formData.locationDescription || ""}
                onChange={(e) =>
                  handleInputChange("locationDescription", e.target.value)
                }
              />
            </Field>
          </FieldGroup>
        </RecordSection>

        <RecordSection title="Contacts">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="treeHost">Tree host</FieldLabel>
              <FieldDescription>{g.treeHost}</FieldDescription>
              <Input
                id="treeHost"
                value={formData.treeHost || ""}
                onChange={(e) => handleInputChange("treeHost", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="propertyOwner">Property owner</FieldLabel>
              <FieldDescription>{g.propertyOwner}</FieldDescription>
              <Input
                id="propertyOwner"
                value={formData.propertyOwner || ""}
                onChange={(e) =>
                  handleInputChange("propertyOwner", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <FieldDescription>{g.email}</FieldDescription>
              <Input
                id="email"
                type="email"
                value={formData.email || ""}
                onChange={(e) => handleInputChange("email", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="phone">Phone</FieldLabel>
              <FieldDescription>{g.phone}</FieldDescription>
              <Input
                id="phone"
                type="tel"
                value={formData.phone || ""}
                onChange={(e) => handleInputChange("phone", e.target.value)}
              />
            </Field>
          </FieldGroup>
        </RecordSection>

        <RecordSection title="Site assessment">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="treeLawnRowSpace">
                Tree lawn / ROW space
              </FieldLabel>
              <FieldDescription>{g.treeLawnRowSpace}</FieldDescription>
              <Input
                id="treeLawnRowSpace"
                value={formData.treeLawnRowSpace || ""}
                onChange={(e) =>
                  handleInputChange("treeLawnRowSpace", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="ifNotInRow">If not in ROW</FieldLabel>
              <FieldDescription>{g.ifNotInRow}</FieldDescription>
              <Input
                id="ifNotInRow"
                value={formData.ifNotInRow || ""}
                onChange={(e) =>
                  handleInputChange("ifNotInRow", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="exposure">Exposure</FieldLabel>
              <FieldDescription>{g.exposure}</FieldDescription>
              <Input
                id="exposure"
                value={formData.exposure || ""}
                onChange={(e) => handleInputChange("exposure", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="wireConflict">Wire conflict</FieldLabel>
              <FieldDescription>{g.wireConflict}</FieldDescription>
              <Input
                id="wireConflict"
                value={formData.wireConflict || ""}
                onChange={(e) =>
                  handleInputChange("wireConflict", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="preparationRequired">
                Preparation required
              </FieldLabel>
              <FieldDescription>{g.preparationRequired}</FieldDescription>
              <Input
                id="preparationRequired"
                value={formData.preparationRequired || ""}
                onChange={(e) =>
                  handleInputChange("preparationRequired", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="notes">
                Next steps / general notes
              </FieldLabel>
              <FieldDescription>{g.notes}</FieldDescription>
              <Input
                id="notes"
                value={formData.notes || ""}
                onChange={(e) => handleInputChange("notes", e.target.value)}
              />
            </Field>
          </FieldGroup>
        </RecordSection>

        <RecordSection title="Tree details">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="species">Species</FieldLabel>
              <FieldDescription>{g.species}</FieldDescription>
              <Input
                id="species"
                value={formData.species || ""}
                onChange={(e) => handleInputChange("species", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="scientificName">Scientific name</FieldLabel>
              <Input
                id="scientificName"
                value={formData.scientificName || ""}
                onChange={(e) =>
                  handleInputChange("scientificName", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="cultivar">Cultivar</FieldLabel>
              <FieldDescription>{g.cultivar}</FieldDescription>
              <Input
                id="cultivar"
                value={formData.cultivar || ""}
                onChange={(e) => handleInputChange("cultivar", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="responsibleMemberUid">
                Responsible member
              </FieldLabel>
              <Select
                value={formData.responsibleMemberUid || undefined}
                onValueChange={(value) =>
                  handleInputChange("responsibleMemberUid", value ?? "")
                }
              >
                <SelectTrigger id="responsibleMemberUid">
                  <SelectValue placeholder="Select a member" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {activeMembersQuery.data?.map((member) => (
                      <SelectItem key={member.uid} value={member.uid}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="status">Status</FieldLabel>
              <Select
                value={formData.status}
                onValueChange={(value) =>
                  handleInputChange(
                    "status",
                    value as "requested" | "possible" | "approved" | "planted",
                  )
                }
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {recordQuery.data?.origin === "requested" && (
                      <SelectItem value="requested">Requested</SelectItem>
                    )}
                    {recordQuery.data?.origin === "possible" && (
                      <SelectItem value="possible">Possible</SelectItem>
                    )}
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="planted">Planted</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        </RecordSection>

        <RecordSection title="Event & planting details">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="event">Event</FieldLabel>
              <FieldDescription>{g.event}</FieldDescription>
              <Input
                id="event"
                value={formData.event || ""}
                onChange={(e) => handleInputChange("event", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="eventYear">Event Year</FieldLabel>
              <FieldDescription>{g.eventYear}</FieldDescription>
              <Input
                id="eventYear"
                type="number"
                value={formData.eventYear || ""}
                onChange={(e) => handleInputChange("eventYear", e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="plantingDate">Planting date</FieldLabel>
              <FieldDescription>{g.plantingDate}</FieldDescription>
              <Input
                id="plantingDate"
                type="date"
                value={formData.plantingDate || ""}
                onChange={(e) =>
                  handleInputChange("plantingDate", e.target.value)
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="plantedBy">Planted by</FieldLabel>
              <FieldDescription>{g.plantedBy}</FieldDescription>
              <Input
                id="plantedBy"
                value={formData.plantedBy || ""}
                onChange={(e) => handleInputChange("plantedBy", e.target.value)}
              />
            </Field>
          </FieldGroup>
        </RecordSection>

        <div className="sticky bottom-0 flex gap-2 border-t border-divider bg-surface p-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() =>
              navigate({ to: "/records/$recordId", params: { recordId } })
            }
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={updateRecordMutation.isPending}
          >
            {updateRecordMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </main>
  );
}

import type { SavedTreeRecord, TreeRecord } from "@repo/common";

/**
 * Transforms a SavedTreeRecord from the backend to a TreeRecord for the UI.
 * The UI expects a "responsible" name string, but the backend provides
 * "responsibleMemberUid". This function fills in the responsible name
 * when a member lookup is provided.
 */
export function toTreeRecord(
  saved: SavedTreeRecord,
  memberName: string | null = null,
): TreeRecord {
  const base = {
    id: saved.id,
    address: saved.address,
    city: saved.city,
    state: saved.state,
    zip: saved.zip ?? null,
    treeNumber: saved.treeNumber,
    treeCount: saved.treeCount,
    species: saved.species ?? null,
    scientificName: saved.scientificName ?? null,
    cultivar: saved.cultivar ?? null,
    responsible: memberName,
    lat: saved.lat,
    lng: saved.lng,
    latestPhotoDate:
      saved.photos.length > 0
        ? ([...saved.photos].sort((a, b) =>
            b.takenAt.localeCompare(a.takenAt),
          )[0]?.takenAt ?? null)
        : null,
    location: {
      ownership: saved.location?.ownership ?? null,
      description: saved.location?.description ?? null,
    },
    siteAssessment: {
      energyDirection: saved.siteAssessment?.exposure ?? null,
      wireConflict: saved.siteAssessment?.wireConflict ?? null,
      treeLawnRowSpace: saved.siteAssessment?.treeLawnRowSpace ?? null,
      ifNotInRow: saved.siteAssessment?.ifNotInRow ?? null,
      overheadUtilities: null,
      undergroundUtilities: null,
      crown: null,
      preparationRequired: saved.siteAssessment?.preparationRequired ?? null,
      notes: saved.siteAssessment?.nextSteps ?? null,
    },
    plantingPreparation: {
      spotFlagged: saved.plantingPreparation?.spotFlagged ?? null,
      readyToPlant: saved.plantingPreparation?.readyToPlant ?? null,
      comingSoonSign: saved.plantingPreparation?.comingSoonSign ?? null,
      utilityMarked: saved.plantingPreparation?.utilityMarked ?? null,
      roots: saved.plantingPreparation?.roots ?? null,
      needToPlant: saved.plantingPreparation?.needToPlant ?? null,
      notes: saved.plantingPreparation?.notes ?? null,
    },
    healthChecks: [],
    photos: saved.photos,
    contacts: {
      treeHost: saved.contacts?.treeHost ?? null,
      propertyOwner: saved.contacts?.propertyOwner ?? null,
      email: saved.contacts?.email ?? null,
      phone: saved.contacts?.phone ?? null,
    },
    eventPlantingDetails: {
      event: saved.eventPlantingDetails?.event ?? null,
      year: saved.eventPlantingDetails?.year ?? null,
      treeTogaNumber: saved.eventPlantingDetails?.treeTogaNumber ?? null,
      plantingDate: saved.eventPlantingDetails?.plantingDate ?? null,
      yearPlanted: saved.eventPlantingDetails?.yearPlanted ?? null,
      plantedBy: saved.eventPlantingDetails?.plantedBy ?? null,
    },
    recordInformation: saved.recordInformation,
  };

  // The TreeRecord type requires origin and status to match via discriminated union
  return {
    ...base,
    origin: saved.origin,
    status: saved.status,
  } as TreeRecord;
}

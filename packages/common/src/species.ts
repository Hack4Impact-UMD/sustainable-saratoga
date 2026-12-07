export interface TreeSpecies {
  species: string;
  scientificName: string;
}

/** Species Sustainable Saratoga plants, named as in its Fulcrum records. */
export const treeSpecies: readonly TreeSpecies[] = [
  { species: "American beech", scientificName: "Fagus grandifolia" },
  { species: "American elm", scientificName: "Ulmus americana" },
  { species: "American sycamore", scientificName: "Platanus occidentalis" },
  { species: "Basswood", scientificName: "Tilia americana" },
  { species: "Black tupelo", scientificName: "Nyssa sylvatica" },
  { species: "Callery pear", scientificName: "Pyrus calleryana" },
  { species: "Chestnut oak", scientificName: "Quercus montana" },
  { species: "Chinkapin oak", scientificName: "Quercus muehlenbergii" },
  { species: "Crabapple", scientificName: "Malus spp." },
  { species: "Eastern redbud", scientificName: "Cercis canadensis" },
  { species: "Freeman maple", scientificName: "Acer × freemanii" },
  { species: "Ginkgo", scientificName: "Ginkgo biloba" },
  { species: "Hackberry", scientificName: "Celtis occidentalis" },
  { species: "Honeylocust", scientificName: "Gleditsia triacanthos" },
  { species: "Kentucky coffeetree", scientificName: "Gymnocladus dioicus" },
  { species: "Littleleaf linden", scientificName: "Tilia cordata" },
  { species: "London plane tree", scientificName: "Platanus × acerifolia" },
  { species: "Northern catalpa", scientificName: "Catalpa speciosa" },
  { species: "Northern red oak", scientificName: "Quercus rubra" },
  { species: "Ohio buckeye", scientificName: "Aesculus glabra" },
  { species: "Pin oak", scientificName: "Quercus palustris" },
  { species: "Red horsechestnut", scientificName: "Aesculus × carnea" },
  { species: "Red maple", scientificName: "Acer rubrum" },
  { species: "River birch", scientificName: "Betula nigra" },
  { species: "Scarlet oak", scientificName: "Quercus coccinea" },
  { species: "Serviceberry", scientificName: "Amelanchier canadensis" },
  { species: "Shagbark hickory", scientificName: "Carya ovata" },
  { species: "Sugar maple", scientificName: "Acer saccharum" },
  { species: "Swamp white oak", scientificName: "Quercus bicolor" },
  { species: "Sweetgum", scientificName: "Liquidambar styraciflua" },
  { species: "Tulip", scientificName: "Liriodendron tulipifera" },
  { species: "White oak", scientificName: "Quercus alba" },
  { species: "Yellow buckeye", scientificName: "Aesculus flava" },
  { species: "Yellowwood", scientificName: "Cladrastis kentukea" },
];

/** The listed species with this name, ignoring case. */
export function findTreeSpecies(name: string | null): TreeSpecies | undefined {
  const key = name?.trim().toLowerCase();
  return key
    ? treeSpecies.find((s) => s.species.toLowerCase() === key)
    : undefined;
}

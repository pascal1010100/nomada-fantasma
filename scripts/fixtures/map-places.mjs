// Only for local browser QA. Never imported by the application.
export const mapPlaces = [
  { id: "qa-wifi", name: "QA Cafe", category: "wifi", lat: 14.6907, lng: -91.2025, town_slug: "san-pedro", is_active: true },
  { id: "qa-cowork", name: "QA Cowork", category: "cowork", lat: 14.695, lng: -91.210, town_slug: "san-pedro", is_active: true },
  { id: "qa-dock", name: "QA Dock", category: "puerto", lat: 14.685, lng: -91.195, town_slug: "san-pedro", is_active: true },
];
export const inactiveMapPlace = {
  id: "qa-inactive", name: "QA Hidden Place", category: "wifi",
  lat: 14.688, lng: -91.207, town_slug: "san-pedro", is_active: false,
};

export interface MapConfig {
  tileUrl: string;
  tileAttribution: string;
  defaultLatitude: number;
  defaultLongitude: number;
  defaultZoom: number;
  minZoom: number;
  maxZoom: number;
  geocodingProvider: 'none' | 'geoapify' | 'nominatim';
  geoapifyApiKey: string;
  nominatimBaseUrl: string;
  nominatimEmail: string;
}

export const mapConfig: MapConfig = {
  // Default: OpenStreetMap standard tiles (open data). Usage policy: https://operations.osmfoundation.org/policies/tiles/
  // For production/high traffic, use a paid/managed OSM-compatible provider and set tileUrl/attribution via env.
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  // Tunisia center
  defaultLatitude: 33.8869,
  defaultLongitude: 9.5375,
  defaultZoom: 7,
  minZoom: 6,
  maxZoom: 19,
  // Geocoding is opt-in. 'none' = manual location selection only (safe default).
  // 'geoapify' requires a key (set in environment/local config; do not commit secrets).
  // 'nominatim' is allowed only for self-hosted/compliant endpoints; do NOT point to public endpoint for production autocomplete.
  geocodingProvider: 'none',
  geoapifyApiKey: '',
  nominatimBaseUrl: '',
  nominatimEmail: '',
};

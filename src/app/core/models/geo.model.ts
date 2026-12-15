export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface NearbyProperty {
  property: import('./property.model').Property;
  distanceMeters: number;
}

export type NearbySortOrder = 'nearest' | 'price-ascending' | 'price-descending';

import { GeoPoint } from './geo.model';

export type NearbyPlaceCategory = 'shopping' | 'transportation' | 'education' | 'healthcare' | 'leisure';

export interface NearbyPlace extends GeoPoint {
  id: string;
  name: string;
  category: NearbyPlaceCategory;
  kind: string;
}

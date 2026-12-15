import { Injectable } from '@angular/core';
import { GeoPoint, NearbyProperty, NearbySortOrder } from '../models/geo.model';

@Injectable({ providedIn: 'root' })
export class GeoUtilsService {
  private readonly earthRadiusMeters = 6_371_000;

  calculateDistance(
    latitude1: number,
    longitude1: number,
    latitude2: number,
    longitude2: number,
  ): number {
    const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
    const latitudeDelta = toRadians(latitude2 - latitude1);
    const longitudeDelta = toRadians(longitude2 - longitude1);
    const haversine =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(toRadians(latitude1)) *
        Math.cos(toRadians(latitude2)) *
        Math.sin(longitudeDelta / 2) ** 2;

    return 2 * this.earthRadiusMeters * Math.asin(Math.sqrt(Math.min(1, haversine)));
  }

  isWithinRadius(first: GeoPoint, second: GeoPoint, radiusMeters: number): boolean {
    return (
      Number.isFinite(radiusMeters) &&
      radiusMeters >= 0 &&
      this.calculateDistance(first.latitude, first.longitude, second.latitude, second.longitude) <=
        radiusMeters
    );
  }

  sortByDistance(nearby: NearbyProperty[], order: NearbySortOrder = 'nearest'): NearbyProperty[] {
    return [...nearby].sort((first, second) => {
      if (order === 'price-ascending') return first.property.price - second.property.price;
      if (order === 'price-descending') return second.property.price - first.property.price;
      return first.distanceMeters - second.distanceMeters;
    });
  }
}

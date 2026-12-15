import { Injectable } from '@angular/core';
import { map, Observable, of, switchMap } from 'rxjs';
import { GeoPoint, NearbyProperty, NearbySortOrder } from '../../../core/models/geo.model';
import { Property } from '../../../core/models/property.model';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';
import { PropertyService } from './property.service';

@Injectable({ providedIn: 'root' })
export class NearbyPropertiesService {
  constructor(
    private readonly propertyService: PropertyService,
    private readonly geoUtils: GeoUtilsService,
  ) {}

  getNearbyProperties(propertyId: string, radiusMeters: number): Observable<NearbyProperty[]> {
    return this.getNearbyPropertiesByPropertyId(propertyId, radiusMeters);
  }

  getNearbyPropertiesByPropertyId(
    propertyId: string,
    radiusMeters: number,
    sortOrder: NearbySortOrder = 'nearest',
  ): Observable<NearbyProperty[]> {
    return this.propertyService
      .getPropertyById(propertyId)
      .pipe(
        switchMap((property) =>
          property
            ? this.propertyService
                .getProperties()
                .pipe(
                  map((properties) =>
                    this.findNearby(
                      { latitude: property.latitude, longitude: property.longitude },
                      radiusMeters,
                      property.id,
                      sortOrder,
                      properties,
                    ),
                  ),
                )
            : of([]),
        ),
      );
  }

  getNearbyPropertiesByLocation(
    location: GeoPoint,
    radiusMeters: number,
    sortOrder: NearbySortOrder = 'nearest',
  ): Observable<NearbyProperty[]> {
    return this.propertyService
      .getProperties()
      .pipe(
        map((properties) =>
          this.findNearby(location, radiusMeters, undefined, sortOrder, properties),
        ),
      );
  }

  private findNearby(
    location: GeoPoint,
    radiusMeters: number,
    excludeId?: string,
    sortOrder: NearbySortOrder = 'nearest',
    properties?: Property[],
  ): NearbyProperty[] {
    if (!Number.isFinite(radiusMeters) || radiusMeters < 0) return [];

    return this.geoUtils.sortByDistance(
      (properties ?? [])
        .filter((property) => property.id !== excludeId)
        .map((property) => ({
          property,
          distanceMeters: this.geoUtils.calculateDistance(
            location.latitude,
            location.longitude,
            property.latitude,
            property.longitude,
          ),
        }))
        .filter(({ distanceMeters }) => distanceMeters <= radiusMeters),
      sortOrder,
    );
  }
}

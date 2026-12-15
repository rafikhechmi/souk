import { Injectable } from '@angular/core';
import { map, Observable, of } from 'rxjs';
import {
  Property,
  PropertyBounds,
  PropertyFilters,
  PropertyLocation,
  SearchResult,
} from '../../../core/models/property.model';
import { MOCK_PROPERTIES } from '../../../data/mock-properties';

@Injectable({ providedIn: 'root' })
export class PropertyService {
  getProperties(): Observable<Property[]> {
    return of(MOCK_PROPERTIES);
  }

  getPropertyById(id: string): Observable<Property | undefined> {
    return of(MOCK_PROPERTIES.find((property) => property.id === id));
  }

  searchProperties(filters: PropertyFilters, bounds?: PropertyBounds): Observable<SearchResult> {
    const properties = MOCK_PROPERTIES.filter((property) => {
      if (filters.transactionType && property.transactionType !== filters.transactionType)
        return false;
      if (filters.governorate && property.governorate !== filters.governorate) return false;
      if (filters.delegation && property.delegation !== filters.delegation) return false;
      if (filters.propertyType && property.propertyType !== filters.propertyType) return false;
      if (filters.minPrice !== null && property.price < filters.minPrice) return false;
      if (filters.maxPrice !== null && property.price > filters.maxPrice) return false;
      if (filters.bedrooms !== null && property.bedrooms < filters.bedrooms) return false;
      if (filters.furnished && !property.furnished) return false;
      if (filters.parking && !property.parking) return false;
      if (
        bounds &&
        (property.latitude < bounds.south ||
          property.latitude > bounds.north ||
          property.longitude < bounds.west ||
          property.longitude > bounds.east)
      ) {
        return false;
      }

      return true;
    }).sort((first, second) => Number(second.featured) - Number(first.featured));

    return of({ properties, total: properties.length });
  }

  getPropertiesByBounds(bounds: PropertyBounds): Observable<Property[]> {
    return this.getProperties().pipe(
      map((properties) =>
        properties.filter(
          (property) =>
            property.latitude >= bounds.south &&
            property.latitude <= bounds.north &&
            property.longitude >= bounds.west &&
            property.longitude <= bounds.east,
        ),
      ),
    );
  }

  getFeaturedProperties(): Observable<Property[]> {
    return of(MOCK_PROPERTIES.filter((property) => property.featured));
  }

  getLocations(): Observable<PropertyLocation[]> {
    const locations = new Map<string, Set<string>>();
    for (const property of MOCK_PROPERTIES) {
      const delegations = locations.get(property.governorate) ?? new Set<string>();
      delegations.add(property.delegation);
      locations.set(property.governorate, delegations);
    }

    return of(
      [...locations.entries()]
        .sort(([first], [second]) => first.localeCompare(second, 'fr'))
        .map(([governorate, delegations]) => ({
          governorate,
          delegations: [...delegations].sort((first, second) => first.localeCompare(second, 'fr')),
        })),
    );
  }
}

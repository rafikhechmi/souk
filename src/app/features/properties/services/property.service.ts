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
import { AuthService } from '../../../core/services/auth.service';

@Injectable({ providedIn: 'root' })
export class PropertyService {
  private readonly storageKey = 'darna.mock.properties';

  constructor(private readonly authService: AuthService) {}

  getProperties(): Observable<Property[]> {
    return of([...MOCK_PROPERTIES, ...this.readCreatedProperties()]);
  }

  getPropertyById(id: string): Observable<Property | undefined> {
    return this.getProperties().pipe(
      map((properties) => properties.find((property) => property.id === id)),
    );
  }

  getMyProperties(): Observable<Property[]> {
    const user = this.authService.getCurrentUser();
    return this.getProperties().pipe(
      map((properties) =>
        user ? properties.filter((property) => property.ownerId === user.id) : [],
      ),
    );
  }

  saveProperty(property: Property): Observable<Property> {
    const user = this.authService.getCurrentUser();
    if (!user) throw new Error('Connectez-vous pour gérer une annonce.');
    const created = this.readCreatedProperties();
    const existing = created.find((item) => item.id === property.id);
    if (existing && existing.ownerId !== user.id) {
      throw new Error('Vous ne pouvez pas modifier cette annonce.');
    }
    if (property.ownerId !== user.id) {
      throw new Error('Vous ne pouvez pas publier une annonce pour un autre compte.');
    }
    const next = existing
      ? created.map((item) => (item.id === property.id ? property : item))
      : [...created, property];
    this.writeCreatedProperties(next);
    return of(property);
  }

  deleteOwnedProperty(id: string): Observable<void> {
    const user = this.authService.getCurrentUser();
    const created = this.readCreatedProperties();
    const property = created.find((item) => item.id === id);
    if (!user || !property || property.ownerId !== user.id) {
      throw new Error('Vous ne pouvez pas supprimer cette annonce.');
    }
    this.writeCreatedProperties(created.filter((item) => item.id !== id));
    return of(void 0);
  }

  updateOwnedProperty(id: string, update: (property: Property) => Property): Observable<Property> {
    const user = this.authService.getCurrentUser();
    const created = this.readCreatedProperties();
    const property = created.find((item) => item.id === id);
    if (!user || !property || property.ownerId !== user.id) {
      throw new Error('Vous ne pouvez pas modifier cette annonce.');
    }
    const updated = update(property);
    this.writeCreatedProperties(created.map((item) => (item.id === id ? updated : item)));
    return of(updated);
  }

  searchProperties(filters: PropertyFilters, bounds?: PropertyBounds): Observable<SearchResult> {
    const properties = [...MOCK_PROPERTIES, ...this.readCreatedProperties()]
      .filter((property) => {
        if (property.status && property.status !== 'PUBLISHED') return false;
        if (filters.transactionType && property.transactionType !== filters.transactionType)
          return false;
        if (filters.governorate && !this.matchesLocation(property.governorate, filters.governorate))
          return false;
        if (filters.delegation && !this.matchesLocation(property.delegation, filters.delegation))
          return false;
        if (filters.propertyType && property.propertyType !== filters.propertyType) return false;
        if (filters.minPrice !== null && property.price < filters.minPrice) return false;
        if (filters.maxPrice !== null && property.price > filters.maxPrice) return false;
        if (filters.bedrooms !== null && property.bedrooms < filters.bedrooms) return false;
        if (filters.maxBedrooms != null && property.bedrooms > filters.maxBedrooms) return false;
        if (filters.bathrooms != null && property.bathrooms < filters.bathrooms) return false;
        if (filters.minSurface != null && property.surface < filters.minSurface) return false;
        if (filters.maxSurface != null && property.surface > filters.maxSurface) return false;
        if (filters.furnished && !property.furnished) return false;
        if (filters.parking && !property.parking) return false;
        if (filters.petsAllowed && !property.petsAllowed) return false;
        if (filters.garden && !property.garden) return false;
        if (filters.balcony && !property.balcony) return false;
        if (filters.airConditioning && !property.airConditioning) return false;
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
      })
      .sort((first, second) => Number(second.featured) - Number(first.featured));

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
    return this.getProperties().pipe(
      map((properties) =>
        properties.filter(
          (property) => property.featured && (!property.status || property.status === 'PUBLISHED'),
        ),
      ),
    );
  }

  getLocations(): Observable<PropertyLocation[]> {
    const locations = new Map<string, Set<string>>();
    for (const property of [...MOCK_PROPERTIES, ...this.readCreatedProperties()]) {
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

  private readCreatedProperties(): Property[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      return Array.isArray(parsed)
        ? parsed.filter(
            (item): item is Property =>
              !!item &&
              typeof item === 'object' &&
              typeof (item as Property).id === 'string' &&
              typeof (item as Property).ownerId === 'string',
          )
        : [];
    } catch {
      return [];
    }
  }

  private matchesLocation(value: string, query: string): boolean {
    const normalize = (location: string) =>
      location
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('fr')
        .trim();
    const normalizedValue = normalize(value);
    const normalizedQuery = normalize(query);
    return normalizedValue.includes(normalizedQuery) || normalizedQuery.includes(normalizedValue);
  }

  private writeCreatedProperties(properties: Property[]): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, JSON.stringify(properties));
    }
  }
}

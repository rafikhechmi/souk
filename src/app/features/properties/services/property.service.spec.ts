import { describe, expect, it } from 'vitest';
import { PropertyFilters } from '../../../core/models/property.model';
import { PropertyService } from './property.service';

describe('PropertyService', () => {
  const service = new PropertyService();
  const filters: PropertyFilters = {
    transactionType: '',
    governorate: '',
    delegation: '',
    propertyType: '',
    minPrice: null,
    maxPrice: null,
    bedrooms: null,
    furnished: false,
    parking: false,
  };

  it('filters properties by governorate, transaction and price', () => {
    let resultLength = 0;
    let firstId = '';

    service
      .searchProperties({
        ...filters,
        transactionType: 'rent',
        governorate: 'Tunis',
        propertyType: 'apartment',
        minPrice: 1000,
        maxPrice: 3000,
      })
      .subscribe((result) => {
        resultLength = result.total;
        firstId = result.properties[0]?.id ?? '';
      });

    expect(resultLength).toBe(1);
    expect(firstId).toBe('dar-001');
  });

  it('matches typed governorate and partial delegation names', () => {
    let resultIds: string[] = [];

    service
      .searchProperties({ ...filters, governorate: 'ben arous', delegation: 'Morn' })
      .subscribe((result) => {
        resultIds = result.properties.map((property) => property.id);
      });

    expect(resultIds).toContain('dar-007');
    expect(resultIds).not.toContain('dar-006');
  });

  it('returns only properties inside the requested map bounds', () => {
    let resultIds: string[] = [];

    service
      .searchProperties(filters, { south: 36.7, west: 10.1, north: 36.9, east: 10.3 })
      .subscribe((result) => {
        resultIds = result.properties.map((property) => property.id);
      });

    expect(resultIds).toContain('dar-001');
    expect(resultIds).not.toContain('dar-009');
  });

  it('filters rentals by extended amenity and surface filters', () => {
    let resultIds: string[] = [];

    service
      .searchProperties({
        ...filters,
        transactionType: 'rent',
        minSurface: 100,
        petsAllowed: true,
        airConditioning: true,
      })
      .subscribe((result) => {
        resultIds = result.properties.map((property) => property.id);
      });

    expect(resultIds).toEqual(['dar-001']);
  });
});

import { describe, expect, it } from 'vitest';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';
import { PropertyService } from './property.service';
import { NearbyPropertiesService } from './nearby-properties.service';

describe('NearbyPropertiesService', () => {
  const service = new NearbyPropertiesService(new PropertyService(), new GeoUtilsService());

  it('finds and distance-sorts properties in the radius, excluding the selected property', () => {
    let result: string[] = [];
    service.getNearbyPropertiesByPropertyId('dar-001', 10_000).subscribe((nearby) => {
      result = nearby.map(({ property }) => property.id);
    });

    expect(result).not.toContain('dar-001');
    expect(result).toContain('dar-002');
    expect(result[0]).toBe('dar-016');
  });

  it('returns no results for invalid radius or an unknown property', () => {
    let invalidRadiusCount = -1;
    let missingPropertyCount = -1;
    service
      .getNearbyPropertiesByLocation({ latitude: 36.8, longitude: 10.1 }, -10)
      .subscribe((result) => (invalidRadiusCount = result.length));
    service
      .getNearbyPropertiesByPropertyId('missing', 500)
      .subscribe((result) => (missingPropertyCount = result.length));

    expect(invalidRadiusCount).toBe(0);
    expect(missingPropertyCount).toBe(0);
  });

  it('updates membership at the configured proximity radius', () => {
    let nearbyIds: string[] = [];
    service.getNearbyProperties('dar-001', 500).subscribe((nearby) => {
      nearbyIds = nearby.map(({ property }) => property.id);
    });

    expect(nearbyIds).toContain('dar-016');
    expect(nearbyIds).not.toContain('dar-017');
  });

  it('can return an empty list for a location without nearby listings', () => {
    let nearbyCount = -1;
    service
      .getNearbyPropertiesByLocation({ latitude: 34.75, longitude: 10.77 }, 500)
      .subscribe((nearby) => (nearbyCount = nearby.length));

    expect(nearbyCount).toBe(0);
  });
});

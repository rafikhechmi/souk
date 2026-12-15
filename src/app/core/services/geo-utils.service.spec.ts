import { describe, expect, it } from 'vitest';
import { Property } from '../models/property.model';
import { GeoUtilsService } from './geo-utils.service';

describe('GeoUtilsService', () => {
  const service = new GeoUtilsService();

  it('calculates the approximate great-circle distance in meters', () => {
    expect(service.calculateDistance(0, 0, 0, 1)).toBeCloseTo(111_195, -1);
  });

  it('checks a radius and sorts without mutating its input', () => {
    const start = { latitude: 0, longitude: 0 };
    const nearby = [
      { property: { price: 2000 } as Property, distanceMeters: 900 },
      { property: { price: 1000 } as Property, distanceMeters: 200 },
    ];

    expect(service.isWithinRadius(start, { latitude: 0, longitude: 0.001 }, 120)).toBe(true);
    expect(service.isWithinRadius(start, { latitude: 0, longitude: 0.01 }, 120)).toBe(false);
    expect(service.sortByDistance(nearby)[0]?.distanceMeters).toBe(200);
    expect(service.sortByDistance(nearby, 'price-descending')[0]?.property.price).toBe(2000);
    expect(nearby[0]?.distanceMeters).toBe(900);
  });
});

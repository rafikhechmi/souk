import { Injectable } from '@angular/core';
import { Observable, catchError, defer, map, of, shareReplay, throwError } from 'rxjs';
import { NearbyPlace, NearbyPlaceCategory } from '../../../core/models/nearby-place.model';
import { GeoPoint } from '../../../core/models/geo.model';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}
interface OverpassResponse {
  elements?: OverpassElement[];
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

@Injectable({ providedIn: 'root' })
export class OverpassService {
  private readonly cache = new Map<
    string,
    { expiresAt: number; result: Observable<NearbyPlace[]> }
  >();
  private lastRequestAt = 0;
  constructor(private readonly geo: GeoUtilsService) {}

  getPlaces(center: GeoPoint, radiusMeters: number): Observable<NearbyPlace[]> {
    const key = `${center.latitude.toFixed(3)}:${center.longitude.toFixed(3)}:${radiusMeters}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.result;

    const query = this.buildQuery(center, radiusMeters);
    const result = defer(() => {
      const delay = Math.max(0, 10_000 - (Date.now() - this.lastRequestAt));
      return new Promise<OverpassResponse>((resolve, reject) => {
        globalThis.setTimeout(() => {
          this.lastRequestAt = Date.now();
          void this.fetchFromAvailableEndpoint(query).then(resolve, reject);
        }, delay);
      });
    }).pipe(
      map((response) => this.toNearbyPlaces(response.elements ?? [], center, radiusMeters)),
      catchError((error: unknown) => {
        this.cache.delete(key);
        return throwError(() =>
          error instanceof Error
            ? error
            : new Error('Le service de lieux à proximité est momentanément indisponible.'),
        );
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache.set(key, { expiresAt: Date.now() + 15 * 60_000, result });
    return result;
  }

  private async fetchFromAvailableEndpoint(query: string): Promise<OverpassResponse> {
    let lastError: Error | undefined;

    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) {
          lastError = new Error(
            `OpenStreetMap POI service returned ${response.status} from ${new URL(endpoint).host}.`,
          );
          continue;
        }

        const body = await response.text();
        let data: unknown;
        try {
          data = JSON.parse(body);
        } catch {
          lastError = new Error(
            `Réponse non JSON reçue de ${new URL(endpoint).host}; une autre instance va être essayée.`,
          );
          continue;
        }
        if (!this.isOverpassResponse(data)) {
          lastError = new Error(
            `Réponse OpenStreetMap invalide reçue de ${new URL(endpoint).host}.`,
          );
          continue;
        }
        return data;
      } catch (error) {
        lastError =
          error instanceof Error
            ? error
            : new Error('Le service OpenStreetMap est momentanément indisponible.');
      }
    }

    throw new Error(
      lastError
        ? `Les services OpenStreetMap sont momentanément indisponibles. ${lastError.message}`
        : 'Les services OpenStreetMap sont momentanément indisponibles.',
    );
  }

  private isOverpassResponse(data: unknown): data is OverpassResponse {
    return (
      typeof data === 'object' &&
      data !== null &&
      'elements' in data &&
      Array.isArray(data.elements)
    );
  }

  private buildQuery(center: GeoPoint, radius: number): string {
    const around = `(around:${radius},${center.latitude},${center.longitude})`;
    const selectors = [
      '[shop]',
      '[amenity~"^(marketplace|bus_station|taxi|school|university|kindergarten|college|hospital|clinic|pharmacy|doctors|dentist|restaurant|cafe)$"]',
      '[leisure~"^(park|fitness_centre|sports_centre|beach)$"]',
      '[public_transport~"^(platform|stop_position|station)$"]',
      '[railway~"^(station|halt|tram_stop)$"]',
      '[highway="bus_stop"]',
      '[natural="beach"]',
    ];
    const queries = selectors.flatMap((selector) =>
      ['node', 'way', 'relation'].map((type) => `${type}${around}${selector};`),
    );
    return `[out:json][timeout:18];(${queries.join('')});out center tags;`;
  }

  private toNearbyPlaces(
    elements: OverpassElement[],
    center: GeoPoint,
    radius: number,
  ): NearbyPlace[] {
    const seen = new Set<string>();
    return elements.flatMap((element) => {
      const latitude = element.lat ?? element.center?.lat;
      const longitude = element.lon ?? element.center?.lon;
      const tags = element.tags ?? {};
      if (latitude === undefined || longitude === undefined || !tags['name']) return [];
      const point = { latitude, longitude };
      if (
        this.geo.calculateDistance(center.latitude, center.longitude, latitude, longitude) > radius
      )
        return [];
      const category = this.classify(tags);
      if (!category) return [];
      const id = `${element.type}/${element.id}`;
      if (seen.has(id)) return [];
      seen.add(id);
      const kind =
        tags['amenity'] ??
        tags['shop'] ??
        tags['leisure'] ??
        tags['public_transport'] ??
        tags['railway'] ??
        tags['highway'] ??
        category;
      return [{ id, name: tags['name'], category, kind, ...point }];
    });
  }

  private classify(tags: Record<string, string>): NearbyPlaceCategory | null {
    const amenity = tags['amenity'] ?? '';
    if (tags['shop'] || amenity === 'marketplace') return 'shopping';
    if (
      ['bus_station', 'taxi'].includes(amenity) ||
      tags['highway'] === 'bus_stop' ||
      ['station', 'halt', 'tram_stop'].includes(tags['railway'] ?? '') ||
      tags['public_transport']
    )
      return 'transportation';
    if (['school', 'university', 'kindergarten', 'college'].includes(amenity)) return 'education';
    if (['hospital', 'clinic', 'pharmacy', 'doctors', 'dentist'].includes(amenity))
      return 'healthcare';
    if (['restaurant', 'cafe'].includes(amenity) || tags['leisure'] || tags['natural'] === 'beach')
      return 'leisure';
    return null;
  }
}

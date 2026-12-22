import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { GeoPoint } from '../../../core/models/geo.model';
import { MapConfigurationService } from './map-configuration.service';

export interface GeocodingSuggestion {
  label: string;
  point: GeoPoint;
  city?: string;
  neighborhood?: string;
  governorate?: string;
}

@Injectable({ providedIn: 'root' })
export class GeocodingService {
  private readonly cache = new Map<string, Observable<GeocodingSuggestion[]>>();

  constructor(
    private readonly http: HttpClient,
    private readonly mapConfig: MapConfigurationService,
  ) {}

  /** Autocomplete/search. Safe by default: returns [] unless a compliant provider is configured. */
  search(query: string, limit = 5): Observable<GeocodingSuggestion[]> {
    const q = query.trim();
    if (q.length < 2) return of([]);
    const key = `${this.mapConfig.config.geocodingProvider}:${q.toLocaleLowerCase('fr')}:${limit}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const request$ = this.request(q, limit).pipe(
      map((items) => items.slice(0, limit)),
      catchError(() => of([])),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache.set(key, request$);
    return request$;
  }

  reverse(point: GeoPoint): Observable<GeocodingSuggestion | null> {
    const { geocodingProvider, geoapifyApiKey, nominatimBaseUrl } = this.mapConfig.config;
    if (geocodingProvider === 'geoapify' && geoapifyApiKey) {
      const params = new HttpParams()
        .set('lat', point.latitude)
        .set('lon', point.longitude)
        .set('apiKey', geoapifyApiKey)
        .set('lang', 'fr');
      return this.http.get<any>('https://api.geoapify.com/v1/geocode/reverse', { params }).pipe(
        map((res) => this.fromGeoapifyFeature(res?.features?.[0])),
        catchError(() => of(null)),
      );
    }
    if (geocodingProvider === 'nominatim' && nominatimBaseUrl) {
      const params = new HttpParams()
        .set('format', 'jsonv2')
        .set('lat', point.latitude)
        .set('lon', point.longitude)
        .set('accept-language', 'fr,ar');
      return this.http.get<any>(`${nominatimBaseUrl.replace(/\/$/, '')}/reverse`, { params }).pipe(
        map((res) => this.fromNominatim(res)),
        catchError(() => of(null)),
      );
    }
    return of(null);
  }

  isEnabled(): boolean {
    const { geocodingProvider, geoapifyApiKey, nominatimBaseUrl } = this.mapConfig.config;
    if (geocodingProvider === 'geoapify') return !!geoapifyApiKey;
    if (geocodingProvider === 'nominatim') return !!nominatimBaseUrl;
    return false;
  }

  private request(query: string, limit: number): Observable<GeocodingSuggestion[]> {
    const { geocodingProvider, geoapifyApiKey, nominatimBaseUrl, nominatimEmail } = this.mapConfig.config;

    if (geocodingProvider === 'geoapify' && geoapifyApiKey) {
      // Geoapify autocomplete/geocode. Tunisia-biased.
      const params = new HttpParams()
        .set('text', query)
        .set('filter', 'countrycode:tn')
        .set('bias', 'countrycode:tn')
        .set('limit', limit)
        .set('lang', 'fr')
        .set('format', 'json')
        .set('apiKey', geoapifyApiKey);
      return this.http.get<any>('https://api.geoapify.com/v1/geocode/autocomplete', { params }).pipe(
        map((res) => (Array.isArray(res?.results) ? res.results : []).map((r: any) => this.fromGeoapifyResult(r)).filter(Boolean) as GeocodingSuggestion[]),
      );
    }

    if (geocodingProvider === 'nominatim' && nominatimBaseUrl) {
      // ONLY for self-hosted/compliant Nominatim endpoints. Never use public endpoint for production autocomplete.
      let params = new HttpParams()
        .set('format', 'jsonv2')
        .set('q', query)
        .set('countrycodes', 'tn')
        .set('limit', limit)
        .set('addressdetails', '1')
        .set('accept-language', 'fr,ar');
      if (nominatimEmail) params = params.set('email', nominatimEmail);
      return this.http.get<any[]>(`${nominatimBaseUrl.replace(/\/$/, '')}/search`, { params }).pipe(
        map((rows) => (rows ?? []).map((r) => this.fromNominatim(r)).filter(Boolean) as GeocodingSuggestion[]),
      );
    }

    return of([]);
  }

  private fromGeoapifyResult(r: any): GeocodingSuggestion | null {
    const lat = Number(r?.lat);
    const lon = Number(r?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      label: r?.formatted || [r?.name, r?.city, r?.state].filter(Boolean).join(', '),
      point: { latitude: lat, longitude: lon },
      city: r?.city || r?.town || r?.village,
      neighborhood: r?.suburb || r?.neighbourhood || r?.quarter,
      governorate: r?.state,
    };
  }

  private fromGeoapifyFeature(f: any): GeocodingSuggestion | null {
    const p = f?.properties;
    const coords = f?.geometry?.coordinates;
    const lon = Number(coords?.[0]);
    const lat = Number(coords?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      label: p?.formatted || p?.name || 'Position sélectionnée',
      point: { latitude: lat, longitude: lon },
      city: p?.city || p?.town || p?.village,
      neighborhood: p?.suburb || p?.neighbourhood,
      governorate: p?.state,
    };
  }

  private fromNominatim(r: any): GeocodingSuggestion | null {
    const lat = Number(r?.lat);
    const lon = Number(r?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const a = r?.address ?? {};
    return {
      label: r?.display_name || [a.suburb, a.city || a.town || a.village, a.state].filter(Boolean).join(', '),
      point: { latitude: lat, longitude: lon },
      city: a.city || a.town || a.village || a.municipality,
      neighborhood: a.suburb || a.neighbourhood || a.quarter,
      governorate: a.state,
    };
  }
}

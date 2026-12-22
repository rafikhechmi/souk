import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PropertyBounds, PropertyFilters, SearchResult } from '../../../core/models/property.model';
import { PropertyService } from '../../properties/services/property.service';

@Injectable({ providedIn: 'root' })
export class MapSearchService {
  private readonly properties = inject(PropertyService);

  /**
   * Future-ready seam. Today delegates to the mock PropertyService.
   * Later this can call GET /api/properties/map?minLat=&maxLat=&minLng=&maxLng=...
   */
  searchByBounds(filters: PropertyFilters, bounds: PropertyBounds): Observable<SearchResult> {
    return this.properties.searchProperties(filters, bounds);
  }

  search(filters: PropertyFilters): Observable<SearchResult> {
    return this.properties.searchProperties(filters);
  }
}

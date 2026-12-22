import { Injectable } from '@angular/core';
import * as L from 'leaflet';
import { mapConfig, MapConfig } from '../../../core/config/map.config';

@Injectable({ providedIn: 'root' })
export class MapConfigurationService {
  readonly config: MapConfig = mapConfig;

  getDefaultCenter(): L.LatLngExpression {
    return [this.config.defaultLatitude, this.config.defaultLongitude];
  }

  getDefaultZoom(): number {
    return this.config.defaultZoom;
  }

  createTileLayer(): L.TileLayer {
    return L.tileLayer(this.config.tileUrl, {
      maxZoom: this.config.maxZoom,
      minZoom: this.config.minZoom,
      attribution: this.config.tileAttribution,
      crossOrigin: true,
    });
  }
}

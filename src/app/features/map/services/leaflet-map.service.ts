import { Injectable } from '@angular/core';
import * as L from 'leaflet';
import { MapConfigurationService } from './map-configuration.service';
import { PropertyMarkerService } from './property-marker.service';

@Injectable({ providedIn: 'root' })
export class LeafletMapService {
  constructor(
    private readonly config: MapConfigurationService,
    private readonly markers: PropertyMarkerService,
  ) {}

  createMap(
    element: HTMLElement,
    center?: L.LatLngExpression,
    zoom?: number,
    onTileStatus?: (status: 'loading' | 'loaded' | 'error') => void,
  ): L.Map {
    const map = L.map(element, {
      center: center ?? this.config.getDefaultCenter(),
      zoom: zoom ?? this.config.getDefaultZoom(),
      zoomControl: true,
      scrollWheelZoom: true,
      preferCanvas: true,
    });

    const tiles = this.config.createTileLayer().addTo(map);
    tiles.on('loading', () => onTileStatus?.('loading'));
    tiles.on('load', () => onTileStatus?.('loaded'));
    tiles.on('tileerror', () => onTileStatus?.('error'));

    return map;
  }

  priceIcon(price: number, highlighted: boolean, selected = false): L.DivIcon {
    return this.markers.createPriceIcon({ price, highlighted, selected });
  }

  clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
    return this.markers.createClusterIcon(cluster);
  }

  defaultCenter(): L.LatLngExpression {
    return this.config.getDefaultCenter();
  }

  defaultZoom(): number {
    return this.config.getDefaultZoom();
  }
}

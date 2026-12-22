import { Injectable } from '@angular/core';
import * as L from 'leaflet';

export interface PriceMarkerOptions {
  price: number;
  currency?: string;
  highlighted?: boolean;
  selected?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PropertyMarkerService {
  formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }

  createPriceIcon(options: PriceMarkerOptions): L.DivIcon {
    const { price, highlighted = false, selected = false } = options;
    const label = `${this.formatPrice(price)} DT`;
    const cls = ['price-pill', selected ? 'is-selected' : '', highlighted && !selected ? 'is-highlighted' : '']
      .filter(Boolean)
      .join(' ');
    // Use textContent-like safe string (no user HTML). Price is numeric.
    return L.divIcon({
      className: 'property-price-marker',
      html: `<span class="${cls}">${label}</span>`,
      iconSize: [92, 34],
      iconAnchor: [46, 34],
      popupAnchor: [0, -30],
    });
  }

  createClusterIcon(cluster: L.MarkerCluster): L.DivIcon {
    const count = cluster.getChildCount();
    let size: 'small' | 'medium' | 'large' = 'small';
    if (count >= 20) size = 'large';
    else if (count >= 10) size = 'medium';
    return L.divIcon({
      html: `<span>${count}</span>`,
      className: `marker-cluster marker-cluster-${size} darna-cluster`,
      iconSize: L.point(44, 44),
    });
  }
}

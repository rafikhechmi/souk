import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { Property } from '../../../core/models/property.model';

@Component({
  selector: 'app-property-map',
  standalone: true,
  template: '<div #mapElement class="map-canvas" aria-label="Carte des biens en Tunisie"></div>',
  styleUrl: './property-map.component.scss',
})
export class PropertyMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() properties: Property[] = [];
  @Input() activePropertyId: string | null = null;
  @Input() selectedPropertyId: string | null = null;
  @Output() propertySelected = new EventEmitter<string>();
  @Output() mapBoundsChanged = new EventEmitter<{
    south: number;
    west: number;
    north: number;
    east: number;
  }>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private markerCluster?: L.MarkerClusterGroup;
  private readonly markers = new Map<string, L.Marker>();
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement.nativeElement, {
      zoomControl: false,
      scrollWheelZoom: false,
      preferCanvas: true,
    }).setView([34.05, 9.35], 6);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);

    L.control.zoom({ position: 'topright' }).addTo(this.map);
    this.markerCluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 42,
    }).addTo(this.map);

    this.map.on('moveend', this.emitBounds);
    this.updateMarkers();
    requestAnimationFrame(() => this.map?.invalidateSize());

    this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
    this.resizeObserver.observe(this.mapElement.nativeElement);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['properties'] && this.map) {
      this.updateMarkers();
    } else if ((changes['activePropertyId'] || changes['selectedPropertyId']) && this.map) {
      this.updateMarkerStyles();
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.off('moveend', this.emitBounds);
    this.map?.remove();
    this.markers.clear();
  }

  centerOnProperty(property: Property): void {
    this.map?.setView([property.latitude, property.longitude], Math.max(this.map.getZoom(), 13), {
      animate: true,
    });
    this.markers.get(property.id)?.openPopup();
  }

  private updateMarkers(): void {
    if (!this.markerCluster) return;

    const propertyIds = new Set(this.properties.map((property) => property.id));
    for (const [id, marker] of this.markers) {
      if (!propertyIds.has(id)) {
        this.markerCluster.removeLayer(marker);
        this.map?.removeLayer(marker);
        this.markers.delete(id);
      }
    }

    for (const property of this.properties) {
      const marker = this.markers.get(property.id);
      if (marker) {
        marker.setLatLng([property.latitude, property.longitude]);
        marker.setIcon(this.createPriceIcon(property));
        continue;
      }

      const newMarker = L.marker([property.latitude, property.longitude], {
        icon: this.createPriceIcon(property),
        title: `${this.formatPrice(property.price)} TND`,
        keyboard: true,
      });
      newMarker.bindPopup(this.createPopup(property), { className: 'property-popup' });
      newMarker.on('click', () => this.propertySelected.emit(property.id));
      this.markerCluster.addLayer(newMarker);
      this.markers.set(property.id, newMarker);
    }

    this.updateMarkerStyles();
  }

  private updateMarkerStyles(): void {
    if (!this.map || !this.markerCluster) return;

    for (const property of this.properties) {
      const marker = this.markers.get(property.id);
      if (!marker) continue;

      const highlighted =
        property.id === this.activePropertyId || property.id === this.selectedPropertyId;
      const clustered = this.markerCluster.hasLayer(marker);
      if (highlighted && clustered) {
        this.markerCluster.removeLayer(marker);
        marker.addTo(this.map);
      } else if (!highlighted && !clustered) {
        this.map.removeLayer(marker);
        this.markerCluster.addLayer(marker);
      }

      marker.setIcon(this.createPriceIcon(property));
    }
  }

  private createPriceIcon(property: Property): L.DivIcon {
    const highlighted =
      property.id === this.activePropertyId || property.id === this.selectedPropertyId;
    return L.divIcon({
      className: 'price-marker-container',
      html: `<span class="price-marker${highlighted ? ' is-active' : ''}">${this.shortPrice(property.price)}</span>`,
      iconSize: [92, 34],
      iconAnchor: [46, 34],
    });
  }

  private createPopup(property: Property): HTMLElement {
    const container = document.createElement('div');
    container.className = 'map-popup-content';
    const title = document.createElement('strong');
    title.textContent = property.title;
    const price = document.createElement('span');
    price.textContent = `${this.formatPrice(property.price)} TND${property.transactionType === 'rent' ? ' / mois' : ''}`;
    const link = document.createElement('a');
    link.href = `/properties/${encodeURIComponent(property.id)}`;
    link.textContent = 'Voir le bien';
    container.append(title, price, link);
    return container;
  }

  private emitBounds = (): void => {
    if (!this.map) return;
    const bounds = this.map.getBounds();
    this.mapBoundsChanged.emit({
      south: bounds.getSouth(),
      west: bounds.getWest(),
      north: bounds.getNorth(),
      east: bounds.getEast(),
    });
  };

  private shortPrice(price: number): string {
    return price >= 10000 ? `${Math.round(price / 1000)}k TND` : `${this.formatPrice(price)} TND`;
  }

  private formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }
}

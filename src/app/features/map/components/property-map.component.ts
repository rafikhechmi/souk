import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { GeoPoint, NearbyProperty } from '../../../core/models/geo.model';
import { Property } from '../../../core/models/property.model';
import { AppLanguage, LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-property-map',
  standalone: true,
  template:
    '<div #mapElement class="map-canvas" [attr.aria-label]="translate(\'Carte des biens en Tunisie\')"></div>',
  styleUrl: './property-map.component.scss',
})
export class PropertyMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() properties: Property[] = [];
  @Input() language: AppLanguage = 'fr';
  @Input() activePropertyId: string | null = null;
  @Input() selectedPropertyId: string | null = null;
  @Input() selectedProperty: Property | null = null;
  @Input() nearbyProperties: NearbyProperty[] = [];
  @Input() radiusMeters = 1000;
  @Input() userLocation: GeoPoint | null = null;
  @Output() propertySelected = new EventEmitter<string>();
  @Output() mapBoundsChanged = new EventEmitter<{
    south: number;
    west: number;
    north: number;
    east: number;
  }>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;
  private readonly languageService = inject(LanguageService);

  private map?: L.Map;
  private markerCluster?: L.MarkerClusterGroup;
  private proximityCircle?: L.Circle;
  private userLocationMarker?: L.CircleMarker;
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
    if (
      (changes['properties'] ||
        changes['nearbyProperties'] ||
        changes['selectedProperty'] ||
        changes['language']) &&
      this.map
    ) {
      this.updateMarkers();
    }
    if (
      (changes['selectedProperty'] || changes['userLocation'] || changes['radiusMeters']) &&
      this.map
    ) {
      this.updateProximityOverlay();
    }
    if ((changes['activePropertyId'] || changes['selectedPropertyId']) && this.map) {
      this.updateMarkerStyles();
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.off('moveend', this.emitBounds);
    this.map?.remove();
    this.proximityCircle = undefined;
    this.userLocationMarker = undefined;
    this.markers.clear();
  }

  centerOnProperty(property: Property): void {
    this.map?.setView([property.latitude, property.longitude], Math.max(this.map.getZoom(), 13), {
      animate: true,
    });
    this.markers.get(property.id)?.openPopup();
  }

  centerOnLocation(location: GeoPoint): void {
    this.map?.setView([location.latitude, location.longitude], Math.max(this.map.getZoom(), 14), {
      animate: true,
    });
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  private updateMarkers(): void {
    if (!this.markerCluster) return;

    const allProperties = new Map<string, Property>();
    for (const property of this.properties) allProperties.set(property.id, property);
    if (this.selectedProperty) allProperties.set(this.selectedProperty.id, this.selectedProperty);
    for (const nearby of this.nearbyProperties) {
      allProperties.set(nearby.property.id, nearby.property);
    }

    const propertyIds = new Set(allProperties.keys());
    for (const [id, marker] of this.markers) {
      if (!propertyIds.has(id)) {
        this.markerCluster.removeLayer(marker);
        this.map?.removeLayer(marker);
        this.markers.delete(id);
      }
    }

    for (const property of allProperties.values()) {
      const marker = this.markers.get(property.id);
      const distance = this.nearbyProperties.find((item) => item.property.id === property.id);
      if (marker) {
        marker.setLatLng([property.latitude, property.longitude]);
        marker.setPopupContent(this.createPopup(property, distance?.distanceMeters));
        continue;
      }

      const newMarker = L.marker([property.latitude, property.longitude], {
        icon: this.createPriceIcon(property, distance?.distanceMeters),
        title: `${this.formatPrice(property.price)} TND`,
        keyboard: true,
      });
      newMarker.bindPopup(this.createPopup(property), { className: 'property-popup' });
      newMarker.on('click', () => this.propertySelected.emit(property.id));
      this.markerCluster.addLayer(newMarker);
      this.markers.set(property.id, newMarker);
    }

    this.updateMarkerStyles();
    this.updateProximityOverlay();
  }

  private updateMarkerStyles(): void {
    if (!this.map || !this.markerCluster) return;

    for (const property of this.properties) {
      const marker = this.markers.get(property.id);
      if (!marker) continue;

      const distance = this.nearbyProperties.find((item) => item.property.id === property.id);
      const highlighted =
        property.id === this.activePropertyId ||
        property.id === this.selectedPropertyId ||
        property.id === this.selectedProperty?.id;
      const shouldShowSeparately = highlighted || distance !== undefined;
      const clustered = this.markerCluster.hasLayer(marker);
      if (shouldShowSeparately && clustered) {
        this.markerCluster.removeLayer(marker);
        marker.addTo(this.map);
      } else if (!shouldShowSeparately && !clustered) {
        this.map.removeLayer(marker);
        this.markerCluster.addLayer(marker);
      }

      marker.setIcon(this.createPriceIcon(property, distance?.distanceMeters));
      marker.setPopupContent(this.createPopup(property, distance?.distanceMeters));
    }

    for (const nearby of this.nearbyProperties) {
      const marker = this.markers.get(nearby.property.id);
      if (!marker) continue;
      const property = nearby.property;
      const highlighted =
        property.id === this.activePropertyId ||
        property.id === this.selectedPropertyId ||
        property.id === this.selectedProperty?.id;
      marker.setIcon(this.createPriceIcon(property, nearby.distanceMeters, highlighted));
      marker.setPopupContent(this.createPopup(property, nearby.distanceMeters));
    }

    const selected = this.selectedProperty;
    if (selected)
      this.markers.get(selected.id)?.setIcon(this.createPriceIcon(selected, undefined, true));
  }

  private updateProximityOverlay(): void {
    if (!this.map) return;

    const anchor = this.selectedProperty ?? this.userLocation;
    if (anchor && this.radiusMeters > 0) {
      const center: L.LatLngExpression = [anchor.latitude, anchor.longitude];
      if (this.proximityCircle) {
        this.proximityCircle.setLatLng(center).setRadius(this.radiusMeters);
      } else {
        this.proximityCircle = L.circle(center, {
          radius: this.radiusMeters,
          color: this.selectedProperty ? '#0c817a' : '#497fc1',
          weight: 2,
          opacity: 0.8,
          fillColor: this.selectedProperty ? '#20ad9c' : '#75a9e3',
          fillOpacity: 0.09,
          dashArray: this.userLocation && !this.selectedProperty ? '7 6' : undefined,
        }).addTo(this.map);
      }
      this.proximityCircle.setStyle({
        color: this.selectedProperty ? '#0c817a' : '#497fc1',
        fillColor: this.selectedProperty ? '#20ad9c' : '#75a9e3',
        dashArray: this.userLocation && !this.selectedProperty ? '7 6' : undefined,
      });
      this.proximityCircle.bringToBack();
    } else if (this.proximityCircle) {
      this.map.removeLayer(this.proximityCircle);
      this.proximityCircle = undefined;
    }

    if (this.userLocation) {
      const position: L.LatLngExpression = [
        this.userLocation.latitude,
        this.userLocation.longitude,
      ];
      if (this.userLocationMarker) {
        this.userLocationMarker.setLatLng(position);
      } else {
        this.userLocationMarker = L.circleMarker(position, {
          radius: 8,
          color: '#fff',
          weight: 3,
          fillColor: '#397dd0',
          fillOpacity: 1,
        })
          .bindTooltip(this.translate('Votre position approximative'))
          .addTo(this.map);
      }
    } else if (this.userLocationMarker) {
      this.map.removeLayer(this.userLocationMarker);
      this.userLocationMarker = undefined;
    }
  }

  private createPriceIcon(
    property: Property,
    distanceMeters?: number,
    explicitlyHighlighted = false,
  ): L.DivIcon {
    const highlighted =
      explicitlyHighlighted ||
      property.id === this.activePropertyId ||
      property.id === this.selectedPropertyId ||
      property.id === this.selectedProperty?.id;
    const nearby = distanceMeters !== undefined;
    return L.divIcon({
      className: 'price-marker-container',
      html: `<span class="price-marker${nearby ? ' is-nearby' : ''}${highlighted ? ' is-active' : ''}">${this.shortPrice(property.price)}</span>`,
      iconSize: [92, 34],
      iconAnchor: [46, 34],
    });
  }

  private createPopup(property: Property, distanceMeters?: number): HTMLElement {
    const container = document.createElement('div');
    container.className = 'map-popup-content';
    const title = document.createElement('strong');
    title.textContent = property.title;
    const type = document.createElement('span');
    type.textContent = this.translate(this.propertyTypeLabel(property.propertyType));
    const location = document.createElement('span');
    location.textContent = `${property.delegation}, ${property.governorate}`;
    const price = document.createElement('span');
    price.textContent = `${this.formatPrice(property.price)} TND${property.transactionType === 'rent' ? ` ${this.translate('/ mois')}` : ''}`;
    if (distanceMeters !== undefined) {
      const distance = document.createElement('span');
      distance.className = 'approximate-distance';
      distance.textContent = `${this.translate('Distance géographique approximative :')} ${this.formatDistance(distanceMeters)}`;
      container.append(title, type, location, price, distance);
    } else {
      container.append(title, type, location, price);
    }
    const link = document.createElement('a');
    link.href = `/properties/${encodeURIComponent(property.id)}`;
    link.textContent = this.translate('Voir le bien');
    container.append(link);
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

  private formatDistance(distanceMeters: number): string {
    return distanceMeters < 1000
      ? `${Math.round(distanceMeters)} m`
      : `${(distanceMeters / 1000).toFixed(1)} km`;
  }

  private propertyTypeLabel(type: Property['propertyType']): string {
    const labels: Record<Property['propertyType'], string> = {
      apartment: 'Appartement',
      house: 'Maison',
      villa: 'Villa',
      studio: 'Studio',
      land: 'Terrain',
      commercial: 'Local commercial',
    };
    return labels[type];
  }
}

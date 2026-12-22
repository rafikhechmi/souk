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
import { LeafletMapService } from '../services/leaflet-map.service';
import { MapConfigurationService } from '../services/map-configuration.service';

@Component({
  selector: 'app-property-map',
  standalone: true,
  template: `
    <div class="map-shell" [class.fullscreen]="isFullscreen">
      <div
        #mapElement
        class="map-canvas"
        [attr.aria-label]="translate('Carte des biens en Tunisie')"
      ></div>

      <div class="map-controls" aria-label="Contrôles de la carte">
        <button type="button" class="control-btn" (click)="zoomIn()" [attr.aria-label]="translate('Zoom avant')">+</button>
        <button type="button" class="control-btn" (click)="zoomOut()" [attr.aria-label]="translate('Zoom arrière')">−</button>
        <button type="button" class="control-btn" (click)="locateMe()" [attr.aria-label]="translate('Ma position')">⌖</button>
        <button type="button" class="control-btn" (click)="resetMap()" [attr.aria-label]="translate('Réinitialiser la carte')">⟲</button>
        <button type="button" class="control-btn" (click)="toggleFullscreen()" [attr.aria-label]="translate('Plein écran')">⤢</button>
      </div>

      @if (showSearchArea) {
        <button type="button" class="search-area-btn" (click)="searchThisArea()">
          {{ translate('Rechercher dans cette zone') }}
        </button>
      }

      @if (mapLoading) {
        <div class="map-overlay" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <span>{{ translate('Chargement de la carte…') }}</span>
        </div>
      }

      @if (mapError) {
        <p class="map-error" role="status">{{ mapError }}</p>
      }

      @if (!mapLoading && !mapError && visibleCount === 0) {
        <p class="map-empty" role="status">{{ translate('Aucune annonce à afficher sur la carte pour cette zone.') }}</p>
      }

      <div class="map-legend" aria-hidden="true">
        <span><i class="dot dot-default"></i>{{ translate('Annonce') }}</span>
        <span><i class="dot dot-selected"></i>{{ translate('Sélectionnée') }}</span>
      </div>
    </div>
  `,
  styleUrl: './property-map.component.scss',
})
export class PropertyMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() properties: Property[] = [];
  @Input() language: AppLanguage = 'fr';
  @Input() activePropertyId: string | null = null;
  @Input() selectedPropertyId: string | null = null;
  @Input() hoveredPropertyId: string | null = null;
  @Input() selectedProperty: Property | null = null;
  @Input() nearbyProperties: NearbyProperty[] = [];
  @Input() radiusMeters = 1000;
  @Input() userLocation: GeoPoint | null = null;
  @Input() interactive = true;
  @Input() showAreaSearchControl = false;
  @Output() propertySelected = new EventEmitter<string>();
  @Output() propertyHovered = new EventEmitter<string | null>();
  @Output() filterByProperty = new EventEmitter<Property>();
  @Output() mapBoundsChanged = new EventEmitter<{ south: number; west: number; north: number; east: number }>();
  @Output() searchArea = new EventEmitter<{ south: number; west: number; north: number; east: number }>();

  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;
  private readonly languageService = inject(LanguageService);
  private readonly leafletMaps = inject(LeafletMapService);
  private readonly mapConfig = inject(MapConfigurationService);

  mapError = '';
  mapLoading = true;
  showSearchArea = false;
  isFullscreen = false;
  visibleCount = 0;

  private map?: L.Map;
  private clusterer?: L.MarkerClusterGroup;
  private proximityCircle?: L.Circle;
  private userLocationMarker?: L.Marker;
  private readonly markers = new Map<string, L.Marker>();
  private resizeObserver?: ResizeObserver;
  private destroyed = false;
  private programmaticMove = false;
  private initialBoundsFitted = false;

  ngAfterViewInit(): void {
    void this.initializeMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['properties'] || changes['nearbyProperties'] || changes['selectedProperty'] || changes['language']) && this.map) {
      this.updateMarkers();
    }
    if ((changes['selectedProperty'] || changes['userLocation'] || changes['radiusMeters']) && this.map) {
      this.updateProximityOverlay();
    }
    if ((changes['activePropertyId'] || changes['selectedPropertyId'] || changes['hoveredPropertyId']) && this.map) {
      this.updateMarkerStyles();
      this.bringActiveToFront();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.clusterer?.clearLayers();
    this.markers.clear();
    this.map?.off();
    this.map?.remove();
    this.map = undefined;
  }

  centerOnProperty(property: Property): void {
    if (!this.map || !this.hasValidCoords(property)) return;
    this.programmaticMove = true;
    this.map.setView([property.latitude, property.longitude], Math.max(this.map.getZoom(), 14), { animate: true });
    const marker = this.markers.get(property.id);
    if (marker) this.openPropertyPopup(property, this.distanceFor(property), marker);
    window.setTimeout(() => (this.programmaticMove = false), 250);
  }

  centerOnLocation(location: GeoPoint): void {
    if (!this.map) return;
    this.programmaticMove = true;
    this.map.setView([location.latitude, location.longitude], Math.max(this.map.getZoom(), 13), { animate: true });
    window.setTimeout(() => (this.programmaticMove = false), 250);
  }

  resetMap(): void {
    if (!this.map) return;
    this.showSearchArea = false;
    this.programmaticMove = true;
    this.map.setView(this.mapConfig.config.defaultLatitude as any, this.mapConfig.getDefaultZoom());
    this.map.setView([this.mapConfig.config.defaultLatitude, this.mapConfig.config.defaultLongitude], this.mapConfig.getDefaultZoom(), { animate: true });
    window.setTimeout(() => (this.programmaticMove = false), 250);
  }

  zoomIn(): void { this.map?.zoomIn(); }
  zoomOut(): void { this.map?.zoomOut(); }

  locateMe(): void {
    if (!this.map || !navigator.geolocation) {
      this.mapError = this.translate('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    this.mapError = '';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        this.userLocation = point;
        this.updateProximityOverlay();
        this.centerOnLocation(point);
      },
      () => {
        this.mapError = this.translate('Impossible d’obtenir votre position. Vérifiez les autorisations de localisation.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  }

  toggleFullscreen(): void {
    this.isFullscreen = !this.isFullscreen;
    setTimeout(() => this.map?.invalidateSize(), 100);
  }

  searchThisArea(): void {
    const bounds = this.map?.getBounds();
    if (!bounds) return;
    this.showSearchArea = false;
    this.searchArea.emit(this.toBounds(bounds));
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  private async initializeMap(): Promise<void> {
    try {
      if (this.destroyed) return;
      this.map = this.leafletMaps.createMap(this.mapElement.nativeElement, undefined, undefined, (status) => {
        this.mapLoading = status === 'loading';
        this.mapError = status === 'error'
          ? this.translate('Certaines tuiles de la carte sont indisponibles. Vérifiez votre connexion.')
          : status === 'loaded' ? '' : this.mapError;
      });

      this.clusterer = L.markerClusterGroup({
        chunkedLoading: true,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 52,
        iconCreateFunction: (cluster) => this.leafletMaps.clusterIcon(cluster),
      });
      this.map.addLayer(this.clusterer);

      this.map.on('moveend', this.emitBounds);
      this.map.on('movestart', () => {
        if (!this.programmaticMove && this.showAreaSearchControl) this.showSearchArea = true;
      });

      this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize({ pan: false }));
      this.resizeObserver.observe(this.mapElement.nativeElement);
      this.updateMarkers();
      this.mapLoading = false;
    } catch (error) {
      this.mapLoading = false;
      this.mapError = error instanceof Error ? error.message : this.translate('La carte est momentanément indisponible.');
    }
  }

  private updateMarkers(): void {
    if (!this.map || !this.clusterer) return;

    const allProperties = new Map<string, Property>();
    for (const property of this.properties) {
      if (this.hasValidCoords(property)) allProperties.set(property.id, property);
    }
    if (this.selectedProperty && this.hasValidCoords(this.selectedProperty)) {
      allProperties.set(this.selectedProperty.id, this.selectedProperty);
    }
    for (const nearby of this.nearbyProperties) {
      if (this.hasValidCoords(nearby.property)) allProperties.set(nearby.property.id, nearby.property);
    }
    this.visibleCount = allProperties.size;

    for (const [id, marker] of this.markers) {
      if (!allProperties.has(id)) {
        this.clusterer.removeLayer(marker);
        this.markers.delete(id);
      }
    }

    for (const property of allProperties.values()) {
      const existing = this.markers.get(property.id);
      const icon = this.iconFor(property);
      if (existing) {
        existing.setLatLng([property.latitude, property.longitude]);
        existing.setIcon(icon);
        existing.unbindPopup();
        this.bindPopup(property, existing);
        continue;
      }

      const marker = L.marker([property.latitude, property.longitude], {
        icon,
        title: `${this.formatPrice(property.price)} TND`,
        riseOnHover: true,
        keyboard: this.interactive,
      });
      this.bindPopup(property, marker);
      marker.on('mouseover', () => this.propertyHovered.emit(property.id));
      marker.on('mouseout', () => this.propertyHovered.emit(null));
      this.markers.set(property.id, marker);
    }

    this.clusterer.clearLayers();
    this.clusterer.addLayers([...this.markers.values()]);
    this.updateMarkerStyles();
    this.updateProximityOverlay();

    if (!this.initialBoundsFitted && this.shouldFitBounds() && this.markers.size > 0) {
      this.fitToMarkers();
      this.initialBoundsFitted = true;
    }
  }

  private shouldFitBounds(): boolean {
    // Fit when showing a list/search context (no fixed single selected property driving view).
    return !this.selectedProperty || this.properties.length > 1;
  }

  private fitToMarkers(): void {
    if (!this.map || this.markers.size === 0) return;
    const bounds = L.latLngBounds([...this.markers.values()].map((m) => m.getLatLng()));
    if (!bounds.isValid()) return;
    this.programmaticMove = true;
    if (this.markers.size === 1) {
      this.map.setView(bounds.getCenter(), 13, { animate: false });
    } else {
      this.map.fitBounds(bounds.pad(0.18), { maxZoom: 14, animate: false });
    }
    window.setTimeout(() => (this.programmaticMove = false), 250);
  }

  private bindPopup(property: Property, marker: L.Marker): void {
    marker.off('click');
    marker.on('click', () => {
      this.openPropertyPopup(property, this.distanceFor(property), marker);
      this.propertySelected.emit(property.id);
    });
  }

  private openPropertyPopup(property: Property, distanceMeters: number | undefined, marker: L.Marker): void {
    marker.bindPopup(this.createPopup(property, distanceMeters), { closeButton: true, maxWidth: 280, minWidth: 240, className: 'property-preview-popup' }).openPopup();
  }

  private updateMarkerStyles(): void {
    for (const [id, marker] of this.markers.entries()) {
      const property = this.findProperty(id);
      if (!property) continue;
      marker.setIcon(this.iconFor(property));
      marker.setZIndexOffset(this.isSelected(property) ? 1000 : this.isHighlighted(property) ? 500 : 0);
    }
  }

  private bringActiveToFront(): void {
    const id = this.selectedPropertyId ?? this.activePropertyId ?? this.hoveredPropertyId;
    if (!id) return;
    const marker = this.markers.get(id);
    const property = this.findProperty(id);
    if (marker && property && this.isSelected(property)) {
      // Keep selected marker visible (cluster may contain it; opening popup also helps).
      this.clusterer?.zoomToShowLayer(marker, () => {
        marker.setZIndexOffset(1000);
      });
    }
  }

  private updateProximityOverlay(): void {
    if (!this.map) return;
    const anchor = this.selectedProperty ?? this.userLocation;
    if (anchor && this.radiusMeters > 0 && this.isValidPoint(anchor)) {
      const selected = !!this.selectedProperty;
      const options: L.PathOptions = {
        color: selected ? '#0c817a' : '#497fc1',
        opacity: 0.8,
        weight: 2,
        fillColor: selected ? '#20ad9c' : '#75a9e3',
        fillOpacity: 0.09,
        interactive: false,
      };
      if (this.proximityCircle) {
        this.proximityCircle.setLatLng([anchor.latitude, anchor.longitude]);
        this.proximityCircle.setRadius(this.radiusMeters);
        this.proximityCircle.setStyle(options);
      } else {
        this.proximityCircle = L.circle([anchor.latitude, anchor.longitude], { ...options, radius: this.radiusMeters }).addTo(this.map);
      }
    } else {
      this.proximityCircle?.remove();
      this.proximityCircle = undefined;
    }

    if (this.userLocation && this.isValidPoint(this.userLocation)) {
      const position: L.LatLngExpression = [this.userLocation.latitude, this.userLocation.longitude];
      if (this.userLocationMarker) {
        this.userLocationMarker.setLatLng(position);
      } else {
        this.userLocationMarker = L.marker(position, {
          title: this.translate('Votre position approximative'),
          zIndexOffset: 1000,
          icon: L.divIcon({ className: 'user-location-marker', html: '<span></span>', iconSize: [20, 20], iconAnchor: [10, 10] }),
        }).addTo(this.map);
      }
    } else {
      this.userLocationMarker?.remove();
      this.userLocationMarker = undefined;
    }
  }

  private createPopup(property: Property, distanceMeters?: number): HTMLElement {
    const container = document.createElement('article');
    container.className = 'map-popup-card';

    if (property.images?.[0]) {
      const img = document.createElement('img');
      img.className = 'popup-photo';
      img.src = property.images[0];
      img.alt = property.title;
      img.loading = 'lazy';
      container.append(img);
    }

    const body = document.createElement('div');
    body.className = 'popup-body';

    const price = document.createElement('p');
    price.className = 'popup-price';
    price.textContent = `${this.formatPrice(property.price)} TND${property.transactionType === 'rent' ? ` / ${this.translate('mois')}` : ''}`;

    const title = document.createElement('h3');
    title.className = 'popup-title';
    title.textContent = property.title;

    const meta = document.createElement('p');
    meta.className = 'popup-meta';
    meta.textContent = `${this.translate(this.propertyTypeLabel(property.propertyType))} · ${property.delegation}, ${property.governorate}`;

    const specs = document.createElement('p');
    specs.className = 'popup-specs';
    const parts: string[] = [];
    if (property.bedrooms > 0) parts.push(`${property.bedrooms} ${this.translate('ch.')}`);
    if (property.surface > 0) parts.push(`${property.surface} m²`);
    specs.textContent = parts.join(' · ');

    body.append(price, title, meta);
    if (parts.length) body.append(specs);

    if (distanceMeters !== undefined) {
      const distance = document.createElement('p');
      distance.className = 'popup-distance';
      distance.textContent = `${this.translate('Distance approximative :')} ${this.formatDistance(distanceMeters)}`;
      body.append(distance);
    }

    const link = document.createElement('a');
    link.className = 'popup-link';
    link.href = `/properties/${encodeURIComponent(property.id)}`;
    link.textContent = this.translate('Voir le détail');
    body.append(link);

    container.append(body);
    return container;
  }

  private emitBounds = (): void => {
    const bounds = this.map?.getBounds();
    if (!bounds) return;
    this.mapBoundsChanged.emit(this.toBounds(bounds));
  };

  private toBounds(bounds: L.LatLngBounds) {
    return { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() };
  }

  private iconFor(property: Property): L.DivIcon {
    return this.leafletMaps.priceIcon(property.price, this.isHighlighted(property), this.isSelected(property));
  }

  private isSelected(property: Property): boolean {
    return property.id === this.activePropertyId || property.id === this.selectedPropertyId || property.id === this.selectedProperty?.id;
  }

  private isHighlighted(property: Property): boolean {
    return this.isSelected(property) || property.id === this.hoveredPropertyId;
  }

  private distanceFor(property: Property): number | undefined {
    return this.nearbyProperties.find((item) => item.property.id === property.id)?.distanceMeters;
  }

  private findProperty(id: string): Property | undefined {
    return this.properties.find((item) => item.id === id)
      ?? this.nearbyProperties.find((item) => item.property.id === id)?.property
      ?? (this.selectedProperty?.id === id ? this.selectedProperty : undefined);
  }

  private hasValidCoords(property: Property): boolean {
    return Number.isFinite(property.latitude) && Number.isFinite(property.longitude)
      && Math.abs(property.latitude) <= 90 && Math.abs(property.longitude) <= 180
      && !(property.latitude === 0 && property.longitude === 0);
  }

  private isValidPoint(point: GeoPoint): boolean {
    return Number.isFinite(point.latitude) && Number.isFinite(point.longitude);
  }

  private formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }

  private formatDistance(distanceMeters: number): string {
    return distanceMeters < 1000 ? `${Math.round(distanceMeters)} m` : `${(distanceMeters / 1000).toFixed(1)} km`;
  }

  private propertyTypeLabel(type: Property['propertyType']): string {
    const labels: Record<Property['propertyType'], string> = {
      apartment: 'Appartement', house: 'Maison', villa: 'Villa', studio: 'Studio',
      land: 'Terrain', commercial: 'Local commercial', colocation: 'Colocation',
    };
    return labels[type] ?? type;
  }
}

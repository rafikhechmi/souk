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
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { GeoPoint, NearbyProperty } from '../../../core/models/geo.model';
import { Property } from '../../../core/models/property.model';
import { AppLanguage, LanguageService } from '../../../core/services/language.service';
import { GoogleMapsService } from '../services/google-maps.service';

@Component({
  selector: 'app-property-map',
  standalone: true,
  template: `
    <div #mapElement class="map-canvas" [attr.aria-label]="translate('Carte des biens en Tunisie')"></div>
    @if (mapError) {
      <p class="map-error" role="status">{{ mapError }}</p>
    }
  `,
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
  @Output() filterByProperty = new EventEmitter<Property>();
  @Output() mapBoundsChanged = new EventEmitter<{
    south: number;
    west: number;
    north: number;
    east: number;
  }>();
  @ViewChild('mapElement', { static: true }) private mapElement!: ElementRef<HTMLDivElement>;
  private readonly languageService = inject(LanguageService);
  private readonly googleMaps = inject(GoogleMapsService);

  mapError = '';
  private map?: google.maps.Map;
  private clusterer?: MarkerClusterer;
  private proximityCircle?: google.maps.Circle;
  private userLocationMarker?: google.maps.Marker;
  private readonly markers = new Map<string, google.maps.Marker>();
  private readonly markerListeners = new Map<string, google.maps.MapsEventListener>();
  private boundsListener?: google.maps.MapsEventListener;
  private infoWindow?: google.maps.InfoWindow;
  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  ngAfterViewInit(): void {
    void this.initializeMap();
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
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.boundsListener?.remove();
    this.clusterer?.clearMarkers();
    for (const listener of this.markerListeners.values()) listener.remove();
    for (const marker of this.markers.values()) marker.setMap(null);
    this.markers.clear();
    this.proximityCircle?.setMap(null);
    this.userLocationMarker?.setMap(null);
    this.infoWindow?.close();
    this.map = undefined;
  }

  centerOnProperty(property: Property): void {
    this.map?.panTo({ lat: property.latitude, lng: property.longitude });
    this.map?.setZoom(Math.max(this.map.getZoom() ?? 0, 13));
    const marker = this.markers.get(property.id);
    if (marker && this.map) {
      const nearby = this.nearbyProperties.find((item) => item.property.id === property.id);
      this.openPropertyPopup(property, nearby?.distanceMeters, marker);
    }
  }

  centerOnLocation(location: GeoPoint): void {
    this.map?.panTo({ lat: location.latitude, lng: location.longitude });
    this.map?.setZoom(Math.max(this.map.getZoom() ?? 0, 14));
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  private async initializeMap(): Promise<void> {
    try {
      await this.googleMaps.load();
      if (this.destroyed) return;
      this.map = new google.maps.Map(this.mapElement.nativeElement, {
        center: { lat: 34.05, lng: 9.35 },
        zoom: 6,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        gestureHandling: 'greedy',
      });
      this.clusterer = new MarkerClusterer({ map: this.map });
      this.boundsListener = this.map.addListener('idle', this.emitBounds);
      this.resizeObserver = new ResizeObserver(() => {
        if (this.map) google.maps.event.trigger(this.map, 'resize');
      });
      this.resizeObserver.observe(this.mapElement.nativeElement);
      this.updateMarkers();
    } catch (error) {
      this.mapError =
        error instanceof Error ? error.message : 'La carte Google Maps est indisponible.';
    }
  }

  private updateMarkers(): void {
    if (!this.map || !this.clusterer) return;

    const allProperties = new Map<string, Property>();
    for (const property of this.properties) allProperties.set(property.id, property);
    if (this.selectedProperty) allProperties.set(this.selectedProperty.id, this.selectedProperty);
    for (const nearby of this.nearbyProperties) {
      allProperties.set(nearby.property.id, nearby.property);
    }

    for (const [id, marker] of this.markers) {
      if (!allProperties.has(id)) {
        this.markerListeners.get(id)?.remove();
        this.markerListeners.delete(id);
        marker.setMap(null);
        this.markers.delete(id);
      }
    }

    for (const property of allProperties.values()) {
      const nearby = this.nearbyProperties.find((item) => item.property.id === property.id);
      const marker = this.markers.get(property.id);
      if (marker) {
        marker.setPosition({ lat: property.latitude, lng: property.longitude });
        marker.setIcon(this.createPriceIcon(property, nearby?.distanceMeters));
        marker.setTitle(`${this.formatPrice(property.price)} TND`);
        this.bindPopup(property, nearby?.distanceMeters, marker);
        continue;
      }

      const newMarker = new google.maps.Marker({
        position: { lat: property.latitude, lng: property.longitude },
        title: `${this.formatPrice(property.price)} TND`,
        icon: this.createPriceIcon(property, nearby?.distanceMeters),
        optimized: true,
      });
      this.bindPopup(property, nearby?.distanceMeters, newMarker);
      this.markers.set(property.id, newMarker);
    }
    this.clusterer.clearMarkers();
    this.clusterer.addMarkers([...this.markers.values()]);
    this.updateMarkerStyles();
    this.updateProximityOverlay();
  }

  private bindPopup(
    property: Property,
    distanceMeters: number | undefined,
    marker: google.maps.Marker,
  ): void {
    this.markerListeners.get(property.id)?.remove();
    this.markerListeners.set(
      property.id,
      marker.addListener('click', () => {
        this.openPropertyPopup(property, distanceMeters, marker);
        this.propertySelected.emit(property.id);
      }),
    );
  }

  private openPropertyPopup(
    property: Property,
    distanceMeters: number | undefined,
    marker: google.maps.Marker,
  ): void {
    if (!this.map) return;
    this.infoWindow?.close();
    const content = this.createPopup(property, distanceMeters);
    content.querySelector('[data-map-action="explore"]')?.addEventListener('click', () => {
      this.propertySelected.emit(property.id);
      this.infoWindow?.close();
    });
    content.querySelector('[data-map-action="filter"]')?.addEventListener('click', () => {
      this.filterByProperty.emit(property);
      this.infoWindow?.close();
    });
    this.infoWindow = new google.maps.InfoWindow({ content });
    this.infoWindow.open({ map: this.map, anchor: marker });
  }

  private updateMarkerStyles(): void {
    for (const id of this.markers.keys()) {
      const marker = this.markers.get(id);
      if (!marker) continue;
      const nearby = this.nearbyProperties.find((item) => item.property.id === id);
      const property =
        nearby?.property ??
        this.properties.find((item) => item.id === id) ??
        (this.selectedProperty?.id === id ? this.selectedProperty : undefined);
      if (property) {
        marker.setIcon(
          this.createPriceIcon(property, nearby?.distanceMeters, this.isHighlighted(property)),
        );
      }
    }
  }

  private updateProximityOverlay(): void {
    if (!this.map) return;

    const anchor = this.selectedProperty ?? this.userLocation;
    if (anchor && this.radiusMeters > 0) {
      const selected = !!this.selectedProperty;
      const options: google.maps.CircleOptions = {
        map: this.map,
        center: { lat: anchor.latitude, lng: anchor.longitude },
        radius: this.radiusMeters,
        strokeColor: selected ? '#0c817a' : '#497fc1',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: selected ? '#20ad9c' : '#75a9e3',
        fillOpacity: 0.09,
        clickable: false,
        zIndex: 1,
      };
      if (this.proximityCircle) this.proximityCircle.setOptions(options);
      else this.proximityCircle = new google.maps.Circle(options);
    } else {
      this.proximityCircle?.setMap(null);
      this.proximityCircle = undefined;
    }

    if (this.userLocation) {
      const position = { lat: this.userLocation.latitude, lng: this.userLocation.longitude };
      if (this.userLocationMarker) {
        this.userLocationMarker.setPosition(position);
      } else {
        this.userLocationMarker = new google.maps.Marker({
          map: this.map,
          position,
          title: this.translate('Votre position approximative'),
          zIndex: 2,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#397dd0',
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 3,
          },
        });
      }
    } else {
      this.userLocationMarker?.setMap(null);
      this.userLocationMarker = undefined;
    }
  }

  private createPriceIcon(
    property: Property,
    distanceMeters?: number,
    explicitlyHighlighted = false,
  ): google.maps.Icon {
    const highlighted = explicitlyHighlighted || this.isHighlighted(property);
    const nearby = distanceMeters !== undefined;
    const color = highlighted ? '#55d0bd' : nearby ? '#0c817a' : '#12394b';
    const textColor = highlighted ? '#12394b' : '#ffffff';
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="104" height="42" viewBox="0 0 104 42">` +
      `<path d="M47 34h10l-5 7z" fill="${color}"/>` +
      `<rect x="2" y="2" width="100" height="32" rx="7" fill="${color}" stroke="white" stroke-width="2"/>` +
      `<text x="52" y="22" text-anchor="middle" fill="${textColor}" font-family="Arial,sans-serif" font-size="12" font-weight="700">${this.shortPrice(property.price)}</text>` +
      '</svg>';
    return {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
      scaledSize: new google.maps.Size(104, 42),
      anchor: new google.maps.Point(52, 42),
    };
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
    container.append(title, type, location, price);
    if (distanceMeters !== undefined) {
      const distance = document.createElement('span');
      distance.className = 'approximate-distance';
      distance.textContent = `${this.translate('Distance géographique approximative :')} ${this.formatDistance(distanceMeters)}`;
      container.append(distance);
    }
    const link = document.createElement('a');
    link.href = `/properties/${encodeURIComponent(property.id)}`;
    link.textContent = this.translate('Voir le bien');
    container.append(link);
    const actions = document.createElement('div');
    actions.className = 'map-popup-actions';
    const explore = document.createElement('button');
    explore.type = 'button';
    explore.dataset['mapAction'] = 'explore';
    explore.textContent = this.translate('Explorer autour de ce bien');
    const filter = document.createElement('button');
    filter.type = 'button';
    filter.dataset['mapAction'] = 'filter';
    filter.textContent = this.translate('Biens similaires');
    actions.append(explore, filter);
    container.append(actions);
    return container;
  }

  private emitBounds = (): void => {
    const bounds = this.map?.getBounds();
    if (!bounds) return;
    const southWest = bounds.getSouthWest();
    const northEast = bounds.getNorthEast();
    this.mapBoundsChanged.emit({
      south: southWest.lat(),
      west: southWest.lng(),
      north: northEast.lat(),
      east: northEast.lng(),
    });
  };

  private isHighlighted(property: Property): boolean {
    return (
      property.id === this.activePropertyId ||
      property.id === this.selectedPropertyId ||
      property.id === this.selectedProperty?.id
    );
  }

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

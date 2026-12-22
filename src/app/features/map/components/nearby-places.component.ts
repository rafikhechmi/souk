import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import * as L from 'leaflet';
import 'leaflet.markercluster';
import { GeoPoint } from '../../../core/models/geo.model';
import { NearbyPlace, NearbyPlaceCategory } from '../../../core/models/nearby-place.model';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';
import { LeafletMapService } from '../services/leaflet-map.service';
import { OverpassService } from '../services/overpass.service';

@Component({
  selector: 'app-nearby-places',
  standalone: true,
  template: `
    <section id="property-map" class="poi-panel">
      <header>
        <div>
          <p>CARTE DU QUARTIER</p>
          <h2>Carte et lieux à proximité</h2>
        </div>
        <label>Rayon
          <select [value]="radius" (change)="changeRadius($event)">
            <option [value]="500">500 m</option>
            <option [value]="1000">1 km</option>
            <option [value]="2000">2 km</option>
            <option [value]="5000">5 km</option>
          </select>
        </label>
      </header>
      <p class="poi-note">Données OpenStreetMap (Overpass) — indicatives. Les équipements affichés dépendent des données disponibles.</p>
      <div class="poi-categories">
        @for (category of categories; track category.key) {
          <label>
            <input type="checkbox" [checked]="enabled.has(category.key)" (change)="toggle(category.key, $event)" />
            <span>{{ category.icon }}</span> {{ category.label }}
          </label>
        }
      </div>
      <div class="poi-map" #mapElement aria-label="Carte des lieux à proximité"></div>
      @if (mapError) { <p class="poi-error" role="status">{{ mapError }}</p> }
      @if (loading) { <p class="poi-status" role="status">Recherche des lieux à proximité…</p> }
      @if (error) {
        <div class="poi-error-box" role="status">
          <p>{{ error }}</p>
          <button type="button" (click)="load()">Réessayer</button>
        </div>
      }
      <ul>
        @for (place of visiblePlaces; track place.id) {
          <li>
            <span class="poi-icon" [style.background-color]="color(place.category)">{{ icon(place.category) }}</span>
            <span><strong>{{ place.name }}</strong><small>{{ label(place.category) }} · {{ distance(place) }}</small></span>
          </li>
        }
      </ul>
      @if (!loading && !error && !visiblePlaces.length) {
        <p class="poi-status">Aucun lieu référencé dans cette catégorie et ce rayon.</p>
      }
    </section>
  `,
  styles: [`
      .poi-panel { margin: 0; padding: 0; border: 0; background: transparent; color: #233847; }
      header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 8px; flex-wrap: wrap; }
      header p { margin: 0; color: #0b8179; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
      h2 { margin: 5px 0 0; color: #173248; font-size: 21px; }
      header label { font-size: 12px; color: #5a6d78; font-weight: 600; display: inline-flex; align-items: center; gap: 8px; }
      header select { padding: 8px 10px; border: 1px solid #dbe5e4; border-radius: 6px; font: inherit; }
      .poi-note { margin: 0 0 12px; color: #72828c; font-size: 11px; line-height: 1.6; }
      .poi-categories { display: flex; flex-wrap: wrap; gap: 10px 16px; margin: 12px 0; }
      .poi-categories label { font-size: 12px; display: inline-flex; align-items: center; gap: 6px; color: #425a66; }
      .poi-map { height: 360px; border-radius: 10px; background: #e8eef0; overflow: hidden; border: 1px solid #e3eaea; }
      .poi-status { font-size: 12px; color: #6b7d88; margin: 12px 0 0; }
      .poi-error { color: #a33a42; font-size: 11px; margin: 8px 0 0; }
      .poi-error-box { margin-top: 10px; padding: 12px; border: 1px solid #f0d7d9; border-radius: 8px; background: #fffafa; color: #a33a42; font-size: 12px; }
      .poi-error-box p { margin: 0 0 8px; }
      .poi-error-box button { padding: 7px 10px; border: 1px solid #d9b8bb; border-radius: 6px; background: #fff; color: #8d3a43; font: inherit; cursor: pointer; }
      ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; padding: 0; margin: 14px 0 0; list-style: none; }
      li { display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid #edf1f1; border-radius: 8px; background: #fcfefe; }
      li strong { display: block; font-size: 12px; color: #1f3342; }
      li small { display: block; color: #71818a; margin-top: 3px; font-size: 11px; }
      .poi-icon { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; color: #fff; font-size: 13px; flex: 0 0 auto; }
    `],
})
export class NearbyPlacesComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input({ required: true }) center!: GeoPoint;
  @ViewChild('mapElement') private element?: ElementRef<HTMLDivElement>;
  radius = 1000;
  places: NearbyPlace[] = [];
  loading = false;
  error = '';
  mapError = '';
  enabled = new Set<NearbyPlaceCategory>(['shopping', 'transportation', 'education', 'healthcare', 'leisure']);
  readonly categories: { key: NearbyPlaceCategory; label: string; icon: string }[] = [
    { key: 'shopping', label: 'Commerces', icon: '🛒' },
    { key: 'transportation', label: 'Transport', icon: '🚌' },
    { key: 'education', label: 'Éducation', icon: '🎓' },
    { key: 'healthcare', label: 'Santé', icon: '✚' },
    { key: 'leisure', label: 'Loisirs', icon: '🌿' },
  ];
  private readonly overpass = inject(OverpassService);
  private readonly geo = inject(GeoUtilsService);
  private readonly leafletMaps = inject(LeafletMapService);
  private map?: L.Map;
  private cluster?: L.MarkerClusterGroup;
  private readonly markers: L.Marker[] = [];
  private propertyMarker?: L.Marker;
  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  get visiblePlaces(): NearbyPlace[] {
    return this.places.filter((place) => this.enabled.has(place.category));
  }

  ngAfterViewInit(): void {
    void this.initializeMap();
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['center'] && this.map && this.isValidPoint(this.center)) {
      const position: L.LatLngExpression = [this.center.latitude, this.center.longitude];
      this.map.setView(position, this.map.getZoom());
      this.propertyMarker?.setLatLng(position);
      this.load();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.map?.off();
    this.map?.remove();
    this.markers.length = 0;
    this.map = undefined;
  }

  changeRadius(event: Event): void {
    this.radius = Number((event.target as HTMLSelectElement).value);
    this.load();
  }

  toggle(category: NearbyPlaceCategory, event: Event): void {
    const updated = new Set(this.enabled);
    if ((event.target as HTMLInputElement).checked) updated.add(category);
    else updated.delete(category);
    this.enabled = updated;
    this.drawMarkers();
  }

  icon(category: NearbyPlaceCategory): string {
    return this.categories.find((item) => item.key === category)?.icon ?? '•';
  }

  label(category: NearbyPlaceCategory): string {
    return this.categories.find((item) => item.key === category)?.label ?? category;
  }

  distance(place: NearbyPlace): string {
    const meters = this.geo.calculateDistance(this.center.latitude, this.center.longitude, place.latitude, place.longitude);
    return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
  }

  private initializeMap(): void {
    try {
      if (this.destroyed || !this.element || !this.isValidPoint(this.center)) return;
      const position: L.LatLngExpression = [this.center.latitude, this.center.longitude];
      this.map = this.leafletMaps.createMap(this.element.nativeElement, position, 15, (status) => {
        this.mapError = status === 'error'
          ? 'Certaines tuiles de la carte sont indisponibles. Vérifiez votre connexion.'
          : status === 'loaded' ? '' : this.mapError;
      });
      this.cluster = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false });
      this.map.addLayer(this.cluster);
      this.propertyMarker = L.marker(position, {
        title: 'Emplacement approximatif du bien',
        icon: L.divIcon({ className: 'property-location-marker', html: '<span></span>', iconSize: [24, 24], iconAnchor: [12, 12] }),
      }).addTo(this.map);
      this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize({ pan: false }));
      this.resizeObserver.observe(this.element.nativeElement);
      this.drawMarkers();
    } catch (error) {
      this.mapError = error instanceof Error ? error.message : 'La carte est momentanément indisponible.';
    }
  }

  load(): void {
    if (!this.isValidPoint(this.center)) return;
    this.loading = true;
    this.error = '';
    this.overpass.getPlaces(this.center, this.radius).subscribe({
      next: (places) => { this.places = places; this.loading = false; this.drawMarkers(); },
      error: (error: unknown) => {
        this.error = error instanceof Error ? error.message : 'Les lieux à proximité sont indisponibles.';
        this.loading = false;
      },
    });
  }

  private drawMarkers(): void {
    this.cluster?.clearLayers();
    this.markers.length = 0;
    if (!this.map || !this.cluster) return;
    for (const place of this.visiblePlaces) {
      const marker = L.marker([place.latitude, place.longitude], {
        title: `${place.name} · ${this.distance(place)}`,
        icon: L.divIcon({
          className: 'poi-marker',
          html: `<span style="background-color:${this.color(place.category)}">${this.icon(place.category)}</span>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      });
      const content = document.createElement('span');
      content.textContent = `${this.icon(place.category)} ${place.name} · ${this.distance(place)}`;
      marker.bindPopup(content);
      this.markers.push(marker);
    }
    this.cluster.addLayers(this.markers);
    this.map.invalidateSize({ pan: false });
  }

  private isValidPoint(point: GeoPoint): boolean {
    return !!point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude);
  }

  private color(category: NearbyPlaceCategory): string {
    return { shopping: '#e18a25', transportation: '#397dd0', education: '#8a61b2', healthcare: '#d34a50', leisure: '#288a55' }[category];
  }
}

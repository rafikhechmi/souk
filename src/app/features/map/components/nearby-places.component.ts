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
import { GeoPoint } from '../../../core/models/geo.model';
import { NearbyPlace, NearbyPlaceCategory } from '../../../core/models/nearby-place.model';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';
import { GoogleMapsService } from '../services/google-maps.service';
import { OverpassService } from '../services/overpass.service';

@Component({
  selector: 'app-nearby-places',
  standalone: true,
  template: `
    <section id="property-map" class="poi-panel">
      <header>
        <div><p>CARTE DU QUARTIER · GOOGLE MAPS</p><h2>Carte et lieux à proximité</h2></div>
        <label>Rayon <select [value]="radius" (change)="changeRadius($event)"><option [value]="500">500 m</option><option [value]="1000">1 km</option><option [value]="2000">2 km</option><option [value]="5000">5 km</option></select></label>
      </header>
      <div class="poi-categories">@for (category of categories; track category.key) {
        <label><input type="checkbox" [checked]="enabled.has(category.key)" (change)="toggle(category.key, $event)"> {{ category.icon }} {{ category.label }}</label>
      }</div>
      <div class="poi-map" #mapElement aria-label="Carte Google des lieux à proximité"></div>
      @if (mapError) { <p class="poi-error" role="status">{{ mapError }}</p> }
      <p class="poi-attribution">Les points d’intérêt proviennent des données OpenStreetMap via Overpass API. © OpenStreetMap contributors.</p>
      @if (loading) { <p role="status">Recherche des lieux à proximité…</p> }
      @if (error) { <p class="poi-error" role="status">{{ error }} La carte du bien reste disponible.</p> }
      <ul>@for (place of visiblePlaces; track place.id) {
        <li><span class="poi-icon">{{ icon(place.category) }}</span><span><strong>{{ place.name }}</strong><small>{{ label(place.category) }} · {{ distance(place) }} à vol d’oiseau</small></span></li>
      }</ul>
      @if (!loading && !error && !visiblePlaces.length) { <p>Aucun lieu référencé dans cette catégorie et ce rayon.</p> }
    </section>
  `,
  styles: [`
    .poi-panel{margin:34px 0 0;padding:24px;border:1px solid #e1e9e9;border-radius:12px;background:#fff;color:#233847;scroll-margin-top:20px}
    header{display:flex;justify-content:space-between;align-items:center;gap:12px} header p{margin:0;color:#0b8179;font-size:10px;font-weight:800;letter-spacing:1px}
    h2{margin:5px 0 15px;color:#173248;font-size:21px}.poi-categories{display:flex;flex-wrap:wrap;gap:10px 18px;margin:14px 0}.poi-categories label{font-size:12px}
    .poi-map{height:340px;border-radius:9px;background:#e8eef0}.poi-attribution{font-size:10px;color:#71818a}.poi-error{color:#a33a42;font-size:11px}
    ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;padding:0;list-style:none}li{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #edf1f1;border-radius:7px}
    li small{display:block;color:#71818a;margin-top:3px}.poi-icon{font-size:20px}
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
    { key: 'shopping', label: 'Commerces', icon: '🛍️' }, { key: 'transportation', label: 'Transport', icon: '🚌' },
    { key: 'education', label: 'Éducation', icon: '🎓' }, { key: 'healthcare', label: 'Santé', icon: '⚕️' },
    { key: 'leisure', label: 'Loisirs', icon: '🌳' },
  ];
  private readonly overpass = inject(OverpassService);
  private readonly geo = inject(GeoUtilsService);
  private readonly googleMaps = inject(GoogleMapsService);
  private map?: google.maps.Map;
  private readonly markers: google.maps.Marker[] = [];
  private propertyMarker?: google.maps.Marker;
  private destroyed = false;

  get visiblePlaces(): NearbyPlace[] {
    return this.places.filter((place) => this.enabled.has(place.category));
  }

  ngAfterViewInit(): void {
    void this.initializeMap();
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['center']) {
      if (this.map) {
        this.map.setCenter({ lat: this.center.latitude, lng: this.center.longitude });
        this.propertyMarker?.setPosition({ lat: this.center.latitude, lng: this.center.longitude });
        this.load();
      }
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    for (const marker of this.markers) marker.setMap(null);
    this.propertyMarker?.setMap(null);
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
    const meters = this.geo.calculateDistance(
      this.center.latitude,
      this.center.longitude,
      place.latitude,
      place.longitude,
    );
    return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
  }

  private async initializeMap(): Promise<void> {
    try {
      await this.googleMaps.load();
      if (this.destroyed || !this.element) return;
      this.map = new google.maps.Map(this.element.nativeElement, {
        center: { lat: this.center.latitude, lng: this.center.longitude },
        zoom: 15,
        mapTypeControl: false,
        streetViewControl: false,
      });
      this.propertyMarker = new google.maps.Marker({
        map: this.map,
        position: { lat: this.center.latitude, lng: this.center.longitude },
        title: 'Bien sélectionné',
      });
      this.drawMarkers();
    } catch (error) {
      this.mapError =
        error instanceof Error ? error.message : 'La carte Google Maps est indisponible.';
    }
  }

  private load(): void {
    this.loading = true;
    this.error = '';
    this.overpass.getPlaces(this.center, this.radius).subscribe({
      next: (places) => {
        this.places = places;
        this.loading = false;
        this.drawMarkers();
      },
      error: (error: unknown) => {
        this.error =
          error instanceof Error ? error.message : 'Les lieux voisins sont indisponibles.';
        this.loading = false;
      },
    });
  }

  private drawMarkers(): void {
    for (const marker of this.markers) marker.setMap(null);
    this.markers.length = 0;
    if (!this.map) return;
    for (const place of this.visiblePlaces) {
      const marker = new google.maps.Marker({
        map: this.map,
        position: { lat: place.latitude, lng: place.longitude },
        title: `${place.name} · ${this.distance(place)}`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: this.color(place.category),
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
      });
      const content = document.createElement('span');
      content.textContent = `${this.icon(place.category)} ${place.name} · ${this.distance(place)}`;
      const infoWindow = new google.maps.InfoWindow({ content });
      marker.addListener('click', () => infoWindow.open({ map: this.map, anchor: marker }));
      this.markers.push(marker);
    }
  }

  private color(category: NearbyPlaceCategory): string {
    return {
      shopping: '#e18a25',
      transportation: '#397dd0',
      education: '#8a61b2',
      healthcare: '#d34a50',
      leisure: '#288a55',
    }[category];
  }
}

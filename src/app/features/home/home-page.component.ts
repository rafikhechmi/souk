import { Component, DestroyRef, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { FavoritesService } from '../properties/services/favorites.service';
import {
  Property,
  PropertyBounds,
  PropertyFilters,
  PropertyLocation,
  PropertyType,
  TransactionType,
} from '../../core/models/property.model';
import { GeoPoint, NearbyProperty, NearbySortOrder } from '../../core/models/geo.model';
import { PropertyService } from '../properties/services/property.service';
import { NearbyPropertiesService } from '../properties/services/nearby-properties.service';
import { PropertyMapComponent } from '../map/components/property-map.component';
import { LanguageService } from '../../core/services/language.service';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [FormsModule, RouterLink, PropertyMapComponent],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent implements OnInit {
  private readonly propertyService = inject(PropertyService);
  private readonly nearbyPropertiesService = inject(NearbyPropertiesService);
  readonly languageService = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild(PropertyMapComponent) private propertyMap?: PropertyMapComponent;

  readonly propertyTypes: { value: PropertyType; label: string }[] = [
    { value: 'apartment', label: 'Appartement' },
    { value: 'house', label: 'Maison' },
    { value: 'villa', label: 'Villa' },
    { value: 'studio', label: 'Studio' },
    { value: 'land', label: 'Terrain' },
    { value: 'commercial', label: 'Local commercial' },
  ];
  readonly featuredGovernorates = [
    { name: 'Tunis', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=700&q=80' },
    { name: 'Ariana', image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=700&q=80' },
    { name: 'Sousse', image: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=700&q=80' },
    { name: 'Nabeul', image: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=700&q=80' },
    { name: 'Sfax', image: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=700&q=80' },
    { name: 'Bizerte', image: 'https://images.unsplash.com/photo-1498307833015-e7b400441eb8?auto=format&fit=crop&w=700&q=80' },
  ];
  readonly featuredAgencies = [
    { id: 'darna-immo', name: 'Darna Immobilier', location: 'Tunis', listings: 18, verified: true, image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=240&q=80' },
    { id: 'maison-tunisie', name: 'Maison Tunisie', location: 'Nabeul', listings: 9, verified: false, image: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=240&q=80' },
    { id: 'sahel-habitat', name: 'Sahel Habitat', location: 'Sousse', listings: 14, verified: true, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=240&q=80' },
  ];

  filters: PropertyFilters = this.emptyFilters();
  locations: PropertyLocation[] = [];
  properties: Property[] = [];
  allProperties: Property[] = [];
  featuredProperties: Property[] = [];
  activePropertyId: string | null = null;
  selectedPropertyId: string | null = null;
  savedPropertyIds = new Set<string>();
  nearbyProperties: NearbyProperty[] = [];
  selectedProperty: Property | null = null;
  userLocation: GeoPoint | null = null;
  readonly proximityRadii = [
    { meters: 500, label: '500 m' },
    { meters: 1000, label: '1 km' },
    { meters: 2000, label: '2 km' },
    { meters: 5000, label: '5 km' },
    { meters: 10000, label: '10 km' },
  ];
  radiusMeters = 2000;
  nearbySortOrder: NearbySortOrder = 'nearest';
  locating = false;
  locationMessage = '';
  view: 'list' | 'map' = 'list';
  loading = true;
  mapBounds?: PropertyBounds;
  errorMessage = '';
  locationsError = '';

  get delegations(): string[] {
    return (
      this.locations.find((location) => location.governorate === this.filters.governorate)
        ?.delegations ?? []
    );
  }

  ngOnInit(): void {
    if (window.matchMedia('(max-width: 700px)').matches) {
      this.view = 'map';
    }
    this.savedPropertyIds = new Set(this.favorites.getIds());
    this.propertyService.getProperties().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((items) => {
      this.allProperties = items.filter((item) => !item.status || item.status === 'PUBLISHED');
      this.featuredProperties = items.filter((item) => item.featured && (!item.status || item.status === 'PUBLISHED'));
    });
    this.propertyService
      .getLocations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (locations) => {
          this.locations = locations;
          this.locationsError = '';
        },
        error: (error: unknown) => {
          this.locationsError =
            error instanceof Error ? error.message : 'Impossible de charger les localisations.';
        },
      });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const transactionType = params.get('transactionType');
      if (transactionType === 'rent' || transactionType === 'sale') {
        this.filters.transactionType = transactionType;
        this.refreshResults();
      } else {
        this.filters.transactionType = '';
        this.refreshResults();
      }
    });
  }

  selectTransaction(type: TransactionType | ''): void {
    this.filters.transactionType = type;
    this.refreshResults();
  }

  onGovernorateChange(): void {
    this.filters.delegation = '';
  }

  search(): void {
    this.refreshResults();
  }

  browseGovernorate(governorate: string): void {
    this.filters.governorate = governorate;
    this.filters.delegation = '';
    this.refreshResults();
    document.querySelector('.results-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  browseType(propertyType: PropertyType): void {
    this.filters.propertyType = propertyType;
    this.refreshResults();
    document.querySelector('.results-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  governorateCount(governorate: string): number {
    return this.allProperties.filter((property) => property.governorate === governorate).length;
  }

  resetFilters(): void {
    this.filters = this.emptyFilters();
    this.mapBounds = undefined;
    this.refreshResults();
  }

  onMapBoundsChanged(bounds: PropertyBounds): void {
    this.mapBounds = bounds;
    this.refreshResults();
  }

  onPropertySelected(id: string): void {
    this.selectedPropertyId = id;
    this.userLocation = null;
    const property =
      this.properties.find((item) => item.id === id) ??
      this.nearbyProperties.find((item) => item.property.id === id)?.property;
    if (property) {
      this.selectedProperty = property;
      this.refreshNearbyProperties();
      return;
    }

    this.propertyService
      .getPropertyById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selected) => {
        this.selectedProperty = selected ?? null;
        this.refreshNearbyProperties();
      });
  }

  filterByProperty(property: Property): void {
    this.filters = {
      ...this.emptyFilters(),
      transactionType: property.transactionType,
      governorate: property.governorate,
      delegation: property.delegation,
      propertyType: property.propertyType,
    };
    this.mapBounds = undefined;
    this.selectedPropertyId = property.id;
    this.selectedProperty = property;
    this.userLocation = null;
    this.refreshResults();
    this.refreshNearbyProperties();
  }

  openFilters(): void {
    this.view = 'list';
    setTimeout(() => {
      document.getElementById('search-filters')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  }

  selectCardProperty(property: Property): void {
    this.selectedPropertyId = property.id;
    this.selectedProperty = property;
    this.userLocation = null;
    this.locationMessage = '';
    this.refreshNearbyProperties();
    this.propertyMap?.centerOnProperty(property);
  }

  selectNearbyProperty(item: NearbyProperty): void {
    this.selectCardProperty(item.property);
  }

  onRadiusChange(): void {
    this.refreshNearbyProperties();
  }

  onNearbySortChange(order: NearbySortOrder): void {
    this.nearbySortOrder = order;
    this.refreshNearbyProperties();
  }

  locateMe(): void {
    if (!navigator.geolocation) {
      this.locationMessage = 'La géolocalisation n’est pas disponible sur cet appareil.';
      return;
    }

    this.locating = true;
    this.locationMessage = '';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location: GeoPoint = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        this.userLocation = location;
        this.selectedProperty = null;
        this.selectedPropertyId = null;
        this.locating = false;
        this.propertyMap?.centerOnLocation(location);
        this.refreshNearbyProperties();
      },
      (error) => {
        this.locating = false;
        this.locationMessage =
          error.code === error.PERMISSION_DENIED
            ? 'Autorisation de localisation refusée. Vous pouvez toujours choisir un bien sur la carte.'
            : 'Votre position est momentanément indisponible.';
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 },
    );
  }

  formatDistance(distanceMeters: number): string {
    return distanceMeters < 1000
      ? `${Math.round(distanceMeters)} m`
      : `${(distanceMeters / 1000).toFixed(1)} km`;
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  toggleSaved(id: string, event: Event): void {
    event.stopPropagation();
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url || '/' } });
      return;
    }
    this.savedPropertyIds = new Set(this.favorites.toggle(id));
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }

  typeLabel(type: PropertyType): string {
    return this.propertyTypes.find((propertyType) => propertyType.value === type)?.label ?? type;
  }

  private refreshResults(): void {
    this.loading = true;
    this.propertyService
      .searchProperties({ ...this.filters }, this.mapBounds)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.properties = result.properties;
          if (
            this.selectedPropertyId &&
            !result.properties.some((property) => property.id === this.selectedPropertyId)
          ) {
            this.selectedPropertyId = null;
          }
          this.errorMessage = '';
          this.loading = false;
        },
        error: (error: unknown) => {
          this.properties = [];
          this.errorMessage =
            error instanceof Error
              ? error.message
              : 'Une erreur est survenue pendant la recherche.';
          this.loading = false;
        },
      });
  }

  private refreshNearbyProperties(): void {
    const selectedProperty = this.selectedProperty;
    const userLocation = this.userLocation;
    const nearby$ = selectedProperty
      ? this.nearbyPropertiesService.getNearbyPropertiesByPropertyId(
          selectedProperty.id,
          this.radiusMeters,
          this.nearbySortOrder,
        )
      : userLocation
        ? this.nearbyPropertiesService.getNearbyPropertiesByLocation(
            userLocation,
            this.radiusMeters,
            this.nearbySortOrder,
          )
        : null;

    if (!nearby$) {
      this.nearbyProperties = [];
      return;
    }

    nearby$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (nearby) => (this.nearbyProperties = nearby),
      error: (error: unknown) => {
        this.nearbyProperties = [];
        this.locationMessage =
          error instanceof Error ? error.message : 'Les biens à proximité ne sont pas disponibles.';
      },
    });
  }

  private emptyFilters(): PropertyFilters {
    return {
      transactionType: '',
      governorate: '',
      delegation: '',
      propertyType: '',
      minPrice: null,
      maxPrice: null,
      bedrooms: null,
      furnished: false,
      parking: false,
    };
  }
}

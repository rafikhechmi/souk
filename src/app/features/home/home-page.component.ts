import { Component, DestroyRef, OnInit, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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

  filters: PropertyFilters = this.emptyFilters();
  locations: PropertyLocation[] = [];
  properties: Property[] = [];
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
    const saved = new Set(this.savedPropertyIds);
    if (saved.has(id)) {
      saved.delete(id);
    } else {
      saved.add(id);
    }
    this.savedPropertyIds = saved;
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

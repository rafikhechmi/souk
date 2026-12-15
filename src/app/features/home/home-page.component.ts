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
import { PropertyService } from '../properties/services/property.service';
import { PropertyMapComponent } from '../map/components/property-map.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [FormsModule, RouterLink, PropertyMapComponent],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent implements OnInit {
  private readonly propertyService = inject(PropertyService);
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
  }

  selectCardProperty(property: Property): void {
    this.selectedPropertyId = property.id;
    this.propertyMap?.centerOnProperty(property);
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

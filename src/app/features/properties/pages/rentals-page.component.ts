import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { Property, PropertyBounds, PropertyFilters, PropertyType } from '../../../core/models/property.model';
import { FavoritesService } from '../services/favorites.service';
import { PropertyService } from '../services/property.service';
import { MapSearchService } from '../../map/services/map-search.service';
import { PropertyMapComponent } from '../../map/components/property-map.component';

type RentalsSort = 'newest' | 'price-low' | 'price-high' | 'surface';
type ViewMode = 'list' | 'map';

@Component({
  selector: 'app-rentals-page',
  standalone: true,
  imports: [FormsModule, RouterLink, PropertyMapComponent],
  templateUrl: './rentals-page.component.html',
  styleUrl: './rentals-page.component.scss',
})
export class RentalsPageComponent implements OnInit {
  private readonly propertiesService = inject(PropertyService);
  private readonly mapSearch = inject(MapSearchService);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly languageService = inject(LanguageService);

  readonly propertyTypes: { value: PropertyType; label: string }[] = [
    { value: 'apartment', label: 'Appartement' },
    { value: 'house', label: 'Maison' },
    { value: 'villa', label: 'Villa' },
    { value: 'studio', label: 'Studio' },
    { value: 'colocation', label: 'Colocation' },
    { value: 'commercial', label: 'Local commercial' },
  ];

  filters: PropertyFilters = this.emptyFilters();
  allProperties: Property[] = [];
  results: Property[] = [];
  visibleProperties: Property[] = [];
  locationQuery = '';
  favoritesIds = new Set<string>();
  sort: RentalsSort = 'newest';
  pageSize = 12;
  loading = true;
  error = '';
  isColocation = false;
  viewMode: ViewMode = 'list';
  selectedPropertyId: string | null = null;
  hoveredPropertyId: string | null = null;
  activeBounds: PropertyBounds | null = null;
  mapBounds: PropertyBounds | null = null;
  mapMoved = false;

  ngOnInit(): void {
    this.favoritesIds = new Set(this.favorites.getIds());
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.isColocation = data['propertyType'] === 'colocation';
      if (this.isColocation) {
        this.filters.propertyType = 'colocation';
      }
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.locationQuery = params.get('q') ?? params.get('governorate') ?? '';
      this.filters.governorate = params.get('governorate') ?? '';
      this.filters.delegation = params.get('delegation') ?? '';
      const type = params.get('propertyType') as PropertyType | null;
      this.filters.propertyType = this.isColocation ? 'colocation' : (type ?? '');
      const maxPrice = params.get('maxPrice');
      this.filters.maxPrice = maxPrice ? Number(maxPrice) : null;
      const minPrice = params.get('minPrice');
      this.filters.minPrice = minPrice ? Number(minPrice) : null;
      this.activeBounds = null;
      this.load();
    });
  }

  load(): void {
    this.loading = true;
    this.propertiesService.getProperties().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (properties) => {
        this.allProperties = properties.filter((p) => p.transactionType === 'rent' && (!p.status || p.status === 'PUBLISHED'));
        this.search();
      },
      error: (error: unknown) => {
        this.loading = false;
        this.error = error instanceof Error ? error.message : 'Impossible de charger les annonces.';
      },
    });
  }

  search(): void {
    this.loading = true;
    this.error = '';
    this.pageSize = 12;
    const query = this.normalize(this.locationQuery);
    const source$ = this.activeBounds
      ? this.mapSearch.searchByBounds({ ...this.filters, transactionType: 'rent' }, this.activeBounds)
      : this.mapSearch.search({ ...this.filters, transactionType: 'rent' });

    source$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ properties }) => {
        const filtered = properties.filter((property) => {
          if (this.isColocation && property.propertyType !== 'colocation') return false;
          if (!query) return true;
          return this.normalize([property.governorate, property.delegation, property.neighborhood ?? '', property.address, property.title].join(' ')).includes(query);
        });
        this.results = this.sortProperties(filtered);
        this.visibleProperties = this.results.slice(0, this.pageSize);
        this.loading = false;
        this.syncSelectedProperty();
      },
      error: (error: unknown) => {
        this.results = [];
        this.visibleProperties = [];
        this.loading = false;
        this.error = error instanceof Error ? error.message : 'La recherche est momentanément indisponible.';
      },
    });
  }

  resetFilters(): void {
    this.filters = this.emptyFilters();
    if (this.isColocation) this.filters.propertyType = 'colocation';
    this.locationQuery = '';
    this.activeBounds = null;
    this.mapMoved = false;
    this.search();
  }

  showMore(): void {
    this.pageSize += 12;
    this.visibleProperties = this.results.slice(0, this.pageSize);
  }

  changeSort(sort: RentalsSort): void {
    this.sort = sort;
    this.results = this.sortProperties(this.results);
    this.visibleProperties = this.results.slice(0, this.pageSize);
  }

  onMapBoundsChanged(bounds: PropertyBounds): void {
    this.mapBounds = bounds;
    this.mapMoved = true;
  }

  searchThisArea(bounds: PropertyBounds): void {
    this.activeBounds = bounds;
    this.mapMoved = false;
    this.search();
  }

  selectProperty(id: string): void {
    this.selectedPropertyId = id;
  }

  hoverProperty(id: string | null): void {
    this.hoveredPropertyId = id;
  }

  openProperty(property: Property): void {
    void this.router.navigate(['/properties', property.id]);
  }

  setViewMode(mode: ViewMode): void {
    this.viewMode = mode;
  }

  clearAreaFilter(): void {
    this.activeBounds = null;
    this.mapMoved = false;
    this.search();
  }

  toggleFavorite(id: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url || '/rentals' } });
      return;
    }
    this.favoritesIds = new Set(this.favorites.toggle(id));
  }

  isFavorite(id: string): boolean {
    return this.favoritesIds.has(id);
  }

  hasCoords(property: Property): boolean {
    return Number.isFinite(property.latitude) && Number.isFinite(property.longitude) && !(property.latitude === 0 && property.longitude === 0);
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  typeLabel(type: PropertyType): string {
    const labels: Record<PropertyType, string> = { apartment: 'Appartement', house: 'Maison', villa: 'Villa', studio: 'Studio', land: 'Terrain', commercial: 'Local commercial', colocation: 'Colocation' };
    return labels[type] ?? type;
  }

  statusLabel(property: Property): string {
    if (property.available === 'rented') return 'Loué';
    if (property.available === 'soon') return 'Bientôt disponible';
    return 'Disponible';
  }

  statusClass(property: Property): string {
    if (property.available === 'rented') return 'status-rented';
    if (property.available === 'soon') return 'status-soon';
    return 'status-available';
  }

  publishedLabel(date: string): string {
    const diff = Date.now() - new Date(date).getTime();
    const days = Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
    if (days === 0) return "Publié aujourd'hui";
    if (days === 1) return 'Publié il y a 1 jour';
    if (days < 30) return `Publié il y a ${days} jours`;
    const months = Math.floor(days / 30);
    return months === 1 ? 'Publié il y a 1 mois' : `Publié il y a ${months} mois`;
  }

  trackById(_: number, item: Property): string {
    return item.id;
  }

  private syncSelectedProperty(): void {
    if (this.selectedPropertyId && !this.results.some((p) => p.id === this.selectedPropertyId)) {
      this.selectedPropertyId = null;
    }
  }

  private sortProperties(properties: Property[]): Property[] {
    return [...properties].sort((a, b) => {
      switch (this.sort) {
        case 'price-low': return a.price - b.price;
        case 'price-high': return b.price - a.price;
        case 'surface': return b.surface - a.surface;
        default: return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr').trim();
  }

  private emptyFilters(): PropertyFilters {
    return { transactionType: 'rent', governorate: '', delegation: '', propertyType: '', minPrice: null, maxPrice: null, bedrooms: null, furnished: false, parking: false };
  }
}

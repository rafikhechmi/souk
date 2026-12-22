import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { FavoritesService } from '../properties/services/favorites.service';
import { Property, PropertyFilters, PropertyLocation, PropertyType } from '../../core/models/property.model';
import { PropertyService } from '../properties/services/property.service';
import { LanguageService } from '../../core/services/language.service';

interface CityCard { name: string; governorate: string; image: string; count: number; }

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent implements OnInit {
  private readonly propertyService = inject(PropertyService);
  readonly languageService = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly propertyTypes: { value: PropertyType; label: string }[] = [
    { value: 'apartment', label: 'Appartement' },
    { value: 'house', label: 'Maison' },
    { value: 'villa', label: 'Villa' },
    { value: 'studio', label: 'Studio' },
    { value: 'colocation', label: 'Colocation' },
    { value: 'commercial', label: 'Local commercial' },
  ];

  readonly quickCities = [
    { name: 'Tunis', governorate: 'Tunis', image: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=900&q=80' },
    { name: 'La Marsa', governorate: 'Tunis', image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=80' },
    { name: 'Ariana', governorate: 'Ariana', image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80' },
    { name: 'Sousse', governorate: 'Sousse', image: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80' },
    { name: 'Nabeul', governorate: 'Nabeul', image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80' },
    { name: 'Sfax', governorate: 'Sfax', image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80' },
  ];

  search = { query: '', propertyType: '' as PropertyType | '', maxPrice: null as number | null };
  locations: PropertyLocation[] = [];
  allProperties: Property[] = [];
  latestProperties: Property[] = [];
  popularProperties: Property[] = [];
  cityCards: CityCard[] = [];
  savedPropertyIds = new Set<string>();
  loading = true;
  activeCategory: PropertyType | '' = '';

  ngOnInit(): void {
    this.savedPropertyIds = new Set(this.favorites.getIds());
    this.propertyService.getLocations().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((locations) => (this.locations = locations));

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadProperties());
  }

  loadProperties(): void {
    this.loading = true;
    this.propertyService.getProperties().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => {
        this.allProperties = items.filter((item) => (!item.status || item.status === 'PUBLISHED') && item.transactionType === 'rent');
        this.applyFilters();
        this.buildCityCards();
        this.loading = false;
      },
      error: () => {
        this.allProperties = [];
        this.latestProperties = [];
        this.popularProperties = [];
        this.loading = false;
      },
    });
  }

  applyFilters(): void {
    const q = this.normalize(this.search.query);
    const filtered = this.allProperties.filter((property) => {
      if (this.activeCategory && property.propertyType !== this.activeCategory) return false;
      if (this.search.propertyType && property.propertyType !== this.search.propertyType) return false;
      if (this.search.maxPrice !== null && property.price > this.search.maxPrice) return false;
      if (q) {
        const hay = this.normalize([property.governorate, property.delegation, property.neighborhood ?? '', property.address, property.title].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    this.latestProperties = [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    this.popularProperties = [...filtered]
      .sort((a, b) => Number(b.featured) - Number(a.featured) || (b.views ?? 0) - (a.views ?? 0) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }

  submitSearch(): void {
    const queryParams: Record<string, string> = {};
    if (this.search.query.trim()) queryParams['q'] = this.search.query.trim();
    if (this.search.propertyType) queryParams['propertyType'] = this.search.propertyType;
    if (this.search.maxPrice !== null) queryParams['maxPrice'] = String(this.search.maxPrice);
    void this.router.navigate(['/rentals'], { queryParams });
  }

  setCategory(type: PropertyType | ''): void {
    this.activeCategory = type;
    this.applyFilters();
  }

  browseCity(governorate: string): void {
    void this.router.navigate(['/rentals'], { queryParams: { governorate } });
  }

  toggleSaved(id: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url || '/' } });
      return;
    }
    this.savedPropertyIds = new Set(this.favorites.toggle(id));
  }

  isSaved(id: string): boolean {
    return this.savedPropertyIds.has(id);
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(price);
  }

  typeLabel(type: PropertyType): string {
    const labels: Record<PropertyType, string> = {
      apartment: 'Appartement',
      house: 'Maison',
      villa: 'Villa',
      studio: 'Studio',
      land: 'Terrain',
      commercial: 'Local commercial',
      colocation: 'Colocation',
    };
    return labels[type];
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

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  trackById(_: number, item: Property): string {
    return item.id;
  }

  private buildCityCards(): void {
    this.cityCards = this.quickCities.map((city) => ({
      ...city,
      count: this.allProperties.filter((property) => property.governorate === city.governorate).length,
    }));
  }

  private normalize(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('fr')
      .trim();
  }
}

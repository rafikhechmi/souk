import { AsyncPipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { GeoPoint } from '../../../core/models/geo.model';
import { Property, PropertyType } from '../../../core/models/property.model';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { FavoritesService } from '../services/favorites.service';
import { PropertyService } from '../services/property.service';
import { NearbyPlacesComponent } from '../../map/components/nearby-places.component';
import { PropertyDiscussionComponent } from '../components/property-discussion.component';

@Component({
  selector: 'app-property-detail-page',
  standalone: true,
  imports: [AsyncPipe, DecimalPipe, RouterLink, NearbyPlacesComponent, PropertyDiscussionComponent],
  templateUrl: './property-detail-page.component.html',
  styleUrl: './property-detail-page.component.scss',
})
export class PropertyDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly propertyService = inject(PropertyService);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly router = inject(Router);
  readonly languageService = inject(LanguageService);
  savedPropertyIds = new Set(this.favorites.getIds());
  shareMessage = '';
  selectedImage = 0;

  readonly property$ = this.route.paramMap.pipe(
    map((params) => params.get('id') ?? ''),
    switchMap((id) => this.propertyService.getPropertyById(id)),
  );

  propertyTypeLabel(type: PropertyType): string {
    const labels: Record<PropertyType, string> = {
      apartment: 'Appartement',
      house: 'Maison',
      villa: 'Villa',
      studio: 'Studio',
      land: 'Terrain',
      commercial: 'Local commercial',
      colocation: 'Colocation',
    };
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

  locationLabel(property: Property): string {
    return [property.neighborhood, property.delegation, property.governorate].filter(Boolean).join(', ');
  }

  hasCoords(property: Property): boolean {
    return Number.isFinite(property.latitude) && Number.isFinite(property.longitude) && !(property.latitude === 0 && property.longitude === 0);
  }

  whatsappNumber(property: Property): string {
    return (property.whatsapp ?? property.ownerPhone).replace(/[^\d+]/g, '').replace('+', '');
  }

  toggleFavorite(id: string): void {
    if (!this.auth.isAuthenticated()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.savedPropertyIds = new Set(this.favorites.toggle(id));
  }

  isSaved(id: string): boolean {
    return this.savedPropertyIds.has(id);
  }

  async shareProperty(property: Property): Promise<void> {
    this.shareMessage = '';
    const url = new URL(`/properties/${encodeURIComponent(property.id)}`, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title: property.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        this.shareMessage = 'Lien copié.';
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      this.shareMessage = 'Impossible de partager ce lien depuis cet appareil.';
    }
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }
}

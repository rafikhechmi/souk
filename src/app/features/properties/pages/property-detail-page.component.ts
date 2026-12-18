import { AsyncPipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { PropertyType } from '../../../core/models/property.model';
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
    };
    return labels[type];
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Property, PropertyStatus } from '../../../core/models/property.model';
import { PropertyService } from '../services/property.service';

@Component({
  selector: 'app-my-properties-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './my-properties-page.component.html',
  styleUrl: './property-pages.scss',
})
export class MyPropertiesPageComponent implements OnInit {
  private readonly service = inject(PropertyService);
  properties: Property[] = [];
  filter: PropertyStatus | 'ALL' = 'ALL';
  errorMessage = '';
  readonly statuses: { value: PropertyStatus | 'ALL'; label: string }[] = [
    { value: 'ALL', label: 'Tous les statuts' }, { value: 'DRAFT', label: 'Brouillon' },
    { value: 'PENDING', label: 'En attente' }, { value: 'PUBLISHED', label: 'Publié' },
    { value: 'REJECTED', label: 'Refusé' }, { value: 'RENTED', label: 'Loué' }, { value: 'SOLD', label: 'Vendu' },
  ];
  get filtered(): Property[] {
    return this.filter === 'ALL' ? this.properties : this.properties.filter((item) => (item.status ?? 'PUBLISHED') === this.filter);
  }
  ngOnInit(): void { this.refresh(); }
  refresh(): void { this.service.getMyProperties().subscribe((items) => (this.properties = items)); }
  label(status?: PropertyStatus): string { return this.statuses.find((item) => item.value === (status ?? 'PUBLISHED'))?.label ?? 'Publié'; }
  toggle(property: Property): void {
    try {
      this.service.updateOwnedProperty(property.id, (item) => ({ ...item, status: item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' })).subscribe(() => this.refresh());
    } catch (error) { this.errorMessage = error instanceof Error ? error.message : 'Mise à jour impossible.'; }
  }
  delete(property: Property): void {
    if (!confirm(`Supprimer « ${property.title} » ?`)) return;
    try { this.service.deleteOwnedProperty(property.id).subscribe(() => this.refresh()); }
    catch (error) { this.errorMessage = error instanceof Error ? error.message : 'Suppression impossible.'; }
  }
}

import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Property } from '../../../core/models/property.model';
import { FavoritesService } from '../services/favorites.service';
import { PropertyService } from '../services/property.service';

@Component({
  selector: 'app-favorites-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="workspace"><header><p class="eyebrow">VOTRE SÉLECTION</p><h1>Mes favoris</h1><p>Retrouvez les biens que vous avez enregistrés.</p></header>
      @if (!properties.length) { <section class="empty-box"><h2>Aucun favori pour le moment</h2><p>Enregistrez des biens depuis la recherche pour les retrouver ici.</p><a routerLink="/">Explorer les annonces</a></section> }
      <div class="owned-list">@for (property of properties; track property.id) { <article class="owned-card"><img [src]="property.images[0]" [alt]="property.title"><div class="owned-content"><h2>{{ property.title }}</h2><p>{{ property.delegation }}, {{ property.governorate }}</p><strong>{{ property.price }} TND</strong><div class="owned-actions"><a [routerLink]="['/properties', property.id]">Voir le bien</a><button type="button" class="danger" (click)="remove(property.id)">Retirer</button></div></div></article> }</div>
    </main>`,
  styleUrl: './property-pages.scss',
})
export class FavoritesPageComponent implements OnInit {
  private readonly favorites = inject(FavoritesService);
  private readonly propertiesService = inject(PropertyService);
  properties: Property[] = [];
  ngOnInit(): void { this.refresh(); }
  remove(id: string): void { this.favorites.toggle(id); this.refresh(); }
  private refresh(): void {
    const ids = this.favorites.getIds();
    this.propertiesService.getProperties().subscribe((items) => (this.properties = items.filter((item) => ids.includes(item.id))));
  }
}

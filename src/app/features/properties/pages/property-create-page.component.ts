import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { AuthService } from '../../../core/services/auth.service';
import { Property, PropertyType, TransactionType } from '../../../core/models/property.model';
import { LeafletMapService } from '../../map/services/leaflet-map.service';
import { PropertyService } from '../services/property.service';

@Component({
  selector: 'app-property-create-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe],
  templateUrl: './property-create-page.component.html',
  styleUrl: './property-pages.scss',
})
export class PropertyCreatePageComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly properties = inject(PropertyService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly leafletMaps = inject(LeafletMapService);
  @ViewChild('mapElement') private mapElement?: ElementRef<HTMLDivElement>;
  private map?: L.Map;
  private marker?: L.Marker;
  readonly types: { value: PropertyType; label: string }[] = [
    { value: 'apartment', label: 'Appartement' },
    { value: 'house', label: 'Maison' },
    { value: 'villa', label: 'Villa' },
    { value: 'land', label: 'Terrain' },
    { value: 'studio', label: 'Studio' },
    { value: 'commercial', label: 'Local commercial' },
  ];
  readonly governorates = [
    'Tunis',
    'Ariana',
    'Ben Arous',
    'Manouba',
    'Nabeul',
    'Sousse',
    'Sfax',
    'Bizerte',
    'Monastir',
    'Gabès',
    'Kairouan',
    'Kasserine',
    'Gafsa',
    'Mahdia',
    'Médenine',
    'Jendouba',
    'Kef',
    'Siliana',
    'Zaghouan',
    'Béja',
    'Tozeur',
    'Kébili',
    'Tataouine',
    'Sidi Bouzid',
  ];
  readonly form = this.fb.nonNullable.group({
    transactionType: ['rent' as TransactionType, Validators.required],
    propertyType: ['apartment' as PropertyType, Validators.required],
    title: ['', [Validators.required, Validators.minLength(8)]],
    description: ['', [Validators.required, Validators.minLength(30)]],
    governorate: ['Tunis', Validators.required],
    delegation: ['', Validators.required],
    address: ['', Validators.required],
    latitude: [36.8065, Validators.required],
    longitude: [10.1815, Validators.required],
    price: [0, [Validators.required, Validators.min(1)]],
    bedrooms: [1, Validators.min(0)],
    bathrooms: [1, Validators.min(0)],
    surface: [1, [Validators.required, Validators.min(1)]],
    furnished: [false],
    parking: [false],
    phone: ['', [Validators.required, Validators.pattern(/^\+?216\d{8}$/)]],
  });
  step = 1;
  errorMessage = '';
  mapError = '';
  imageData: string[] = [];
  private readonly id = this.route.snapshot.queryParamMap.get('id');
  editing?: Property;

  get publisherName(): string {
    const user = this.auth.getCurrentUser();
    if (!user) return '';
    return user.accountType === 'COMPANY'
      ? user.companyProfile?.companyName || `${user.firstName} ${user.lastName}`
      : `${user.firstName} ${user.lastName}`;
  }

  get publisherType(): string {
    return this.auth.getCurrentUser()?.accountType === 'COMPANY' ? 'Agence' : 'Particulier';
  }

  ngOnInit(): void {
    if (this.id) {
      this.properties.getMyProperties().subscribe((items) => {
        this.editing = items.find((item) => item.id === this.id);
        if (!this.editing) {
          this.errorMessage = 'Cette annonce ne vous appartient pas ou est introuvable.';
          return;
        }
        this.form.patchValue(this.editing);
        this.imageData = [...this.editing.images];
      });
    } else {
      const user = this.auth.getCurrentUser();
      if (user) this.form.controls.phone.setValue(user.phone);
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = undefined;
  }

  next(): void {
    this.errorMessage = '';
    if (!this.validStep()) {
      this.form.markAllAsTouched();
      this.errorMessage = 'Complétez les champs obligatoires de cette étape.';
      return;
    }
    this.step = Math.min(8, this.step + 1);
    if (this.step === 4) setTimeout(() => this.initializeMap(), 0);
  }

  previous(): void {
    this.step = Math.max(1, this.step - 1);
  }

  selectLocation(event: L.LeafletMouseEvent): void {
    const latitude = Number(event.latlng.lat.toFixed(6));
    const longitude = Number(event.latlng.lng.toFixed(6));
    this.form.patchValue({ latitude, longitude });
    this.placeMarker(latitude, longitude);
  }

  handleImages(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).slice(0, 8 - this.imageData.length);
    for (const file of files) {
      if (!file.type.startsWith('image/') || file.size > 500_000) {
        this.errorMessage = 'Choisissez des images de 500 Ko maximum.';
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') this.imageData = [...this.imageData, reader.result];
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }

  removeImage(index: number): void {
    this.imageData = this.imageData.filter((_, i) => i !== index);
  }

  save(draft: boolean): void {
    this.errorMessage = '';
    if (!draft && !this.form.valid) {
      this.form.markAllAsTouched();
      this.errorMessage = 'Complétez toutes les informations avant de publier.';
      this.step = this.firstInvalidStep();
      if (this.step === 4) setTimeout(() => this.initializeMap(), 0);
      return;
    }
    const user = this.auth.getCurrentUser();
    if (!user) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/properties/create' } });
      return;
    }
    const value = this.form.getRawValue();
    const property: Property = {
      ...(this.editing ?? {
        id: globalThis.crypto?.randomUUID?.() ?? `property-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
        featured: false,
        views: 0,
      }),
      title: value.title,
      description: value.description,
      transactionType: value.transactionType,
      propertyType: value.propertyType,
      price: value.price,
      currency: 'TND',
      governorate: value.governorate,
      delegation: value.delegation,
      address: value.address,
      latitude: value.latitude,
      longitude: value.longitude,
      bedrooms: value.bedrooms,
      bathrooms: value.bathrooms,
      surface: value.surface,
      furnished: value.furnished,
      parking: value.parking,
      images: this.imageData,
      ownerName:
        user.accountType === 'COMPANY'
          ? user.companyProfile?.companyName || `${user.firstName} ${user.lastName}`
          : `${user.firstName} ${user.lastName}`,
      ownerPhone: value.phone,
      ownerId: user.id,
      status: draft ? 'DRAFT' : 'PUBLISHED',
    };
    try {
      this.properties.saveProperty(property).subscribe();
      void this.router.navigate(['/my-properties']);
    } catch (error) {
      this.errorMessage =
        error instanceof Error ? error.message : 'L’annonce n’a pas pu être enregistrée.';
    }
  }

  private validStep(): boolean {
    const fields: Record<number, string[]> = {
      1: ['transactionType'],
      2: ['propertyType'],
      3: ['title', 'description'],
      4: ['governorate', 'delegation', 'address', 'latitude', 'longitude'],
      5: ['price', 'bedrooms', 'bathrooms', 'surface'],
      6: [],
      7: ['phone'],
      8: [],
    };
    return (fields[this.step] ?? []).every((name) => this.form.get(name)?.valid);
  }

  private firstInvalidStep(): number {
    for (let candidate = 1; candidate <= 7; candidate++) {
      this.step = candidate;
      if (!this.validStep()) return candidate;
    }
    return 8;
  }

  private initializeMap(): void {
    if (!this.mapElement || this.map) return;
    this.mapError = '';
    try {
      const value = this.form.getRawValue();
      this.map = this.leafletMaps.createMap(
        this.mapElement.nativeElement,
        [value.latitude, value.longitude],
        13,
        (status) => {
          this.mapError =
            status === 'error'
              ? 'Certaines tuiles de la carte ne sont pas disponibles. Vérifiez votre connexion.'
              : status === 'loaded'
                ? ''
                : this.mapError;
        },
      );
      this.map.on('click', (event: L.LeafletMouseEvent) => this.selectLocation(event));
      this.placeMarker(value.latitude, value.longitude);
      setTimeout(() => this.map?.invalidateSize(), 0);
    } catch (error) {
      this.mapError =
        error instanceof Error ? error.message : 'La carte est momentanément indisponible.';
    }
  }

  private placeMarker(latitude: number, longitude: number): void {
    if (!this.map) return;
    const position: L.LatLngExpression = [latitude, longitude];
    if (this.marker) {
      this.marker.setLatLng(position);
    } else {
      this.marker = L.marker(position, {
        draggable: true,
        icon: L.divIcon({
          className: 'property-location-marker',
          html: '<span></span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        }),
      }).addTo(this.map);
      this.marker.on('dragend', (event: L.DragEndEvent) => {
        const point = event.target.getLatLng();
        if (point) {
          this.form.patchValue({
            latitude: Number(point.lat.toFixed(6)),
            longitude: Number(point.lng.toFixed(6)),
          });
        }
      });
    }
    this.map.panTo(position);
  }
}

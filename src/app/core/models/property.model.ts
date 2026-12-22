export type TransactionType = 'rent' | 'sale';

export type PropertyType = 'apartment' | 'house' | 'villa' | 'studio' | 'land' | 'commercial' | 'colocation';
export type PropertyStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'RENTED' | 'SOLD';
export type AvailabilityStatus = 'available' | 'soon' | 'rented';

export interface Property {
  id: string;
  title: string;
  description: string;
  transactionType: TransactionType;
  propertyType: PropertyType;
  price: number;
  currency: 'TND';
  governorate: string;
  delegation: string;
  address: string;
  neighborhood?: string;
  latitude: number;
  longitude: number;
  bedrooms: number;
  bathrooms: number;
  surface: number;
  furnished: boolean;
  parking: boolean;
  petsAllowed?: boolean;
  garden?: boolean;
  balcony?: boolean;
  airConditioning?: boolean;
  images: string[];
  ownerName: string;
  ownerPhone: string;
  whatsapp?: string;
  chargesIncluded?: boolean;
  negotiable?: boolean;
  available?: AvailabilityStatus;
  createdAt: string;
  featured: boolean;
  ownerId?: string;
  status?: PropertyStatus;
  views?: number;
}

export interface PropertyFilters {
  transactionType: TransactionType | '';
  governorate: string;
  delegation: string;
  propertyType: PropertyType | '';
  minPrice: number | null;
  maxPrice: number | null;
  bedrooms: number | null;
  furnished: boolean;
  parking: boolean;
  maxBedrooms?: number | null;
  bathrooms?: number | null;
  minSurface?: number | null;
  maxSurface?: number | null;
  petsAllowed?: boolean;
  garden?: boolean;
  balcony?: boolean;
  airConditioning?: boolean;
}

export interface PropertyBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface SearchResult {
  properties: Property[];
  total: number;
}

export interface PropertyLocation {
  governorate: string;
  delegations: string[];
}

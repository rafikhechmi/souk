export type TransactionType = 'rent' | 'sale';

export type PropertyType = 'apartment' | 'house' | 'villa' | 'studio' | 'land' | 'commercial';
export type PropertyStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'RENTED' | 'SOLD';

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
  latitude: number;
  longitude: number;
  bedrooms: number;
  bathrooms: number;
  surface: number;
  furnished: boolean;
  parking: boolean;
  images: string[];
  ownerName: string;
  ownerPhone: string;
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

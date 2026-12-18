export interface Agency {
  id: string;
  name: string;
  logo: string;
  description: string;
  address: string;
  governorate: string;
  phone: string;
  email: string;
  website: string;
  verified: boolean;
  publishedListings: number;
}

export interface AgencyReview {
  id: string;
  agencyId: string;
  userId: string;
  author: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export interface AgencyQuestion {
  id: string;
  agencyId: string;
  parentId: string | null;
  authorId: string;
  author: string;
  accountType: 'Particulier' | 'Agence';
  message: string;
  createdAt: string;
}

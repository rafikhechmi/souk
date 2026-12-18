export interface PropertyComment {
  id: string;
  propertyId: string;
  parentId: string | null;
  authorId: string;
  author: string;
  accountType: 'Particulier' | 'Agence';
  message: string;
  createdAt: string;
  reportedBy: string[];
  hidden: boolean;
}

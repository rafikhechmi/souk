export type AccountType = 'INDIVIDUAL' | 'COMPANY';
export type UserRole = 'TENANT' | 'OWNER' | 'AGENCY' | 'ADMIN';
export type CompanyVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface CompanyProfile {
  companyName: string;
  registrationNumber: string;
  contactPerson: {
    firstName: string;
    lastName: string;
  };
  address: string;
  governorate: string;
  verificationStatus: CompanyVerificationStatus;
}

export interface User {
  id: string;
  accountType: AccountType;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
  companyProfile?: CompanyProfile;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface IndividualRegistration {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}

export interface CompanyRegistration {
  companyName: string;
  registrationNumber: string;
  contactFirstName: string;
  contactLastName: string;
  email: string;
  phone: string;
  address: string;
  governorate: string;
  password: string;
}

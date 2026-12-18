import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import {
  CompanyRegistration,
  IndividualRegistration,
  LoginCredentials,
  User,
} from '../models/auth.model';

interface MockCredential {
  password: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly storageKey = 'darna.mock.session';
  private readonly usersByEmail = new Map<string, MockCredential>();
  private readonly currentUserSubject = new BehaviorSubject<User | null>(this.restoreUser());
  readonly user$ = this.currentUserSubject.asObservable();

  constructor(private readonly router: Router) {
    const demoUser: User = {
      id: 'demo-individual',
      accountType: 'INDIVIDUAL',
      firstName: 'Amine',
      lastName: 'Ben Salem',
      email: 'demo@darna.tn',
      phone: '+21620123456',
      role: 'TENANT',
      createdAt: '2025-01-01',
    };
    const demoAgency: User = {
      id: 'demo-agency',
      accountType: 'COMPANY',
      firstName: 'Darna',
      lastName: 'Agence',
      email: 'agence@darna.tn',
      phone: '+21671123456',
      role: 'AGENCY',
      createdAt: '2025-01-01',
      companyProfile: {
        companyName: 'Darna Immobilier',
        registrationNumber: 'MF-1234567-A',
        contactPerson: { firstName: 'Darna', lastName: 'Agence' },
        address: 'Centre Urbain Nord, Tunis',
        governorate: 'Tunis',
        verificationStatus: 'VERIFIED',
      },
    };
    const demoAdmin: User = {
      id: 'demo-admin',
      accountType: 'INDIVIDUAL',
      firstName: 'Admin',
      lastName: 'Darna',
      email: 'admin@darna.tn',
      phone: '+21670123456',
      role: 'ADMIN',
      createdAt: '2025-01-01',
    };

    this.usersByEmail.set(demoUser.email, { password: 'DarnaDemo123!', user: demoUser });
    this.usersByEmail.set(demoAgency.email, { password: 'DarnaDemo123!', user: demoAgency });
    this.usersByEmail.set(demoAdmin.email, { password: 'DarnaDemo123!', user: demoAdmin });
  }

  login(credentials: LoginCredentials): Observable<User> {
    const email = credentials.email.trim().toLocaleLowerCase();
    const account = this.usersByEmail.get(email);

    if (!account || account.password !== credentials.password) {
      return throwError(() => new Error('Adresse e-mail ou mot de passe incorrect.'));
    }

    this.setCurrentUser(account.user, credentials.rememberMe);
    return of(account.user);
  }

  registerIndividual(registration: IndividualRegistration): Observable<User> {
    const email = registration.email.trim().toLocaleLowerCase();
    if (this.usersByEmail.has(email)) {
      return throwError(() => new Error('Un compte existe déjà avec cette adresse e-mail.'));
    }

    const user: User = {
      id: this.createId(),
      accountType: 'INDIVIDUAL',
      firstName: registration.firstName.trim(),
      lastName: registration.lastName.trim(),
      email,
      phone: registration.phone,
      role: 'OWNER',
      createdAt: new Date().toISOString(),
    };

    this.usersByEmail.set(email, { password: registration.password, user });
    this.setCurrentUser(user, false);
    return of(user);
  }

  registerCompany(registration: CompanyRegistration): Observable<User> {
    const email = registration.email.trim().toLocaleLowerCase();
    if (this.usersByEmail.has(email)) {
      return throwError(() => new Error('Un compte existe déjà avec cette adresse e-mail.'));
    }

    const user: User = {
      id: this.createId(),
      accountType: 'COMPANY',
      firstName: registration.contactFirstName.trim(),
      lastName: registration.contactLastName.trim(),
      email,
      phone: registration.phone,
      role: 'AGENCY',
      createdAt: new Date().toISOString(),
      companyProfile: {
        companyName: registration.companyName.trim(),
        registrationNumber: registration.registrationNumber.trim(),
        contactPerson: {
          firstName: registration.contactFirstName.trim(),
          lastName: registration.contactLastName.trim(),
        },
        address: registration.address.trim(),
        governorate: registration.governorate,
        verificationStatus: 'PENDING',
      },
    };

    this.usersByEmail.set(email, { password: registration.password, user });
    this.setCurrentUser(user, false);
    return of(user);
  }

  logout(): void {
    this.clearSavedUser();
    this.currentUserSubject.next(null);
    void this.router.navigate(['/login']);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null;
  }

  updateProfile(updated: User): void {
    const current = this.getCurrentUser();
    if (!current || current.id !== updated.id) {
      throw new Error('Impossible de modifier ce profil.');
    }
    this.usersByEmail.set(updated.email.toLocaleLowerCase(), {
      password: this.usersByEmail.get(current.email.toLocaleLowerCase())?.password ?? '',
      user: updated,
    });
    this.setCurrentUser(updated, this.hasRememberedSession());
  }

  private setCurrentUser(user: User, remember: boolean): void {
    this.currentUserSubject.next(user);
    this.clearSavedUser();
    const storage = remember ? this.getLocalStorage() : this.getSessionStorage();
    storage?.setItem(this.storageKey, JSON.stringify(user));
  }

  private restoreUser(): User | null {
    const stored =
      this.getLocalStorage()?.getItem(this.storageKey) ??
      this.getSessionStorage()?.getItem(this.storageKey);
    if (!stored) return null;

    try {
      const parsed: unknown = JSON.parse(stored);
      if (this.isUser(parsed)) return parsed;
    } catch {
      this.clearSavedUser();
    }
    return null;
  }

  private isUser(value: unknown): value is User {
    if (!value || typeof value !== 'object') return false;
    const user = value as Partial<User>;
    return (
      typeof user.id === 'string' &&
      typeof user.email === 'string' &&
      (user.accountType === 'INDIVIDUAL' || user.accountType === 'COMPANY') &&
      typeof user.role === 'string'
    );
  }

  private clearSavedUser(): void {
    this.getLocalStorage()?.removeItem(this.storageKey);
    this.getSessionStorage()?.removeItem(this.storageKey);
  }

  private hasRememberedSession(): boolean {
    return this.getLocalStorage()?.getItem(this.storageKey) !== null;
  }

  private getLocalStorage(): Storage | undefined {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  }

  private getSessionStorage(): Storage | undefined {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  }

  private createId(): string {
    return globalThis.crypto?.randomUUID?.() ?? `user-${Date.now()}-${Math.random()}`;
  }
}

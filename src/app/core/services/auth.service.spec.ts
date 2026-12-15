import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService({ navigate: vi.fn() } as unknown as Router);
  });

  it('authenticates the demo account without persisting its password', () => {
    let signedInEmail = '';
    service
      .login({ email: 'demo@darna.tn', password: 'DarnaDemo123!', rememberMe: true })
      .subscribe((user) => (signedInEmail = user.email));

    expect(signedInEmail).toBe('demo@darna.tn');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.getCurrentUser()).not.toHaveProperty('password');
  });

  it('registers companies with pending verification and rejects duplicate emails', () => {
    let verificationStatus = '';
    const registration = {
      companyName: 'Agence Test',
      registrationNumber: 'MF-123',
      contactFirstName: 'Sana',
      contactLastName: 'Ben Ali',
      email: 'contact@agence.test',
      phone: '+21620123456',
      address: 'Tunis',
      governorate: 'Tunis',
      password: 'SecurePass123!',
    };
    service.registerCompany(registration).subscribe((user) => {
      verificationStatus = user.companyProfile?.verificationStatus ?? '';
    });

    expect(verificationStatus).toBe('PENDING');
    let duplicateError = '';
    service
      .registerCompany(registration)
      .subscribe({ error: (error: Error) => (duplicateError = error.message) });
    expect(duplicateError).toContain('existe déjà');
  });

  it('registers individual accounts and accepts the password for the current mock session', () => {
    let accountType = '';
    service
      .registerIndividual({
        firstName: 'Nour',
        lastName: 'Gharbi',
        email: 'nour@example.tn',
        phone: '+21620123456',
        password: 'SecurePass123!',
      })
      .subscribe((user) => (accountType = user.accountType));

    expect(accountType).toBe('INDIVIDUAL');
    service.logout();

    let signedIn = false;
    service
      .login({ email: 'nour@example.tn', password: 'SecurePass123!', rememberMe: false })
      .subscribe(() => (signedIn = true));
    expect(signedIn).toBe(true);
  });

  it('logs out and clears the active user', () => {
    service
      .login({ email: 'demo@darna.tn', password: 'DarnaDemo123!', rememberMe: false })
      .subscribe();
    service.logout();
    expect(service.getCurrentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });
});

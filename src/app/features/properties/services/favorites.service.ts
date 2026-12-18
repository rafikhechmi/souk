import { Injectable } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly storageKey = 'darna.mock.favorites';
  constructor(private readonly auth: AuthService) {}

  getIds(): string[] {
    const user = this.auth.getCurrentUser();
    if (!user || typeof localStorage === 'undefined') return [];
    try {
      const all = JSON.parse(localStorage.getItem(this.storageKey) ?? '{}') as Record<string, unknown>;
      const ids = all[user.id];
      return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  toggle(id: string): string[] {
    const user = this.auth.getCurrentUser();
    if (!user) throw new Error('Connectez-vous pour enregistrer vos favoris.');
    const ids = new Set(this.getIds());
    if (ids.has(id)) ids.delete(id); else ids.add(id);
    if (typeof localStorage !== 'undefined') {
      const all = JSON.parse(localStorage.getItem(this.storageKey) ?? '{}') as Record<string, unknown>;
      all[user.id] = [...ids];
      localStorage.setItem(this.storageKey, JSON.stringify(all));
    }
    return [...ids];
  }
}

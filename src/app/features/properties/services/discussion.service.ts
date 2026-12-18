import { Injectable } from '@angular/core';
import { PropertyComment } from '../../../core/models/discussion.model';
import { AuthService } from '../../../core/services/auth.service';

@Injectable({ providedIn: 'root' })
export class DiscussionService {
  private readonly storageKey = 'darna.mock.property-comments';
  constructor(private readonly auth: AuthService) {}
  getComments(propertyId: string): PropertyComment[] {
    return this.read().filter((comment) => comment.propertyId === propertyId && !comment.hidden);
  }
  post(propertyId: string, message: string, parentId: string | null = null, ownerId?: string): PropertyComment {
    const user = this.auth.getCurrentUser();
    if (!user) throw new Error('Connectez-vous pour participer à la discussion.');
    if (parentId && (!ownerId || ownerId !== user.id)) {
      throw new Error('Seul le propriétaire de cette annonce peut y répondre.');
    }
    const normalized = message.trim();
    if (normalized.length < 3 || normalized.length > 1000) throw new Error('Le message doit contenir entre 3 et 1 000 caractères.');
    const comment: PropertyComment = {
      id: this.id(), propertyId, parentId, authorId: user.id,
      author: `${user.firstName} ${user.lastName}`,
      accountType: user.accountType === 'COMPANY' ? 'Agence' : 'Particulier',
      message: normalized, createdAt: new Date().toISOString(), reportedBy: [], hidden: false,
    };
    this.write([...this.read(), comment]);
    return comment;
  }
  edit(id: string, message: string): void {
    const user = this.auth.getCurrentUser();
    const comments = this.read();
    const comment = comments.find((item) => item.id === id);
    if (!user || !comment || comment.authorId !== user.id) throw new Error('Vous ne pouvez modifier que vos propres messages.');
    const normalized = message.trim();
    if (normalized.length < 3 || normalized.length > 1000) throw new Error('Le message doit contenir entre 3 et 1 000 caractères.');
    this.write(comments.map((item) => item.id === id ? { ...item, message: normalized } : item));
  }
  delete(id: string): void {
    const user = this.auth.getCurrentUser();
    const comments = this.read();
    const comment = comments.find((item) => item.id === id);
    if (!user || !comment || comment.authorId !== user.id) throw new Error('Vous ne pouvez supprimer que vos propres messages.');
    this.write(comments.filter((item) => item.id !== id && item.parentId !== id));
  }
  report(id: string): void {
    const user = this.auth.getCurrentUser();
    const comments = this.read();
    const comment = comments.find((item) => item.id === id);
    if (!user || !comment) throw new Error('Connectez-vous pour signaler un message.');
    if (comment.reportedBy.includes(user.id)) throw new Error('Vous avez déjà signalé ce message.');
    const reportedBy = [...comment.reportedBy, user.id];
    this.write(comments.map((item) => item.id === id ? { ...item, reportedBy, hidden: reportedBy.length >= 3 } : item));
  }
  private read(): PropertyComment[] {
    if (typeof localStorage === 'undefined') return [];
    try { const data: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]'); return Array.isArray(data) ? data as PropertyComment[] : []; }
    catch { return []; }
  }
  private write(comments: PropertyComment[]): void { if (typeof localStorage !== 'undefined') localStorage.setItem(this.storageKey, JSON.stringify(comments)); }
  private id(): string { return globalThis.crypto?.randomUUID?.() ?? `comment-${Date.now()}-${Math.random()}`; }
}

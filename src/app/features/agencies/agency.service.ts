import { Injectable } from '@angular/core';
import { Agency, AgencyQuestion, AgencyReview } from '../../core/models/agency.model';
import { AuthService } from '../../core/services/auth.service';

const AGENCIES: Agency[] = [
  { id: 'darna-immo', name: 'Darna Immobilier', logo: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=240&q=80', description: 'Accompagnement immobilier à Tunis et dans le Grand Tunis. Informations de démonstration.', address: 'Centre Urbain Nord', governorate: 'Tunis', phone: '+216 71 123 456', email: 'contact@darna-immo.tn', website: 'https://example.com', verified: true, publishedListings: 18 },
  { id: 'maison-tunisie', name: 'Maison Tunisie', logo: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=240&q=80', description: 'Agence immobilière indépendante présente dans le Cap Bon.', address: 'Avenue Habib Bourguiba', governorate: 'Nabeul', phone: '+216 72 345 678', email: 'bonjour@maison-tunisie.tn', website: 'https://example.com', verified: false, publishedListings: 9 },
  { id: 'sahel-habitat', name: 'Sahel Habitat', logo: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=240&q=80', description: 'Conseil immobilier et accompagnement dans la région du Sahel.', address: 'Boulevard du 14 Janvier', governorate: 'Sousse', phone: '+216 73 456 789', email: 'contact@sahel-habitat.tn', website: 'https://example.com', verified: true, publishedListings: 14 },
];

@Injectable({ providedIn: 'root' })
export class AgencyService {
  private readonly storageKey = 'darna.mock.agency-reviews';
  private readonly questionsKey = 'darna.mock.agency-questions';
  constructor(private readonly auth: AuthService) {}
  getAgencies(): Agency[] { return AGENCIES; }
  getAgency(id: string): Agency | undefined { return AGENCIES.find((agency) => agency.id === id); }
  getReviews(agencyId: string, sort: 'newest' | 'highest' = 'newest'): AgencyReview[] {
    const reviews = this.readReviews().filter((review) => review.agencyId === agencyId);
    return reviews.sort((a, b) => sort === 'highest' ? b.rating - a.rating || b.createdAt.localeCompare(a.createdAt) : b.createdAt.localeCompare(a.createdAt));
  }
  saveReview(input: Omit<AgencyReview, 'id' | 'userId' | 'author' | 'createdAt'>, editId?: string): AgencyReview {
    const user = this.auth.getCurrentUser();
    if (!user) throw new Error('Connectez-vous pour publier un avis.');
    const reviews = this.readReviews();
    const existing = reviews.find((review) => review.id === editId);
    if (editId && (!existing || existing.userId !== user.id || existing.agencyId !== input.agencyId)) throw new Error('Vous ne pouvez modifier que votre propre avis.');
    if (!editId && reviews.some((review) => review.agencyId === input.agencyId && review.userId === user.id)) throw new Error('Vous avez déjà publié un avis pour cette agence.');
    if (input.rating < 1 || input.rating > 5 || !Number.isInteger(input.rating) || input.title.trim().length < 3 || input.comment.trim().length < 10) throw new Error('Vérifiez la note et le contenu de votre avis.');
    const updated: AgencyReview = { ...input, id: existing?.id ?? this.createId(), userId: user.id, author: `${user.firstName} ${user.lastName}`, createdAt: existing?.createdAt ?? new Date().toISOString() };
    this.writeReviews(existing ? reviews.map((review) => review.id === existing.id ? updated : review) : [...reviews, updated]);
    return updated;
  }
  deleteReview(id: string): void {
    const user = this.auth.getCurrentUser();
    const reviews = this.readReviews();
    const review = reviews.find((item) => item.id === id);
    if (!user || !review || review.userId !== user.id) throw new Error('Vous ne pouvez supprimer que votre propre avis.');
    this.writeReviews(reviews.filter((item) => item.id !== id));
  }
  getQuestions(agencyId: string): AgencyQuestion[] {
    return this.readQuestions().filter((question) => question.agencyId === agencyId);
  }
  postQuestion(agencyId: string, message: string, parentId: string | null = null): void {
    const user = this.auth.getCurrentUser();
    const text = message.trim();
    if (!user) throw new Error('Connectez-vous pour participer à la discussion.');
    if (text.length < 3 || text.length > 1000) throw new Error('Le message doit contenir entre 3 et 1 000 caractères.');
    const question: AgencyQuestion = {
      id: this.createId(), agencyId, parentId, authorId: user.id,
      author: `${user.firstName} ${user.lastName}`,
      accountType: user.accountType === 'COMPANY' ? 'Agence' : 'Particulier',
      message: text, createdAt: new Date().toISOString(),
    };
    this.writeQuestions([...this.readQuestions(), question]);
  }
  editQuestion(id: string, message: string): void {
    const user = this.auth.getCurrentUser();
    const questions = this.readQuestions();
    const question = questions.find((item) => item.id === id);
    const text = message.trim();
    if (!user || !question || question.authorId !== user.id) throw new Error('Vous ne pouvez modifier que vos propres messages.');
    if (text.length < 3 || text.length > 1000) throw new Error('Le message doit contenir entre 3 et 1 000 caractères.');
    this.writeQuestions(questions.map((item) => item.id === id ? { ...item, message: text } : item));
  }
  deleteQuestion(id: string): void {
    const user = this.auth.getCurrentUser();
    const questions = this.readQuestions();
    const question = questions.find((item) => item.id === id);
    if (!user || !question || question.authorId !== user.id) throw new Error('Vous ne pouvez supprimer que vos propres messages.');
    this.writeQuestions(questions.filter((item) => item.id !== id && item.parentId !== id));
  }
  private readReviews(): AgencyReview[] {
    if (typeof localStorage === 'undefined') return [];
    try { const data: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]'); return Array.isArray(data) ? data as AgencyReview[] : []; }
    catch { return []; }
  }
  private writeReviews(reviews: AgencyReview[]): void { if (typeof localStorage !== 'undefined') localStorage.setItem(this.storageKey, JSON.stringify(reviews)); }
  private readQuestions(): AgencyQuestion[] {
    if (typeof localStorage === 'undefined') return [];
    try { const data: unknown = JSON.parse(localStorage.getItem(this.questionsKey) ?? '[]'); return Array.isArray(data) ? data as AgencyQuestion[] : []; }
    catch { return []; }
  }
  private writeQuestions(questions: AgencyQuestion[]): void { if (typeof localStorage !== 'undefined') localStorage.setItem(this.questionsKey, JSON.stringify(questions)); }
  private createId(): string { return globalThis.crypto?.randomUUID?.() ?? `review-${Date.now()}`; }
}

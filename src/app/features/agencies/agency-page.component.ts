import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Agency, AgencyQuestion, AgencyReview } from '../../core/models/agency.model';
import { AgencyService } from './agency.service';

@Component({
  selector: 'app-agency-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="agencies">
      @if (myAgency) { <p class="eyebrow">ESPACE PROFESSIONNEL</p><h1>Mon agence</h1><p>Votre profil agence est associé à votre compte professionnel.</p><section class="agency-detail"><h2>{{ myAgency.companyProfile?.companyName }}</h2><p>{{ myAgency.companyProfile?.address }}, {{ myAgency.companyProfile?.governorate }}</p><p>Statut de vérification : {{ myAgency.companyProfile?.verificationStatus === 'VERIFIED' ? 'Vérifiée' : 'En attente' }}</p><div class="agency-actions"><a class="create-listing-link" routerLink="/properties/create">＋ Déposer une annonce</a><a routerLink="/my-properties">Gérer mes annonces</a></div></section> }
      @else if (agency) {
        <a routerLink="/agencies">← Toutes les agences</a><section class="agency-detail"><img class="agency-logo" [src]="agency.logo" [alt]="'Logo ' + agency.name"><p class="eyebrow">AGENCE IMMOBILIÈRE · {{ agency.governorate }}</p><h1>{{ agency.name }} @if (agency.verified) { <span class="verified">✓ Vérifiée</span> }</h1><p>{{ agency.description }}</p><p>{{ agency.address }}, {{ agency.governorate }}</p><p><a [href]="'tel:' + agency.phone">{{ agency.phone }}</a> · <a [href]="'mailto:' + agency.email">{{ agency.email }}</a> · <a [href]="agency.website" target="_blank" rel="noopener noreferrer">Site web</a></p><p>{{ agency.publishedListings }} annonces affichées</p><h2>Avis d’agence</h2><p>{{ reviews.length ? average : 'Aucune note publiée' }} · {{ reviews.length }} avis</p><p class="notice">Les avis sont des retours de la communauté et ne constituent pas une vérification de transaction.</p>
        <label>Trier <select [(ngModel)]="sort" (ngModelChange)="refreshReviews()"><option value="newest">Plus récents</option><option value="highest">Meilleures notes</option></select></label>
        @if (signedIn && (!myReview || editId)) { <form (ngSubmit)="saveReview()"><h3>{{ editId ? 'Modifier votre avis' : 'Donner votre avis' }}</h3><label>Note <select required [(ngModel)]="draft.rating" name="rating"><option [ngValue]="5">5 étoiles</option><option [ngValue]="4">4 étoiles</option><option [ngValue]="3">3 étoiles</option><option [ngValue]="2">2 étoiles</option><option [ngValue]="1">1 étoile</option></select></label><label>Titre<input required minlength="3" [(ngModel)]="draft.title" name="title"></label><label>Commentaire<textarea required minlength="10" [(ngModel)]="draft.comment" name="comment"></textarea></label><button>{{ editId ? 'Enregistrer les modifications' : 'Publier l’avis' }}</button></form> }
        @if (error) { <p class="error" role="alert">{{ error }}</p> }
        @for (review of reviews; track review.id) { <article class="review"><strong>{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5-review.rating) }} · {{ review.title }}</strong><p>{{ review.comment }}</p><small>{{ review.author }} · {{ review.createdAt | date:'mediumDate' }}</small>@if (review.userId === currentUserId) { <button type="button" (click)="edit(review)">Modifier</button><button type="button" (click)="remove(review)">Supprimer</button> }</article> }
        <h2>Questions à l’agence</h2><p>Cette discussion est distincte des avis et des notes.</p>
        @if (signedIn) { <form (ngSubmit)="ask()"><label>Votre question<textarea required minlength="3" maxlength="1000" [(ngModel)]="questionDraft" name="agency-question"></textarea></label><button>Poser une question</button></form> } @else { <p><a routerLink="/login" [queryParams]="{returnUrl: '/agencies/' + agency.id}">Connectez-vous</a> pour poser une question.</p> }
        @for (question of rootQuestions; track question.id) { <article class="review"><strong>{{ question.author }} · {{ question.accountType }}</strong><p>{{ question.message }}</p><small>{{ question.createdAt | date:'mediumDate' }}</small>@if (question.authorId === currentUserId) { <button type="button" (click)="editQuestion(question)">Modifier</button><button type="button" (click)="removeQuestion(question)">Supprimer</button> }
          @for (reply of replies(question.id); track reply.id) { <blockquote><strong>{{ reply.author }} · {{ reply.accountType }}</strong><p>{{ reply.message }}</p><small>{{ reply.createdAt | date:'mediumDate' }}</small>@if (reply.authorId === currentUserId) { <button type="button" (click)="editQuestion(reply)">Modifier</button><button type="button" (click)="removeQuestion(reply)">Supprimer</button> }</blockquote> }
          @if (signedIn) { <form (ngSubmit)="reply(question.id)"><textarea required minlength="3" maxlength="1000" [(ngModel)]="replyDrafts[question.id]" [name]="'reply-' + question.id" placeholder="Votre réponse"></textarea><button>Répondre</button></form> }
        </article> }
        </section>
      } @else {
        <p class="eyebrow">NOS PARTENAIRES</p><h1>Agences immobilières en Tunisie</h1><p>Consultez les profils des agences. Les avis concernent exclusivement les agences, jamais les propriétaires particuliers.</p><div class="agency-grid">@for (item of agencies; track item.id) { <a class="agency-card" [routerLink]="['/agencies', item.id]"><img [src]="item.logo" [alt]="'Logo ' + item.name"><span><strong>{{ item.name }} @if (item.verified) { <em>✓ Vérifiée</em> }</strong><small>{{ item.governorate }} · {{ item.publishedListings }} annonces</small><small>{{ ratingLabel(item.id) }}</small></span></a> }</div>
      }
    </main>`,
  styles: [`
    .agencies{width:min(1050px,92%);margin:42px auto 80px;color:#405865}.agencies h1{color:#173248;font-size:clamp(28px,5vw,40px)}.eyebrow{color:#0b8179;font-size:11px;font-weight:800;letter-spacing:1px}
    .agency-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-top:25px}.agency-card{display:flex;gap:15px;padding:15px;border:1px solid #e1e9e9;border-radius:10px;color:inherit;text-decoration:none}.agency-card img{width:90px;height:90px;object-fit:cover;border-radius:8px}.agency-card span{display:grid;align-content:center;gap:8px}.agency-card strong{color:#173248}.agency-card small{color:#70828b}.agency-card em,.verified{color:#0b8179;font-size:11px;font-style:normal}
    .agency-detail{margin-top:22px;padding:24px;border:1px solid #e1e9e9;border-radius:12px;background:#fff}.agency-logo{width:100px;height:100px;object-fit:cover;border-radius:12px}.agency-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.agency-actions a{display:inline-flex;align-items:center;padding:10px 14px;border:1px solid #dce7e5;border-radius:7px;color:#31545b;font-size:12px;font-weight:700;text-decoration:none}.agency-actions .create-listing-link{border-color:#0b8179;color:#fff;background:#0b8179}.agency-detail form{display:grid;gap:12px;max-width:560px;margin:20px 0}.agency-detail label{display:grid;gap:5px}.agency-detail input,.agency-detail select,.agency-detail textarea{padding:10px;border:1px solid #d5e0e1;border-radius:6px}.agency-detail button,.review button{padding:8px 12px;border:0;border-radius:6px;background:#0b8179;color:#fff;cursor:pointer}.review{padding:15px 0;border-top:1px solid #e8eeee}.review small{color:#71818a}.notice{font-size:12px;color:#71818a}.error{color:#a33a42}
  `],
})
export class AgencyPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(AgencyService);
  private readonly auth = inject(AuthService);
  agencies: Agency[] = this.service.getAgencies();
  agency?: Agency;
  myAgency: ReturnType<AuthService['getCurrentUser']> = null;
  reviews: AgencyReview[] = [];
  sort: 'newest' | 'highest' = 'newest';
  draft = { rating: 5, title: '', comment: '', agencyId: '' };
  editId?: string;
  questions: AgencyQuestion[] = [];
  questionDraft = '';
  replyDrafts: Record<string, string> = {};
  error = '';
  get currentUserId(): string | undefined { return this.auth.getCurrentUser()?.id; }
  get signedIn(): boolean { return this.auth.isAuthenticated(); }
  get myReview(): AgencyReview | undefined { return this.reviews.find((review) => review.userId === this.currentUserId); }
  get average(): string { return (this.reviews.reduce((sum, item) => sum + item.rating, 0) / this.reviews.length).toFixed(1); }
  get rootQuestions(): AgencyQuestion[] { return this.questions.filter((item) => item.parentId === null); }
  ngOnInit(): void {
    const routePath = this.route.snapshot.routeConfig?.path;
    if (routePath === 'agency') this.myAgency = this.auth.getCurrentUser();
    else {
      const id = this.route.snapshot.paramMap.get('id');
      this.agency = id ? this.service.getAgency(id) : undefined;
      if (this.agency) { this.draft.agencyId = this.agency.id; this.refreshReviews(); this.refreshQuestions(); }
    }
  }
  refreshReviews(): void { if (this.agency) this.reviews = this.service.getReviews(this.agency.id, this.sort); }
  replies(parentId: string): AgencyQuestion[] { return this.questions.filter((item) => item.parentId === parentId); }
  refreshQuestions(): void { if (this.agency) this.questions = this.service.getQuestions(this.agency.id); }
  ratingLabel(id: string): string {
    const reviews = this.service.getReviews(id);
    return reviews.length ? `${(reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length).toFixed(1)} / 5 · ${reviews.length} avis` : 'Aucun avis publié';
  }
  saveReview(): void {
    this.error = '';
    try { this.service.saveReview({ ...this.draft, agencyId: this.agency?.id ?? '' }, this.editId); this.draft = { rating: 5, title: '', comment: '', agencyId: this.agency?.id ?? '' }; this.editId = undefined; this.refreshReviews(); }
    catch (error) { this.error = error instanceof Error ? error.message : 'L’avis n’a pas pu être enregistré.'; }
  }
  edit(review: AgencyReview): void { this.draft = { rating: review.rating, title: review.title, comment: review.comment, agencyId: review.agencyId }; this.editId = review.id; }
  remove(review: AgencyReview): void { try { this.service.deleteReview(review.id); this.refreshReviews(); } catch (error) { this.error = error instanceof Error ? error.message : 'Suppression impossible.'; } }
  ask(): void { this.runDiscussion(() => this.service.postQuestion(this.agency?.id ?? '', this.questionDraft)); }
  reply(parentId: string): void { this.runDiscussion(() => this.service.postQuestion(this.agency?.id ?? '', this.replyDrafts[parentId] ?? '', parentId)); }
  editQuestion(question: AgencyQuestion): void {
    const message = prompt('Modifier votre message', question.message);
    if (message !== null) this.runDiscussion(() => this.service.editQuestion(question.id, message));
  }
  removeQuestion(question: AgencyQuestion): void {
    if (confirm('Supprimer ce message et ses réponses ?')) this.runDiscussion(() => this.service.deleteQuestion(question.id));
  }
  private runDiscussion(action: () => void): void {
    this.error = '';
    try { action(); this.questionDraft = ''; this.replyDrafts = {}; this.refreshQuestions(); }
    catch (error) { this.error = error instanceof Error ? error.message : 'Cette action n’a pas abouti.'; }
  }
}

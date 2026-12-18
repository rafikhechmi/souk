import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

interface HelpArticle { title: string; category: string; text: string; }

@Component({
  selector: 'app-info-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="info-page">
      @if (page === 'contact') {
        <p class="eyebrow">DARNA À VOTRE ÉCOUTE</p><h1>Contactez-nous</h1><p>Une question ? Notre équipe vous répond. Ce formulaire de démonstration enregistre uniquement un retour local ; aucun e-mail n’est envoyé.</p>
        <form class="info-form" (ngSubmit)="submitContact()">
          <label>Nom complet<input required [(ngModel)]="contact.name" name="name"></label><label>E-mail<input required type="email" [(ngModel)]="contact.email" name="email"></label>
          <label>Téléphone<input type="tel" [(ngModel)]="contact.phone" name="phone"></label><label>Sujet<input required [(ngModel)]="contact.subject" name="subject"></label>
          <label>Message<textarea required minlength="10" rows="5" [(ngModel)]="contact.message" name="message"></textarea></label><button>Envoyer le message</button>
        </form>
        @if (submitted) { <p class="success" role="status">Votre demande a bien été enregistrée localement. Merci !</p> }
        <aside>        <h2>Coordonnées Darna</h2><p>Tunis, Tunisie · contact&#64;darna.tn · +216 70 000 000</p><small>Informations de démonstration — aucun service de messagerie n’est connecté.</small></aside>
      } @else if (page === 'support') {
        <p class="eyebrow">CENTRE D’AIDE</p><h1>Comment pouvons-nous vous aider ?</h1><input class="help-search" placeholder="Rechercher un article…" [(ngModel)]="query">
        <div class="article-list">@for (article of matchingArticles; track article.title) { <details><summary>{{ article.category }} · {{ article.title }}</summary><p>{{ article.text }}</p></details> }</div>
      } @else if (page === 'faq') {
        <p class="eyebrow">QUESTIONS FRÉQUENTES</p><h1>FAQ Darna</h1><div class="article-list">@for (article of articles; track article.title) { <details><summary>{{ article.title }}</summary><p>{{ article.text }}</p></details> }</div>
      } @else {
        <p class="eyebrow">DARNA · TUNISIE</p><h1>{{ legalTitle }}</h1><p>Cette page présente les informations de démonstration de Darna. Les annonces, comptes et formulaires sont gérés localement pendant la phase 1 ; aucun service backend n’est utilisé.</p><a routerLink="/">Retour à l’accueil</a>
      }
    </main>`,
  styles: [`
    .info-page{width:min(850px,92%);margin:48px auto 80px;color:#314957}.info-page h1{font-size:clamp(28px,5vw,42px);color:#173248}.eyebrow{color:#0b8179;font-size:11px;font-weight:800;letter-spacing:1px}
    .info-form,.article-list{display:grid;gap:14px;margin:26px 0}.info-form label{display:grid;gap:6px;font-size:13px;font-weight:650}.info-form input,.info-form textarea,.help-search{padding:12px;border:1px solid #d5e0e1;border-radius:6px}
    button{width:max-content;padding:12px 18px;border:0;border-radius:6px;color:#fff;background:#0b8179;font-weight:700;cursor:pointer}.info-page aside,.article-list details{padding:17px;border:1px solid #e1e9e9;border-radius:8px;background:#fff}.success{color:#18794e}.article-list summary{cursor:pointer;font-weight:700}.article-list p{line-height:1.6}
  `],
})
export class InfoPageComponent {
  private readonly route = inject(ActivatedRoute);
  readonly page = this.route.snapshot.routeConfig?.path ?? '';
  query = '';
  submitted = false;
  contact = { name: '', email: '', phone: '', subject: '', message: '' };
  readonly articles: HelpArticle[] = [
    { category: 'Compte et connexion', title: 'Comment créer un compte Darna ?', text: 'Choisissez Inscription, sélectionnez Particulier ou Agence, puis complétez le formulaire. Votre compte de démonstration est stocké localement.' },
    { category: 'Publication de biens', title: 'Comment publier une annonce ?', text: 'Connectez-vous, choisissez Déposer une annonce et suivez les étapes. Les annonces complètes sont enregistrées au statut En attente.' },
    { category: 'Gestion des annonces', title: 'Comment modifier ou désactiver mon annonce ?', text: 'Ouvrez Mes annonces pour modifier, prévisualiser, désactiver ou supprimer vos biens.' },
    { category: 'Carte et localisation', title: 'Comment préciser la localisation ?', text: 'Dans le formulaire de publication, choisissez un gouvernorat et une délégation, puis cliquez sur la carte ou déplacez le marqueur.' },
    { category: 'Agences', title: 'Les agences sont-elles vérifiées ?', text: 'Le statut de vérification est affiché lorsqu’il est disponible. La démonstration ne fait aucune vérification externe.' },
    { category: 'Avis et discussions', title: 'Qui peut laisser un avis ?', text: 'Les avis et notes concernent uniquement les agences immobilières. Ils ne constituent pas une preuve de transaction.' },
  ];
  get matchingArticles(): HelpArticle[] {
    const value = this.query.trim().toLocaleLowerCase();
    return this.articles.filter((item) => !value || `${item.category} ${item.title} ${item.text}`.toLocaleLowerCase().includes(value));
  }
  get legalTitle(): string {
    const titles: Record<string, string> = { terms: 'Conditions générales', privacy: 'Politique de confidentialité', cookies: 'Politique de cookies' };
    return titles[this.page] ?? 'À propos de Darna';
  }
  submitContact(): void {
    this.submitted = true;
    this.contact = { name: '', email: '', phone: '', subject: '', message: '' };
  }
}

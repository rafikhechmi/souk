import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PropertyComment } from '../../../core/models/discussion.model';
import { AuthService } from '../../../core/services/auth.service';
import { DiscussionService } from '../services/discussion.service';

@Component({
  selector: 'app-property-discussion',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="discussion"><h2>Questions et réponses</h2><p>Posez une question à propos de ce bien. Les messages ne sont pas des avis ni des notes.</p>
      @if (auth.isAuthenticated()) { <form (ngSubmit)="postQuestion()"><label for="question">Votre question</label><textarea id="question" required minlength="3" maxlength="1000" [(ngModel)]="question" name="question" rows="3"></textarea><button>Poser une question</button></form> }
      @else { <p><a [routerLink]="['/login']" [queryParams]="{returnUrl: returnUrl}">Connectez-vous</a> pour poser une question ou répondre.</p> }
      @if (error) { <p class="error" role="alert">{{ error }}</p> }
      @if (!questions.length) { <p>Aucune question pour le moment.</p> }
      @for (item of questionItems; track item.id) { <article class="question"><header><strong>{{ item.author }}</strong><span>{{ item.accountType }} · {{ item.createdAt | date:'medium' }}</span></header><p>{{ item.message }}</p><div class="comment-actions">@if (item.authorId === currentUserId) { <button type="button" (click)="edit(item)">Modifier</button><button type="button" (click)="remove(item)">Supprimer</button> } @if (currentUserId && item.authorId !== currentUserId) { <button type="button" (click)="report(item)">Signaler</button> }</div>
        @for (reply of replies(item.id); track reply.id) { <article class="reply"><header><strong>{{ reply.author }} @if (reply.authorId === ownerId) { <em>Annonceur</em> }</strong><span>{{ reply.accountType }} · {{ reply.createdAt | date:'medium' }}</span></header><p>{{ reply.message }}</p><div class="comment-actions">@if (reply.authorId === currentUserId) { <button type="button" (click)="edit(reply)">Modifier</button><button type="button" (click)="remove(reply)">Supprimer</button> } @if (currentUserId && reply.authorId !== currentUserId) { <button type="button" (click)="report(reply)">Signaler</button> }</div></article> }
        @if (auth.isAuthenticated() && ownerId && ownerId === currentUserId) { <form class="reply-form" (ngSubmit)="postReply(item.id)"><label [for]="'reply-' + item.id">Réponse de l’annonceur</label><textarea [id]="'reply-' + item.id" required minlength="3" maxlength="1000" [(ngModel)]="replyDrafts[item.id]" [name]="'reply-' + item.id" rows="2"></textarea><button>Répondre</button></form> }
      </article> }
    </section>
  `,
  styles: [`
    .discussion{margin:32px 0;padding:24px;border:1px solid #e1e9e9;border-radius:11px;background:#fff}.discussion h2{color:#173248}.discussion>p{color:#6b7d86;font-size:13px}
    form{display:grid;gap:8px;margin:17px 0}.discussion textarea{padding:10px;border:1px solid #d5e0e1;border-radius:6px;resize:vertical}.discussion button{width:max-content;padding:7px 11px;border:0;border-radius:5px;color:#fff;background:#0b8179;font-size:12px;cursor:pointer}
    .question{margin-top:20px;padding:17px 0;border-top:1px solid #e9eeee}.question header,.reply header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;color:#264353}.question header span,.reply header span{color:#819096;font-size:11px}.question>p,.reply>p{line-height:1.55}.reply{margin:12px 0 0 16px;padding:13px;border-left:3px solid #cfe7e2;background:#f7fbfa}.reply em{color:#0b8179;font-size:10px;font-style:normal}.comment-actions{display:flex;gap:7px}.comment-actions button{color:#506672;background:#edf3f3}.reply-form{margin-left:16px}.error{color:#a33a42!important}
  `],
})
export class PropertyDiscussionComponent implements OnInit {
  @Input({ required: true }) propertyId!: string;
  @Input() ownerId?: string;
  readonly auth = inject(AuthService);
  private readonly service = inject(DiscussionService);
  private readonly router = inject(Router);
  questions: PropertyComment[] = [];
  question = '';
  replyDrafts: Record<string, string> = {};
  error = '';
  get currentUserId(): string | undefined { return this.auth.getCurrentUser()?.id; }
  get returnUrl(): string { return this.router.url; }
  get questionItems(): PropertyComment[] { return this.questions.filter((item) => item.parentId === null); }
  ngOnInit(): void { this.refresh(); }
  replies(parentId: string): PropertyComment[] { return this.questions.filter((item) => item.parentId === parentId); }
  postQuestion(): void { if (this.run(() => this.service.post(this.propertyId, this.question))) this.question = ''; }
  postReply(parentId: string): void { if (this.run(() => this.service.post(this.propertyId, this.replyDrafts[parentId] ?? '', parentId, this.ownerId))) this.replyDrafts[parentId] = ''; }
  edit(comment: PropertyComment): void {
    const message = prompt('Modifier votre message', comment.message);
    if (message !== null) this.run(() => this.service.edit(comment.id, message));
  }
  remove(comment: PropertyComment): void {
    if (confirm('Supprimer ce message et ses réponses ?')) this.run(() => this.service.delete(comment.id));
  }
  report(comment: PropertyComment): void {
    if (confirm('Signaler ce message à la modération ?')) this.run(() => this.service.report(comment.id));
  }
  private run(action: () => unknown): boolean {
    this.error = '';
    try { action(); this.refresh(); return true; }
    catch (error) { this.error = error instanceof Error ? error.message : 'Cette action n’a pas abouti.'; return false; }
  }
  private refresh(): void { this.questions = this.service.getComments(this.propertyId); }
}

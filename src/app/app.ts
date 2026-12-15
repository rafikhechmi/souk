import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  language: 'fr' | 'ar' = 'fr';
  accountNotice = '';

  changeLanguage(): void {
    document.documentElement.lang = this.language;
    document.documentElement.dir = this.language === 'ar' ? 'rtl' : 'ltr';
  }

  showAccountNotice(action: 'login' | 'register' | 'listing'): void {
    const messages = {
      login: 'La connexion sera bientôt disponible.',
      register: 'La création de compte sera bientôt disponible.',
      listing: 'La publication d’annonces sera bientôt disponible.',
    };
    this.accountNotice = messages[action];
    window.setTimeout(() => (this.accountNotice = ''), 3500);
  }
}

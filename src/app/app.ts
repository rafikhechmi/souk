import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { AppLanguage, LanguageService } from './core/services/language.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, AsyncPipe],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly authService = inject(AuthService);
  readonly languageService = inject(LanguageService);
  readonly currentYear = new Date().getFullYear();
  menuOpen = false;

  changeLanguage(language: AppLanguage): void {
    this.languageService.setLanguage(language);
  }

  logout(): void {
    this.authService.logout();
  }

  translate(text: string): string {
    return this.languageService.translate(text);
  }
}

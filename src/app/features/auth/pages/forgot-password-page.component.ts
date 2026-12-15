import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password-page.component.html',
  styleUrl: '../auth-pages.scss',
})
export class ForgotPasswordPageComponent {
  private readonly formBuilder = inject(FormBuilder);
  readonly languageService = inject(LanguageService);
  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });
  submitted = false;
  success = false;

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  submit(): void {
    this.submitted = true;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.success = true;
  }
}

import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { User } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';

@Component({
  selector: 'app-user-profile-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './user-profile-page.component.html',
  styleUrl: '../auth-pages.scss',
})
export class UserProfilePageComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: [{ value: '', disabled: true }],
    phone: ['', Validators.required],
    companyName: [''],
    address: [''],
  });

  user: User | null = null;
  saved = false;
  errorMessage = '';

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  ngOnInit(): void {
    this.authService.user$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((user) => {
      this.user = user;
      if (!user) return;
      this.form.patchValue({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        companyName: user.companyProfile?.companyName ?? '',
        address: user.companyProfile?.address ?? '',
      });
    });
  }

  saveProfile(): void {
    this.saved = false;
    this.errorMessage = '';
    this.form.markAllAsTouched();
    if (!this.user || this.form.invalid) return;

    const values = this.form.getRawValue();
    const updatedUser: User = {
      ...this.user,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim(),
      companyProfile: this.user.companyProfile
        ? {
            ...this.user.companyProfile,
            companyName: values.companyName.trim(),
            address: values.address.trim(),
            contactPerson: {
              firstName: values.firstName.trim(),
              lastName: values.lastName.trim(),
            },
          }
        : undefined,
    };

    try {
      this.authService.updateProfile(updatedUser);
      this.saved = true;
    } catch (error) {
      this.errorMessage =
        error instanceof Error ? error.message : 'Le profil n’a pas pu être modifié.';
    }
  }
}

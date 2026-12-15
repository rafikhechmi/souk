import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AccountType } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';

const passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmPassword')?.value;
  return password && confirmation && password !== confirmation ? { passwordMismatch: true } : null;
};

const tunisianPhoneValidator = Validators.pattern(/^[2-9]\d{7}$/);

@Component({
  selector: 'app-registration-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registration-page.component.html',
  styleUrl: '../auth-pages.scss',
})
export class RegistrationPageComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  readonly languageService = inject(LanguageService);
  private readonly router = inject(Router);

  readonly governorates = [
    'Ariana',
    'Béja',
    'Ben Arous',
    'Bizerte',
    'Gabès',
    'Gafsa',
    'Jendouba',
    'Kairouan',
    'Kasserine',
    'Kébili',
    'Kef',
    'Mahdia',
    'Manouba',
    'Médenine',
    'Monastir',
    'Nabeul',
    'Sfax',
    'Sidi Bouzid',
    'Siliana',
    'Sousse',
    'Tataouine',
    'Tozeur',
    'Tunis',
    'Zaghouan',
  ];

  readonly form = this.formBuilder.nonNullable.group(
    {
      firstName: [''],
      lastName: [''],
      companyName: [''],
      registrationNumber: [''],
      contactFirstName: [''],
      contactLastName: [''],
      email: ['', [Validators.required, Validators.email]],
      phoneNational: ['', [Validators.required, tunisianPhoneValidator]],
      address: [''],
      governorate: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      termsAccepted: [false, Validators.requiredTrue],
    },
    { validators: passwordMatchValidator },
  );

  accountType: AccountType = 'INDIVIDUAL';
  submitted = false;
  loading = false;
  passwordVisible = false;
  errorMessage = '';

  translate(text: string): string {
    return this.languageService.translate(text);
  }

  constructor() {
    this.updateAccountValidators();
  }

  selectAccountType(type: AccountType): void {
    this.accountType = type;
    this.updateAccountValidators();
    this.errorMessage = '';
  }

  fieldInvalid(field: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitted);
  }

  get passwordsMismatch(): boolean {
    return (
      this.form.hasError('passwordMismatch') &&
      (this.form.controls.confirmPassword.touched || this.submitted)
    );
  }

  submit(): void {
    this.submitted = true;
    this.errorMessage = '';
    this.form.markAllAsTouched();
    if (this.form.invalid || this.loading) return;

    const value = this.form.getRawValue();
    const phone = `+216${value.phoneNational}`;
    this.loading = true;
    const registration =
      this.accountType === 'INDIVIDUAL'
        ? this.authService.registerIndividual({
            firstName: value.firstName,
            lastName: value.lastName,
            email: value.email,
            phone,
            password: value.password,
          })
        : this.authService.registerCompany({
            companyName: value.companyName,
            registrationNumber: value.registrationNumber,
            contactFirstName: value.contactFirstName,
            contactLastName: value.contactLastName,
            email: value.email,
            phone,
            address: value.address,
            governorate: value.governorate,
            password: value.password,
          });

    registration.subscribe({
      next: () => void this.router.navigate(['/profile']),
      error: (error: unknown) => {
        this.errorMessage =
          error instanceof Error ? error.message : 'La création du compte a échoué.';
        this.loading = false;
      },
      complete: () => (this.loading = false),
    });
  }

  private updateAccountValidators(): void {
    const individualFields = ['firstName', 'lastName'] as const;
    const companyFields = [
      'companyName',
      'registrationNumber',
      'contactFirstName',
      'contactLastName',
      'address',
      'governorate',
    ] as const;

    for (const field of individualFields) {
      this.form.controls[field].setValidators(
        this.accountType === 'INDIVIDUAL' ? Validators.required : null,
      );
      this.form.controls[field].updateValueAndValidity();
    }
    for (const field of companyFields) {
      this.form.controls[field].setValidators(
        this.accountType === 'COMPANY' ? Validators.required : null,
      );
      this.form.controls[field].updateValueAndValidity();
    }
  }
}

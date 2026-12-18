import { AuthService } from './../../../../auth/services/auth.service';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthUser } from '../../../../auth/services/auth.service';
import { ToastService } from '../../../../../core/services/toast.service';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-settings',
  styleUrl: './settings.component.css',
  templateUrl: './settings.component.html',
})
export class SettingsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  isSavingProfile = signal<boolean>(false);
  isChangingPassword = signal<boolean>(false);

  showCurrentPassword = signal<boolean>(false);
  showNewPassword = signal<boolean>(false);
  showConfirmPassword = signal<boolean>(false);

  currentUser = computed<AuthUser | null>(() => this.authService.user());

  profileForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]],
  });

  passwordForm = this.fb.group({
    currentPassword: ['', [Validators.required, Validators.pattern(/^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/)]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/)]],
    rePassword: ['', Validators.required],
  }, { validators: this.confirmPassword });

  confirmPassword(g: AbstractControl) {
    const password = g.get('password')?.value;
    const rePassword = g.get('rePassword')?.value;
    return (password !== rePassword) ? { mismatch: true } : null;
  }

  ngOnInit(): void {
    this.syncProfileFormWithUser();
  }

  private syncProfileFormWithUser(): void {
    const user = this.authService.user();
    if (user) {
      this.profileForm.patchValue({
        name: user.name ?? '',
        email: user.email ?? '',
        phone: user.phone ?? '',
      });
    }
  }

  saveProfileInfo(): void {
    if (this.isSavingProfile()) {
      return;
    }
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const raw = this.profileForm.getRawValue();
    const payload = {
      name: raw.name?.trim() ?? '',
      email: raw.email?.trim() ?? '',
      phone: raw.phone?.trim() ?? '',
    };

    this.isSavingProfile.set(true);
    this.authService.updateLoggedUserData(payload).subscribe({
      next: (res) => {
        this.isSavingProfile.set(false);
        if (res?.message === 'success' || res?.user) {
          const apiUser = res?.user ?? res?.data ?? {};
          const currentUser = this.authService.user();

          const updatedUser = {
            id: apiUser?._id ?? apiUser?.id ?? currentUser?.id,
            name: apiUser?.name ?? payload.name,
            email: apiUser?.email ?? payload.email,
            phone: apiUser?.phone ?? payload.phone,
            role: apiUser?.role ?? currentUser?.role,
          };

          const token = localStorage.getItem('token');
          if (token) {
            this.authService.setSession(token, updatedUser);
          } else {
            this.authService.user.set(updatedUser);
            localStorage.setItem('user', JSON.stringify(updatedUser));
          }

          this.toast.success('Profile updated successfully');
        }
      },
      error: () => {
        this.isSavingProfile.set(false);
      },
    });
  }

  changePassword(): void {
    if (this.isChangingPassword()) {
      return;
    }
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    const raw = this.passwordForm.getRawValue();
    const currentPassword = raw.currentPassword ?? '';
    const password = raw.password ?? '';
    const rePassword = raw.rePassword ?? '';

    if (password !== rePassword) {
      this.toast.error('New password and confirm password do not match');
      return;
    }

    this.isChangingPassword.set(true);
    this.authService
      .updateLoggedUserPassword({
        currentPassword,
        password,
        rePassword,
      })
      .subscribe({
        next: (res) => {
          this.isChangingPassword.set(false);
          if (res?.message === 'success' || res?.token) {
            if (res?.token) {
              this.authService.setSession(res.token, this.authService.user());
            }
            this.passwordForm.reset();
            this.toast.success('Password changed successfully');
          }
        },
        error: () => {
          this.isChangingPassword.set(false);
        },
      });
  }
}

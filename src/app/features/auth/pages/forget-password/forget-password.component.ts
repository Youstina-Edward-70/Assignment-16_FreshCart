import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  imports: [RouterLink, ReactiveFormsModule],
  selector: 'app-forget-password',
  styleUrl: './forget-password.component.css',
  templateUrl: './forget-password.component.html',
})
export class ForgetPasswordComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  eyeOpend = signal<boolean>(true);
  step = signal<1 | 2 | 3>(1);
  email = new FormControl('', [Validators.required, Validators.email]);
  resetCode = new FormControl('', [Validators.required, Validators.minLength(6)]);
  newPassword = new FormControl('', [Validators.required, Validators.pattern(/^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/)]);

  submitEmail(e: Event) {
    e.preventDefault();

    if (this.email.valid) {
      const data = {
        email: this.email.value
      };

      this.authService.forgotPasswords(data).subscribe(
        (res) => {
          if (res.statusMsg === 'success') {
            this.toast.success(res.message);
            this.step.set(2);
          }
        }
      );
    } else {
      this.email.markAsTouched();
    }
  }

  submitCode(e: Event) {
    e.preventDefault();

    if (this.resetCode.valid) {
      const data = {
        resetCode: this.resetCode.value
      };

      this.authService.verifyResetCode(data).subscribe(
        (res) => {
          if (res.status === 'Success') {
            this.toast.success('Code verified!');
            this.step.set(3);
          }
        }
      );
    } else {
      this.resetCode.markAsTouched();
    }
  }

  submitPassword(e: Event) {
    e.preventDefault();

    if (this.newPassword.valid) {
      const data = {
        email: this.email.value,
        newPassword: this.newPassword.value
      };

      this.authService.resetPassword(data).subscribe(
        (res) => {
          this.toast.success('Password reset successfully!');
          localStorage.setItem('token', res.token);
          this.router.navigate(['/']);
        }
      );
    } else {
      this.newPassword.markAsTouched();
    }
  }

  togglePassword(inp: HTMLInputElement): void {
    if (inp.getAttribute('type') === 'password') {
      inp.setAttribute('type', 'text');
      this.eyeOpend.set(false);
    } else {
      inp.setAttribute('type', 'password');
      this.eyeOpend.set(true);
    }
  }
}

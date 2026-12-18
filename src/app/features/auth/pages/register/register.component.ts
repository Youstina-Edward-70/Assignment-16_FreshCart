import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-register',
  styleUrl: './register.component.css',
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  eyeOpendPass = signal<boolean>(true);
  eyeOpendRePass = signal<boolean>(true);

  registerForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/)]],
    rePassword: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]]
  }, { validators: this.confirmPassword });

  confirmPassword(g: AbstractControl) {
    const password = g.get('password')?.value;
    const rePassword = g.get('rePassword')?.value;
    return (password !== rePassword) ? { mismatch: true } : null;
  }

  submitForm() {
    if (this.registerForm.valid) {
      this.authService.signUp(this.registerForm.value).subscribe(
        (res) => {
          if (res.message === 'success') {
            this.toast.success('Register successfully!');
            this.router.navigate(['/login']);
          }
        }
      )
    } else {
      this.registerForm.markAllAsTouched();
    }
  }

  togglePassword(inp: HTMLInputElement): void {
    if (inp.getAttribute('type') === 'password') {
      inp.setAttribute('type', 'text');
      (inp.id === 'password') ? this.eyeOpendPass.set(false) : this.eyeOpendRePass.set(false);
    } else {
      inp.setAttribute('type', 'password');
      (inp.id === 'password') ? this.eyeOpendPass.set(true) : this.eyeOpendRePass.set(true);
    }
  }
}

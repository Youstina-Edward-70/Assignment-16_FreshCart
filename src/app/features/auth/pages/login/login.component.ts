import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, ɵInternalFormsSharedModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../../core/services/toast.service';
import { CartService } from '../../../cart/services/cart.service';
import { WishlistService } from '../../../wishlist/services/wishlist.service';

@Component({
  imports: [ɵInternalFormsSharedModule, ReactiveFormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.component.css',
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly cartService = inject(CartService);
  private readonly wishlistService = inject(WishlistService);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  eyeOpend = signal<boolean>(true);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[#?!@$%^&*-]).{8,}$/)]]
  });

  submitForm() {
    if (this.loginForm.valid) {
      this.authService.signIn(this.loginForm.value).subscribe(
        (res) => {
          if (res.message === 'success') {
            const token = res.token;
            this.authService.loadUserProfile(token, res.user).subscribe(() => {
              this.wishlistService.syncGuestWishlistWithServer().subscribe();
              this.cartService.syncGuestCartWithServer().subscribe();

              const rawReturnUrl = this.activatedRoute.snapshot.queryParamMap.get('redirect');
              const targetUrl =
                rawReturnUrl && rawReturnUrl.startsWith('/') ? rawReturnUrl : '/';

              this.router.navigateByUrl(targetUrl);
              this.toast.success('Login successfully!');
            }
            )
          }
        }
      )
    } else {
      this.loginForm.markAsTouched();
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

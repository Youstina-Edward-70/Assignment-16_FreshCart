import { isPlatformBrowser } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { AuthService } from '../../../auth/services/auth.service';
import { CartService } from '../../../cart/services/cart.service';
import { WishlistItemComponent } from '../../components/wishlist-item/wishlist-item.component';
import { WishlistService } from '../../services/wishlist.service';

@Component({
  imports: [RouterLink, WishlistItemComponent],
  selector: 'app-wishlist',
  styleUrl: './wishlist.component.css',
  templateUrl: './wishlist.component.html',
})
export class WishlistComponent implements OnInit {
  private readonly wishlistService = inject(WishlistService);
  private readonly authService = inject(AuthService);
  private readonly cartService = inject(CartService);
  private readonly toastr = inject(ToastrService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  readonly isLogged = computed(() => this.authService.isLogged());
  readonly wishlistProducts = computed(() => this.wishlistService.wishlistItems());
  readonly isLoading = signal<boolean>(true);
  readonly bannerDismissed = signal<boolean>(false);

  readonly skeletonPlaceholders = [1, 2, 3, 4];

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      this.isLoading.set(false);
      return;
    }

    this.loadWishlist();
  }

  loadWishlist(): void {
    this.isLoading.set(true);

    const request$ = this.isLogged()
      ? this.wishlistService.getLoggedUserWishlist()
      : this.wishlistService.getGuestWishlistProducts();

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe();
  }

  dismissBanner(): void {
    this.bannerDismissed.set(true);
  }

  isRemoving(productId: string): boolean {
    return this.wishlistService.isPending(productId);
  }

  removeFromWishlist(productId: string): void {
    if (this.isRemoving(productId)) {
      return;
    }

    this.wishlistService
      .removeProductFromWishlist(productId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status === 'success') {
            this.toastr.success(res.message, 'Fresh Cart', {
              closeButton: true,
              progressBar: true,
            });
          }
        },
      });
  }

  addToCart(productId: string): void {
    this.cartService
      .addProductToCart(productId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        if (res?.status === 'success') {
          if (typeof res.numOfCartItems === 'number') {
            this.cartService.cartCount.set(res.numOfCartItems);
          }
          this.toastr.success(res.message, 'Fresh Cart', {
            closeButton: true,
            progressBar: true,
          });
        }
      });
  }
}

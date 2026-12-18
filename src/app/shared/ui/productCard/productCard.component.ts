import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { Product } from '../../../core/models/product.interface';
import { CartService } from '../../../features/cart/services/cart.service';
import { RatingStarsComponent } from '../../../features/home/components/product-section/components/rating-stars/rating-stars.component';
import { WishlistService } from '../../../features/wishlist/services/wishlist.service';

@Component({
  imports: [DecimalPipe, RatingStarsComponent, RouterLink],
  selector: 'app-product-card',
  styleUrl: './productCard.component.css',
  templateUrl: './productCard.component.html',
})
export class ProductCardComponent {
  private readonly cartService = inject(CartService);
  private readonly wishlistService = inject(WishlistService);
  private readonly toast = inject(ToastService);

  product = input.required<Product>();
  viewMode = input<'grid' | 'list'>('grid');

  readonly discountPercent = computed<number>(() => {
    const p = this.product();
    if (!p.priceAfterDiscount || p.price <= 0 || p.priceAfterDiscount >= p.price) {
      return 0;
    }
    return Math.round(((p.price - p.priceAfterDiscount) / p.price) * 100);
  });

  isFavorite(productId: string): boolean {
    return this.wishlistService.isFavorite(productId);
  }

  isWishlistPending(productId: string): boolean {
    return this.wishlistService.isPending(productId);
  }

  addProductToCart(productId: string): void {
    this.cartService.addProductToCart(productId).subscribe((res) => {
      if (res.status === 'success') {
        this.toast.success(res.message);
      }
    });
  }

  toggleProductToWishlist(productId: string): void {
    if (this.isWishlistPending(productId)) {
      return;
    }

    const request$ = this.isFavorite(productId)
      ? this.wishlistService.removeProductFromWishlist(productId)
      : this.wishlistService.addProductToWishlist(productId);

    request$.subscribe({
      next: (res) => {
        if (res?.status === 'success') {
          this.toast.success(res.message);
        }
      },
    });
  }
}

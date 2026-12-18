import { Product } from './../../../../core/models/product.interface';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ShopService } from '../../../../core/services/shop.service';
import { RatingStarsComponent } from '../../../home/components/product-section/components/rating-stars/rating-stars.component';
import { CartService } from '../../../cart/services/cart.service';
import { WishlistService } from '../../../wishlist/services/wishlist.service';
import { ToastService } from '../../../../core/services/toast.service';
import { concatMap, of } from 'rxjs';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ProductTabsComponent } from './components/product-tabs-component/product-tabs.component';
import { RelatedProductsComponent } from './components/related-products/related-products.component';

@Component({
  imports: [RatingStarsComponent, RouterLink, CurrencyPipe, DecimalPipe, ProductTabsComponent, RelatedProductsComponent],
  selector: 'app-shop-details',
  styleUrl: './shop-details.component.css',
  templateUrl: './shop-details.component.html',
})
export class ShopDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly shopService = inject(ShopService);
  private readonly cartService = inject(CartService);
  private readonly wishlistService = inject(WishlistService);
  private readonly toast = inject(ToastService);

  id = input<string>();
  productDetails = signal<Product | null>(null);
  isLoading = signal<boolean>(false);
  isAddingToCart = signal<boolean>(false);
  selectedQuantity = signal<number>(1);
  selectedImage = signal<string>('');

  unitPrice = computed(() => {
    const product = this.productDetails();
    if (!product) {
      return 0;
    }
    return product.priceAfterDiscount && product.priceAfterDiscount > 0
      ? product.priceAfterDiscount
      : product.price;
  });

  totalPrice = computed(() => this.unitPrice() * this.selectedQuantity());

  isDecreaseDisabled = computed(() => this.selectedQuantity() <= 1);

  isIncreaseDisabled = computed(() => {
    const available = this.productDetails()?.quantity ?? 0;
    return available <= 0 || this.selectedQuantity() >= available;
  });

  ngOnInit(): void {
    this.getProductDetails();
  }

  getProductDetails(): void {
    this.isLoading.set(true);
    this.selectedQuantity.set(1);

    this.shopService.getSpecificProduct(this.id() as string).subscribe({
      next: (res) => {
        this.productDetails.set(res.data);
        this.selectedImage.set(res.data.imageCover || res.data.images[0] || '');
        this.isLoading.set(false);
      },
      error: () => {
        this.productDetails.set(null);
        this.isLoading.set(false);
      }
    });
  }

  selectImage(imgUrl: string): void {
    this.selectedImage.set(imgUrl);
  }

  increaseQuantity(): void {
    if (!this.isIncreaseDisabled()) {
      this.selectedQuantity.update((q) => q + 1);
    }
  }

  decreaseQuantity(): void {
    if (!this.isDecreaseDisabled()) {
      this.selectedQuantity.update((q) => q - 1);
    }
  }

  isFavorite(productId: string): boolean {
    return this.wishlistService.isFavorite(productId);
  }

  addToCart(): void {
    const product = this.productDetails();
    if (!product || product.quantity <= 0 || this.isAddingToCart()) {
      return;
    }

    const qty = this.selectedQuantity();
    this.isAddingToCart.set(true);

    this.cartService
      .addProductToCart(product._id)
      .pipe(
        concatMap((addRes) => {
          if (qty === 1) {
            return of(addRes);
          }
          return this.cartService.updateCartProduct(product._id, qty);
        }),
      )
      .subscribe({
        next: (res) => {
          this.isAddingToCart.set(false);
          if (res?.status === 'success') {
            this.toast.success(res.message || 'Cart updated successfully!');
          }
        },
        error: () => {
          this.isAddingToCart.set(false);
        }
      });
  }

  toggleWishlist(productId: string): void {
    const request$ = this.isFavorite(productId)
      ? this.wishlistService.removeProductFromWishlist(productId)
      : this.wishlistService.addProductToWishlist(productId);

    request$.subscribe((res) => {
      if (res?.status === 'success') {
        this.toast.success(res.message);
      }
    });
  }
}

import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../../core/services/toast.service';
import Swal from 'sweetalert2';
import { AuthService } from '../../../auth/services/auth.service';
import { Cart } from '../../models/cart.interface';
import { CartService } from '../../services/cart.service';

const EMPTY_CART: Cart = {
  _id: '',
  cartOwner: '',
  products: [],
  totalCartPrice: 0,
};

const FREE_SHIPPING_THRESHOLD = 500;
const SHIPPING_FEE = 50;

@Component({
  imports: [RouterLink],
  selector: 'app-cart',
  styleUrl: './cart.component.css',
  templateUrl: './cart.component.html',
})
export class CartComponent implements OnInit {
  private readonly cartService = inject(CartService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  cartDetails = signal<Cart>(EMPTY_CART);
  isLoggedIn = computed(() => this.authService.isLogged());

  itemsCount = computed(() => {
    const products = this.cartDetails().products ?? [];
    return products.reduce((sum, item) => sum + (item.count || 0), 0);
  });

  isEmpty = computed(() => (this.cartDetails().products?.length ?? 0) === 0);

  subtotal = computed(() => {
    const products = this.cartDetails().products ?? [];
    if (products.length > 0) {
      return products.reduce((sum, item) => sum + (item.price || 0) * (item.count || 0), 0);
    }
    return this.cartDetails().totalCartPrice || 0;
  });

  qualifiesForFreeShipping = computed(() => this.subtotal() >= FREE_SHIPPING_THRESHOLD);

  remainingForFreeShipping = computed(() =>
    Math.max(0, FREE_SHIPPING_THRESHOLD - this.subtotal()),
  );

  shippingProgressPercent = computed(() => {
    const pct = (this.subtotal() / FREE_SHIPPING_THRESHOLD) * 100;
    return Math.min(100, Math.max(0, pct));
  });

  shippingCost = computed(() => {
    if (!this.isLoggedIn()) {
      return 0;
    }
    return this.qualifiesForFreeShipping() ? 0 : SHIPPING_FEE;
  });

  finalTotal = computed(() => this.subtotal() + this.shippingCost());

  ngOnInit(): void {
    this.getCartItems();
  }

  getCartItems(): void {
    this.cartService.getLoggedUserCart().subscribe((res) => {
      if (res?.status === 'success') {
        this.cartDetails.set(res.data ?? EMPTY_CART);
      }
    });
  }

  removeItem(productId: string, productTitle?: string): void {
    const safeTitle = productTitle ? productTitle : 'this item';

    Swal.fire({
      title: 'Remove Item?',
      html: `Remove <strong>${safeTitle}</strong> from your cart?`,
      iconHtml: '<i class="fa-solid fa-trash-can text-red-500 text-2xl"></i>',
      showCancelButton: true,
      confirmButtonText: 'Remove',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      buttonsStyling: false,
      customClass: {
        popup: 'rounded-2xl p-6 sm:p-7 max-w-md w-full border border-gray-100 shadow-xl',
        icon: 'w-16 h-16 bg-red-50 !border-0 flex items-center justify-center mx-auto mb-4',
        title: '!text-xl !sm:text-2xl !font-bold !text-slate-900 p-0 mb-2',
        htmlContainer: '!text-sm !text-gray-500 p-0 m-0 mb-6',
        actions: 'flex items-center justify-center gap-3 w-full m-0',
        cancelButton:
          'px-6 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-slate-800 font-semibold text-sm transition-colors cursor-pointer',
        confirmButton:
          'px-6 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm transition-colors cursor-pointer',
      },
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }

      this.cartService.removeSpecificCartItem(productId).subscribe((res) => {
        if (res?.status === 'success') {
          this.cartDetails.set(res.data ?? EMPTY_CART);
        }
      });
    });
  }

  updateItemQuantity(productId: string, count: number): void {
    if (count < 1) {
      this.removeItem(productId);
      return;
    }

    this.cartService.updateCartProduct(productId, count).subscribe((res) => {
      if (res?.status === 'success') {
        this.cartDetails.set(res.data ?? EMPTY_CART);
      }
    });
  }

  clearCart(): void {
    Swal.fire({
      title: 'Clear Your Cart?',
      html: 'All items will be removed from your cart. This<br>action cannot be undone.',
      iconHtml: '<i class="fa-solid fa-cart-shopping text-rose-500 text-2xl"></i>',
      showCancelButton: true,
      confirmButtonText: 'Yes, Clear All',
      cancelButtonText: 'Keep Shopping',
      reverseButtons: true,
      buttonsStyling: false,
      customClass: {
        popup: 'rounded-2xl p-6 sm:p-7 max-w-md w-full border border-gray-100 shadow-xl',
        icon: 'w-16 h-16 bg-red-50 !border-0 flex items-center justify-center mx-auto mb-4',
        title: '!text-xl !sm:text-2xl !font-bold !text-slate-900 p-0 mb-2',
        htmlContainer: '!text-sm !text-gray-500 p-0 m-0 mb-6',
        actions: 'flex items-center justify-center gap-3 w-full m-0',
        cancelButton:
          'px-6 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-slate-800 font-semibold text-sm transition-colors cursor-pointer',
        confirmButton:
          'px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-semibold text-sm transition-colors cursor-pointer',
      },
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }

      this.cartService.clearUserCart().subscribe((res) => {
        if (res?.message === 'success' || res?.status === 'success') {
          this.cartDetails.set(EMPTY_CART);
          this.toast.success('Cart cleared successfully!');
        }
      });
    });
  }

  goToLoginForCheckout(): void {
    this.toast.info('Please sign in to complete your order.');
    this.router.navigate(['/login'], {
      queryParams: { redirect: this.router.url },
    });
  }

  ifCartEmpty(): void {
    if (!this.authService.isLogged()) {
      this.goToLoginForCheckout();
      return;
    }

    if (this.isEmpty()) {
      this.toast.error('Your cart is empty! Please add items to continue your payment process.');
      this.router.navigate(['/shop']);
      return;
    }

    if (this.cartDetails()._id) {
      this.router.navigate(['/checkout', this.cartDetails()._id]);
    } else {
      this.toast.error('Something went wrong! Please try again in a few minutes.');
    }
  }
}

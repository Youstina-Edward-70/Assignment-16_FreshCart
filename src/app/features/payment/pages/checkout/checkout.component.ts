import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CartService } from '../../../cart/services/cart.service';
import { Router, RouterLink } from '@angular/router';
import { Cart, ProductElement } from '../../../cart/models/cart.interface';
import { ToastService } from '../../../../core/services/toast.service';
import { ProfileAddressService } from '../../../profile/services/profile-address.service';
import { Address } from '../../../profile/models/address.interface';

const EMPTY_CART: Cart = {
  _id: '',
  cartOwner: '',
  products: [],
  totalCartPrice: 0,
};

const FREE_SHIPPING_THRESHOLD = 500;
const SHIPPING_FEE = 50;

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-checkout',
  styleUrl: './checkout.component.css',
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly cartService = inject(CartService);
  private readonly addressService = inject(ProfileAddressService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  id = input<string>();

  method = signal<'cash' | 'visa'>('cash');
  savedAddresses = signal<Address[]>([]);
  selectedAddressId = signal<string | null>(null);
  isCustomAddress = signal<boolean>(false);
  cartDetails = signal<Cart>(EMPTY_CART);
  isSubmitting = signal<boolean>(false);
  isLoadingCart = signal<boolean>(true);

  isCartEmpty = computed(
    () => !this.isLoadingCart() && (this.cartDetails().products?.length ?? 0) === 0,
  );

  checkoutForm = this.fb.group({
    shippingAddress: this.fb.group({
      details: ['', [Validators.required, Validators.minLength(3)]],
      phone: ['', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]],
      city: ['', [Validators.required, Validators.minLength(3)]]
    })
  });

  shippingGroup = this.checkoutForm.controls.shippingAddress;

  itemsCount = computed(() => (this.cartDetails().products ?? []).length);

  subtotal = computed(() => this.cartDetails().totalCartPrice);

  shippingCost = computed(() => {
    if (this.subtotal() === 0) {
      return 0;
    }
    return this.subtotal() >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  });

  finalTotal = computed(() => this.subtotal() + this.shippingCost());

  submitButtonLabel = computed(() =>
    this.method() === 'cash' ? 'Place Order' : 'Proceed to Payment',
  );

  ngOnInit(): void {
    this.loadSavedAddresses();
    this.loadCartSummary();
  }

  private loadSavedAddresses(): void {
    this.addressService.getLoggedUserAddresses().subscribe({
      next: (res) => {
        const list: Address[] = Array.isArray(res?.data) ? res.data : [];
        this.savedAddresses.set(list);

        if (list.length > 0 && !this.isCustomAddress()) {
          this.selectAddress(list[0]);
        }
      },
      error: () => {
        this.savedAddresses.set([]);
      },
    });
  }

  private loadCartSummary(): void {
    this.isLoadingCart.set(true);

    this.cartService.getLoggedUserCart().subscribe({
      next: (res) => {
        if (res?.status === 'success' && res?.data) {
          this.cartDetails.set(res.data);
        }
        this.isLoadingCart.set(false);
      },
      error: () => {
        this.cartDetails.set(EMPTY_CART);
        this.isLoadingCart.set(false);
      }
    });
  }

  selectAddress(address: Address): void {
    this.selectedAddressId.set(address._id);
    this.isCustomAddress.set(false);
    this.shippingGroup.patchValue({
      city: address.city ?? '',
      details: address.details ?? '',
      phone: address.phone ?? '',
    });
    this.shippingGroup.markAsPristine();
    this.shippingGroup.markAsUntouched();
  }

  useDifferentAddress(): void {
    this.selectedAddressId.set(null);
    this.isCustomAddress.set(true);
    this.shippingGroup.reset({
      city: '',
      details: '',
      phone: '',
    });
  }

  selectPaymentMethod(paymentMethod: 'cash' | 'visa'): void {
    this.method.set(paymentMethod);
  }

  getItemUnitPrice(item: ProductElement): number {
    return item.price || item.product?.priceAfterDiscount || item.product?.price || 0;
  }

  getItemLineTotal(item: ProductElement): number {
    return this.getItemUnitPrice(item) * (item.count || 0);
  }

  submitForm(): void {
    if (this.isSubmitting()) return;

    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    const cartId = this.id() || this.cartDetails()._id;
    if (!cartId) {
      this.toast.error('Cart ID is missing. Please return to your cart and try again.');
      return;
    }

    this.isSubmitting.set(true);
    const payload = this.checkoutForm.value;

    if (this.method() === 'cash') {
      this.cartService.createCashOrder(cartId, payload).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res.status === 'success') {
            this.toast.success('Your cash order has been placed successfully!');
            this.router.navigate(['/allorders']);
          }
        },
        error: () => {
          this.isSubmitting.set(false);
        }
      });
    } else {
      this.cartService.createCheckoutSession(cartId, payload).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res.status === 'success') {
            open(res.session.url, '_self');
          }
        },
        error: () => {
          this.isSubmitting.set(false);
        }
      });
    }

  }
}

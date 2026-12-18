import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, PLATFORM_ID, Service, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { catchError, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';
import { Product } from '../../../core/models/product.interface';
import { ShopService } from '../../../core/services/shop.service';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../auth/services/auth.service';
import { Cart, ProductElement } from '../models/cart.interface';

export interface GuestCartItem {
  productId: string;
  count: number;
}

@Service()
export class CartService {
  private readonly httpClient = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly shopService = inject(ShopService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly guestCartKey = 'guest_cart_items';
  private readonly guestProductCache = new Map<string, Product>();

  cartCount = signal<number>(this.getInitialGuestCount());

  private getInitialGuestCount(): number {
    return this.readGuestCart().length;
  }

  private readGuestCart(): GuestCartItem[] {
    if (!this.isBrowser) {
      return [];
    }

    try {
      const raw = localStorage.getItem(this.guestCartKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter(
          (item): item is GuestCartItem =>
            Boolean(item?.productId) && typeof item?.count === 'number' && item.count > 0,
        )
        : [];
    } catch {
      return [];
    }
  }

  private writeGuestCart(items: GuestCartItem[]): void {
    const sanitized = items.filter((item) => item.count > 0);
    if (this.isBrowser) {
      localStorage.setItem(this.guestCartKey, JSON.stringify(sanitized));
    }
    this.cartCount.set(sanitized.length);
  }

  private clearGuestCartStorage(): void {
    if (this.isBrowser) {
      localStorage.removeItem(this.guestCartKey);
    }
    this.guestProductCache.clear();
    this.cartCount.set(0);
  }

  private emptyCart(): Cart {
    return {
      _id: '',
      cartOwner: '',
      products: [],
      totalCartPrice: 0,
    };
  }

  private updateCartCount(res: any): void {
    if (typeof res?.numOfCartItems === 'number') {
      this.cartCount.set(res.numOfCartItems);
      return;
    }

    if (Array.isArray(res?.data?.products)) {
      this.cartCount.set(res.data.products.length);
    }
  }

  private postCartItem(productId: string): Observable<any> {
    return this.httpClient
      .post(environment.baseurl + `cart`, { productId })
      .pipe(tap((res: any) => this.updateCartCount(res)));
  }

  private putCartItemCount(productId: string, count: number): Observable<any> {
    return this.httpClient
      .put(environment.baseurl + `cart/${productId}`, { count })
      .pipe(tap((res: any) => this.updateCartCount(res)));
  }

  private getProductForGuest(productId: string): Observable<Product | null> {
    const cached = this.guestProductCache.get(productId);
    if (cached) {
      return of(cached);
    }

    return this.shopService.getSpecificProduct(productId).pipe(
      map((res: any) => {
        const product = res?.data as Product | undefined;
        if (!product?._id) {
          return null;
        }
        this.guestProductCache.set(product._id, product);
        return product;
      }),
      catchError(() => of(null)),
    );
  }

  private buildGuestCartResponse(items: GuestCartItem[]): Observable<{
    status: string;
    numOfCartItems: number;
    data: Cart;
  }> {
    if (items.length === 0) {
      return of({
        status: 'success',
        numOfCartItems: 0,
        data: this.emptyCart(),
      });
    }

    const requests = items.map((item) =>
      this.getProductForGuest(item.productId).pipe(
        map((product) => {
          if (!product?._id) {
            return null;
          }
          const price = product.priceAfterDiscount || product.price;
          const element: ProductElement = {
            _id: product._id,
            count: item.count,
            price,
            product,
          };
          return element;
        }),
        catchError(() => of(null)),
      ),
    );

    return forkJoin(requests).pipe(
      map((elements) => {
        const products = elements.filter((el): el is ProductElement => Boolean(el));
        const validIds = new Set(products.map((p) => p.product._id));

        for (const cacheId of this.guestProductCache.keys()) {
          if (!validIds.has(cacheId)) {
            this.guestProductCache.delete(cacheId);
          }
        }

        if (products.length !== items.length) {
          this.writeGuestCart(
            products.map((p) => ({ productId: p.product._id, count: p.count })),
          );
        }
        const totalCartPrice = products.reduce(
          (sum, el) => sum + el.price * el.count,
          0,
        );
        return {
          status: 'success',
          numOfCartItems: this.cartCount(),
          data: {
            _id: '',
            cartOwner: '',
            products,
            totalCartPrice,
          },
        };
      }),
    );
  }

  addProductToCart(productId: string): Observable<any> {
    if (!this.authService.isLogged()) {
      const items = this.readGuestCart();
      const existing = items.find((i) => i.productId === productId);
      if (existing) {
        existing.count += 1;
      } else {
        items.push({ productId, count: 1 });
      }
      this.writeGuestCart(items);
      return of({
        status: 'success',
        message: 'Product added successfully to guest cart',
        numOfCartItems: this.cartCount(),
        data: { products: items },
      });
    }

    return this.postCartItem(productId);
  }

  syncGuestCartWithServer(): Observable<any> {
    const guestItems = this.readGuestCart();
    if (guestItems.length === 0) {
      return this.getLoggedUserCart();
    }

    const requests = guestItems.map((item) =>
      this.postCartItem(item.productId).pipe(
        switchMap(() =>
          item.count > 1 ? this.putCartItemCount(item.productId, item.count) : of(null),
        ),
        map(() => ({ productId: item.productId, ok: true as const })),
        catchError((error) => of({ productId: item.productId, ok: false as const, error })),
      ),
    );

    return forkJoin(requests).pipe(
      switchMap((results) => {
        const failedCount = results.filter((r) => !r.ok).length;
        const successCount = results.length - failedCount;

        this.clearGuestCartStorage();

        return this.getLoggedUserCart().pipe(
          tap(() => {
            if (failedCount > 0 && successCount > 0) {
              this.toast.warning(
                `Synced ${successCount} cart item(s), while ${failedCount} item(s) could not be added.`
              );
            } else if (failedCount > 0 && successCount === 0) {
              this.toast.error(
                'Could not sync your saved cart items. Please try adding them again.'
              );
            } else {
              this.toast.info('Cart updated successfully!');
            }
          }),
        );
      }),
    );
  }

  updateCartProduct(productId: string, count: number): Observable<any> {
    if (!this.authService.isLogged()) {
      if (count <= 0) {
        return this.removeSpecificCartItem(productId);
      }

      const items = this.readGuestCart();
      const target = items.find((i) => i.productId === productId);
      if (target) {
        target.count = count;
      } else {
        items.push({ productId, count });
      }
      this.writeGuestCart(items);

      return this.buildGuestCartResponse(items);
    }

    return this.putCartItemCount(productId, count);
  }

  getLoggedUserCart(): Observable<any> {
    if (!this.authService.isLogged()) {
      return this.buildGuestCartResponse(this.readGuestCart());
    }

    return this.httpClient
      .get(environment.baseurl + `cart`)
      .pipe(tap((res: any) => this.updateCartCount(res)));
  }

  removeSpecificCartItem(productId: string): Observable<any> {
    if (!this.authService.isLogged()) {
      this.guestProductCache.delete(productId);
      const filtered = this.readGuestCart().filter((i) => i.productId !== productId);
      this.writeGuestCart(filtered);
      return this.buildGuestCartResponse(filtered);
    }

    return this.httpClient
      .delete(environment.baseurl + `cart/${productId}`)
      .pipe(tap((res: any) => this.updateCartCount(res)));
  }

  clearUserCart(): Observable<any> {
    if (!this.authService.isLogged()) {
      this.clearGuestCartStorage();
      this.cartCount.set(0);
      return of({ message: 'success' });
    }

    return this.httpClient.delete(environment.baseurl + `cart`).pipe(
      tap(() => this.cartCount.set(0)),
    );
  }

  // Payment methods
  createCashOrder(cartId: string, data: object): Observable<any> {
    return this.httpClient
      .post(environment.baseurl + `orders/${cartId}`, data)
      .pipe(tap(() => this.cartCount.set(0)));
  }

  createCheckoutSession(cartId: string, data: object): Observable<any> {
    return this.httpClient.post(
      environment.baseurl + `orders/checkout-session/${cartId}?url=http://localhost:4200/`,
      data,
    );
  }

  getUserOrders(): Observable<any> {
    return this.httpClient.get(environment.baseurl + `orders/user/${this.authService.user()?.id}`);
  }
}

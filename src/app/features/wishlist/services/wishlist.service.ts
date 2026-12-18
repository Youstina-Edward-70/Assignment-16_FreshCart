import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, inject, PLATFORM_ID, Service, signal } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import {
  catchError,
  finalize,
  forkJoin,
  map,
  Observable,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { Product } from '../../../core/models/product.interface';
import { ShopService } from '../../../core/services/shop.service';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../auth/services/auth.service';

@Service()
export class WishlistService {
  private readonly httpClient = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly shopService = inject(ShopService);
  private readonly toastr = inject(ToastrService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly guestWishlistKey = 'guest_wishlist_ids';
  private readonly pendingIds = signal<Set<string>>(new Set());

  private isSyncing = false;
  private hasLoadedServer = false;

  readonly wishlistIds = signal<string[]>(this.readGuestWishlist());
  readonly wishlistItems = signal<Product[]>([]);
  readonly wishlistCount = signal<number>(this.wishlistIds().length);

  private readonly favoriteIdSet = computed(() => new Set(this.wishlistIds()));

  private readGuestWishlist(): string[] {
    if (!isPlatformBrowser(this.platformId)) {
      return [];
    }

    try {
      const raw = localStorage.getItem(this.guestWishlistKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
        : [];
    } catch {
      return [];
    }
  }

  private writeGuestWishlist(ids: string[]): string[] {
    const uniqueIds = Array.from(new Set(ids));
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.guestWishlistKey, JSON.stringify(uniqueIds));
    }
    this.wishlistIds.set(uniqueIds);
    this.wishlistCount.set(uniqueIds.length);
    return uniqueIds;
  }

  private clearGuestWishlist(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(this.guestWishlistKey);
    }
  }

  private extractIds(items: unknown): string[] {
    if (!Array.isArray(items)) {
      return [];
    }

    return Array.from(
      new Set(
        items
          .map((item: any) => (typeof item === 'string' ? item : item?._id || item?.id))
          .filter((id): id is string => typeof id === 'string' && id.length > 0),
      ),
    );
  }

  private setServerWishlistIds(ids: string[]): string[] {
    const uniqueIds = Array.from(new Set(ids));
    this.wishlistIds.set(uniqueIds);
    this.wishlistCount.set(uniqueIds.length);
    return uniqueIds;
  }

  private addPending(productId: string): void {
    this.pendingIds.update((set) => {
      const next = new Set(set);
      next.add(productId);
      return next;
    });
  }

  private removePending(productId: string): void {
    this.pendingIds.update((set) => {
      const next = new Set(set);
      next.delete(productId);
      return next;
    });
  }

  isPending(productId: string): boolean {
    return this.pendingIds().has(productId);
  }

  isFavorite(productId: string): boolean {
    return this.favoriteIdSet().has(productId);
  }

  loadGuestWishlist(): void {
    this.hasLoadedServer = false;
    this.wishlistItems.set([]);
    const guestIds = this.readGuestWishlist();
    this.wishlistIds.set(guestIds);
    this.wishlistCount.set(guestIds.length);
  }

  resetWishlistState(): void {
    this.hasLoadedServer = false;
    this.isSyncing = false;
    this.wishlistItems.set([]);
    this.loadGuestWishlist();
  }

  ensureLoggedWishlistLoaded(): Observable<any> {
    if (this.isSyncing || this.hasLoadedServer) {
      return of(null);
    }
    return this.getLoggedUserWishlist();
  }

  getLoggedUserWishlist(): Observable<any> {
    return this.httpClient.get(environment.baseurl + `wishlist`).pipe(
      tap((res: any) => {
        const products = Array.isArray(res?.data) ? (res.data as Product[]) : [];
        const ids = this.extractIds(products);
        this.wishlistItems.set(products);
        this.setServerWishlistIds(ids);
        this.hasLoadedServer = true;
      }),
    );
  }

  getGuestWishlistProducts(): Observable<Product[]> {
    const guestIds = this.readGuestWishlist();
    if (guestIds.length === 0) {
      this.wishlistItems.set([]);
      this.wishlistIds.set([]);
      this.wishlistCount.set(0);
      return of([]);
    }

    const requests = guestIds.map((productId) =>
      this.shopService.getSpecificProduct(productId).pipe(
        map((res: any) => (res?.data as Product) ?? null),
        catchError(() => of(null)),
      ),
    );

    return forkJoin(requests).pipe(
      map((items) => items.filter((item): item is Product => Boolean(item && item._id))),
      tap((products) => {
        this.wishlistItems.set(products);
        const validIds = products.map((p) => p._id);
        if (validIds.length !== guestIds.length) {
          this.writeGuestWishlist(validIds);
        }
      }),
    );
  }

  addProductToWishlist(productId: string): Observable<any> {
    if (!this.authService.isLogged()) {
      const currentIds = this.readGuestWishlist();
      const updatedIds = currentIds.includes(productId)
        ? this.writeGuestWishlist(currentIds)
        : this.writeGuestWishlist([...currentIds, productId]);

      return of({
        status: 'success',
        message: 'Product added successfully to your wishlist',
        data: updatedIds,
      });
    }

    const previousIds = this.wishlistIds();
    this.addPending(productId);
    if (!previousIds.includes(productId)) {
      this.setServerWishlistIds([...previousIds, productId]);
    }

    return this.httpClient
      .post(environment.baseurl + `wishlist`, {
        productId: productId,
      })
      .pipe(
        tap((res: any) => {
          if (Array.isArray(res?.data)) {
            this.setServerWishlistIds(this.extractIds(res.data));
          }
        }),
        catchError((err) => {
          this.setServerWishlistIds(previousIds);
          return throwError(() => err);
        }),
        finalize(() => {
          this.removePending(productId);
        }),
      );
  }

  removeProductFromWishlist(productId: string): Observable<any> {
    if (!this.authService.isLogged()) {
      const filtered = this.readGuestWishlist().filter((id) => id !== productId);
      const updatedIds = this.writeGuestWishlist(filtered);
      this.wishlistItems.update((items) => items.filter((item) => item._id !== productId));

      return of({
        status: 'success',
        message: 'Product removed successfully from your wishlist',
        data: updatedIds,
      });
    }

    const previousIds = this.wishlistIds();
    const previousItems = this.wishlistItems();
    this.addPending(productId);
    this.setServerWishlistIds(previousIds.filter((id) => id !== productId));
    this.wishlistItems.set(previousItems.filter((item) => item._id !== productId));

    return this.httpClient.delete(environment.baseurl + `wishlist/${productId}`).pipe(
      tap((res: any) => {
        if (Array.isArray(res?.data)) {
          this.setServerWishlistIds(this.extractIds(res.data));
        }
      }),
      catchError((err) => {
        this.setServerWishlistIds(previousIds);
        this.wishlistItems.set(previousItems);
        return throwError(() => err);
      }),
      finalize(() => {
        this.removePending(productId);
      }),
    );
  }

  syncGuestWishlistWithServer(): Observable<any> {
    const guestIds = this.readGuestWishlist();
    if (guestIds.length === 0) {
      return this.getLoggedUserWishlist();
    }

    this.isSyncing = true;

    const requests = guestIds.map((productId) =>
      this.httpClient
        .post(environment.baseurl + `wishlist`, {
          productId: productId,
        })
        .pipe(
          map(() => ({ productId, ok: true as const })),
          catchError((error) => of({ productId, ok: false as const, error })),
        ),
    );

    return forkJoin(requests).pipe(
      switchMap((results) => {
        const failedCount = results.filter((r) => !r.ok).length;
        const successCount = results.length - failedCount;

        this.clearGuestWishlist();

        return this.getLoggedUserWishlist().pipe(
          tap(() => {
            if (failedCount > 0 && successCount > 0) {
              this.toastr.warning(
                `Synced ${successCount} wishlist item(s), while ${failedCount} item(s) could not be added.`,
                'Fresh Cart',
              );
            } else if (failedCount > 0 && successCount === 0) {
              this.toastr.error(
                'Could not sync your saved wishlist items. Please try adding them again.',
                'Fresh Cart',
              );
            } else {
              this.toastr.info('Wishlist updated successfully!', 'Fresh Cart');
            }
          }),
        );
      }),
      finalize(() => {
        this.isSyncing = false;
      }),
    );
  }
}

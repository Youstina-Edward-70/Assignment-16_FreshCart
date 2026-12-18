import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { Category } from '../../core/models/category.interface';
import { CategoriesService } from '../../core/services/categories.service';
import { AuthService } from '../../features/auth/services/auth.service';
import { CartService } from '../../features/cart/services/cart.service';
import { WishlistService } from '../../features/wishlist/services/wishlist.service';

@Component({
  imports: [RouterLink, RouterLinkActive, ReactiveFormsModule],
  selector: 'app-navbar',
  styleUrl: './navbar.component.css',
  templateUrl: './navbar.component.html',
})
export class NavbarComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly cartService = inject(CartService);
  private readonly wishlistService = inject(WishlistService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly categoriesContainer = viewChild<ElementRef<HTMLElement>>('categoriesContainer');
  private readonly profileContainer = viewChild<ElementRef<HTMLElement>>('profileContainer');

  private categoriesCloseTimer: ReturnType<typeof setTimeout> | null = null;

  isLogged = computed(() => this.authService.isLogged());
  currentUser = computed(() => this.authService.user());

  categories = signal<Category[]>([]);
  categoriesError = signal(false);
  categoriesOpen = signal(false);
  profileOpen = signal(false);
  mobileMenuOpen = signal(false);
  currentUrl = signal<string>(this.router.url);

  // Highlight Shop for /shop and /shop/:slug/:id, except when filtered by ?category=...
  isShopActive = computed<boolean>(() => {
    const urlTree = this.router.parseUrl(this.currentUrl());
    const primarySegments = urlTree.root.children['primary']?.segments ?? [];
    const firstSegment = primarySegments[0]?.path;
    const hasCategoryParam = Boolean(urlTree.queryParamMap.get('category'));
    return firstSegment === 'shop' && !hasCategoryParam;
  });

  // Highlight Categories for /categories... OR /shop?category=...
  isCategoriesActive = computed<boolean>(() => {
    const urlTree = this.router.parseUrl(this.currentUrl());
    const primarySegments = urlTree.root.children['primary']?.segments ?? [];
    const firstSegment = primarySegments[0]?.path;
    const hasCategoryParam = Boolean(urlTree.queryParamMap.get('category'));
    return firstSegment === 'categories' || (firstSegment === 'shop' && hasCategoryParam);
  });

  cartCount = computed(() => this.cartService.cartCount());
  wishlistCount = computed(() => this.wishlistService.wishlistCount());

  searchForm = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      if (this.isLogged()) {
        this.loadAuthenticatedCounts();
      } else {
        this.cartService.cartCount.set(0);
        this.wishlistService.loadGuestWishlist();
      }
    });
  }

  ngOnInit(): void {
    this.authService.hydrateFromStorage();
    this.getCategories();
    this.currentUrl.set(this.router.url);

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.closeMenus();
        this.closeMobileMenu();
      });
  }

  ngOnDestroy(): void {
    this.clearCategoriesCloseTimer();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (!target) {
      return;
    }

    const categoriesEl = this.categoriesContainer()?.nativeElement;
    if (this.categoriesOpen() && categoriesEl && !categoriesEl.contains(target)) {
      this.categoriesOpen.set(false);
    }

    const profileEl = this.profileContainer()?.nativeElement;
    if (this.profileOpen() && profileEl && !profileEl.contains(target)) {
      this.profileOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.closeMenus();
    this.closeMobileMenu();
  }

  onSearchSubmit(): void {
    const term = this.searchForm.controls.q.value.trim();

    this.closeMenus();
    this.closeMobileMenu();
    this.router.navigate(['/search'], { queryParams: { q: term } });
  }

  private loadAuthenticatedCounts(): void {
    this.cartService
      .getLoggedUserCart()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          if (typeof res?.numOfCartItems === 'number') {
            this.cartService.cartCount.set(res.numOfCartItems);
          }
        },
        error: () => {
          this.cartService.cartCount.set(0);
        },
      });

    this.wishlistService
      .ensureLoggedWishlistLoaded()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.wishlistService.resetWishlistState();
        },
      });
  }

  getCategories(): void {
    this.categoriesService.getAllCategories().subscribe({
      next: (response: { data?: Category[] }) => this.categories.set(response.data ?? []),
      error: (error: unknown) => {
        this.categoriesError.set(true);
        console.error('Unable to load categories for the navigation menu.', error);
      },
    });
  }

  openCategories(): void {
    this.clearCategoriesCloseTimer();
    this.categoriesOpen.set(true);
    this.profileOpen.set(false);
  }

  scheduleCloseCategories(): void {
    this.clearCategoriesCloseTimer();
    this.categoriesCloseTimer = setTimeout(() => {
      this.categoriesOpen.set(false);
    }, 120);
  }

  toggleCategories(): void {
    this.clearCategoriesCloseTimer();
    this.categoriesOpen.update((open) => !open);
    this.profileOpen.set(false);
  }

  toggleProfile(): void {
    this.clearCategoriesCloseTimer();
    this.profileOpen.update((open) => !open);
    this.categoriesOpen.set(false);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
    this.closeMenus();
  }

  closeMenus(): void {
    this.clearCategoriesCloseTimer();
    this.categoriesOpen.set(false);
    this.profileOpen.set(false);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  onSignOut(): void {
    this.closeMenus();
    this.closeMobileMenu();
    this.cartService.cartCount.set(0);
    this.wishlistService.resetWishlistState();
    this.authService.signOut();
  }

  private clearCategoriesCloseTimer(): void {
    if (this.categoriesCloseTimer !== null) {
      clearTimeout(this.categoriesCloseTimer);
      this.categoriesCloseTimer = null;
    }
  }
}

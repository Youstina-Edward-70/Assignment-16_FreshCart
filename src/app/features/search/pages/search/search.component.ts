import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Brand, Product } from '../../../../core/models/product.interface';
import { BrandsService } from '../../../../core/services/brands.service';
import { CategoriesService } from '../../../../core/services/categories.service';
import { ProductQueryParams, ShopService } from '../../../../core/services/shop.service';
import { ProductCardComponent } from '../../../../shared/ui/productCard/productCard.component';
import { ProductSearchPipe } from '../../pipes/product-search-pipe';

export type SortOption =
  | ''
  | 'price'
  | '-price'
  | '-ratingsAverage'
  | 'ratingsAverage'
  | 'title'
  | '-title';

const VALID_SORT_OPTIONS = new Set<SortOption>([
  '',
  'price',
  '-price',
  '-ratingsAverage',
  'ratingsAverage',
  'title',
  '-title',
]);

@Component({
  imports: [NgTemplateOutlet, RouterLink, ProductSearchPipe, ProductCardComponent],
  selector: 'app-search',
  styleUrl: './search.component.css',
  templateUrl: './search.component.html',
})
export class SearchComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly shopService = inject(ShopService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly brandsService = inject(BrandsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  private priceDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  readonly pageSize = 12;

  readonly products = signal<Product[]>([]);
  readonly categories = signal<Brand[]>([]);
  readonly brands = signal<Brand[]>([]);
  readonly isLoading = signal<boolean>(true);

  readonly currentPage = signal<number>(1);
  readonly viewMode = signal<'grid' | 'list'>('grid');
  readonly isMobileFiltersOpen = signal<boolean>(false);

  // URL query parameters as the single source of truth
  private readonly queryParamMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly searchQuery = computed<string>(() => this.queryParamMap().get('q') ?? '');
  readonly selectedCategoryIds = computed<string[]>(() =>
    this.queryParamMap().getAll('category').filter(Boolean),
  );
  readonly selectedBrandIds = computed<string[]>(() =>
    this.queryParamMap().getAll('brand').filter(Boolean),
  );
  readonly minPrice = computed<number | undefined>(() =>
    this.parsePrice(this.queryParamMap().get('minPrice') ?? ''),
  );
  readonly maxPrice = computed<number | undefined>(() =>
    this.parsePrice(this.queryParamMap().get('maxPrice') ?? ''),
  );
  readonly sortBy = computed<SortOption>(() =>
    this.parseSortOption(this.queryParamMap().get('sort')),
  );

  // Local input drafts (committed to URL on Enter or debounce)
  readonly searchInput = signal<string>(this.searchQuery());
  readonly minPriceInput = signal<string>(
    this.minPrice() !== undefined ? String(this.minPrice()) : '',
  );
  readonly maxPriceInput = signal<string>(
    this.maxPrice() !== undefined ? String(this.maxPrice()) : '',
  );

  readonly pricePresets = [
    { label: 'Under 500', max: 500 },
    { label: 'Under 1K', max: 1000 },
    { label: 'Under 5K', max: 5000 },
    { label: 'Under 10K', max: 10000 },
  ];

  readonly sortOptions: { value: SortOption; label: string }[] = [
    { value: '', label: 'Relevance' },
    { value: 'price', label: 'Price: Low to High' },
    { value: '-price', label: 'Price: High to Low' },
    { value: '-ratingsAverage', label: 'Rating: High to Low' },
    { value: 'ratingsAverage', label: 'Rating: Low to High' },
    { value: 'title', label: 'Name: A to Z' },
    { value: '-title', label: 'Name: Z to A' },
  ];

  readonly selectedCategories = computed(() => {
    const idSet = new Set(this.selectedCategoryIds());
    return this.categories().filter((cat) => idSet.has(cat._id));
  });

  readonly selectedBrands = computed(() => {
    const idSet = new Set(this.selectedBrandIds());
    return this.brands().filter((brand) => idSet.has(brand._id));
  });

  readonly priceChipLabel = computed<string>(() => {
    const min = this.minPrice();
    const max = this.maxPrice();
    if (min === undefined && max === undefined) {
      return '';
    }
    if (min !== undefined && max !== undefined) {
      return `${min} - ${max} EGP`;
    }
    if (max !== undefined) {
      return `0 - ${max} EGP`;
    }
    return `From ${min} EGP`;
  });

  readonly hasActiveFilters = computed<boolean>(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.selectedCategoryIds().length > 0 ||
      this.selectedBrandIds().length > 0 ||
      this.minPrice() !== undefined ||
      this.maxPrice() !== undefined,
  );

  readonly skeletonItems = [1, 2, 3, 4, 5, 6, 7, 8];

  constructor() {
    // Sync local draft inputs when URL query params change (e.g. Navbar search, back/forward, Clear all)
    effect(() => {
      const q = this.searchQuery();
      this.searchInput.set(q);

      const urlMin = this.minPrice();
      if (this.parsePrice(this.minPriceInput()) !== urlMin) {
        this.minPriceInput.set(urlMin !== undefined ? String(urlMin) : '');
      }

      const urlMax = this.maxPrice();
      if (this.parsePrice(this.maxPriceInput()) !== urlMax) {
        this.maxPriceInput.set(urlMax !== undefined ? String(urlMax) : '');
      }

      this.currentPage.set(1);
    });

    // Fetch all matching products from backend whenever URL filters or sort change
    effect((onCleanup) => {
      const params: ProductQueryParams = {
        ...(this.sortBy() ? { sort: this.sortBy() } : {}),
        ...(this.minPrice() !== undefined ? { 'price[gte]': this.minPrice() } : {}),
        ...(this.maxPrice() !== undefined ? { 'price[lte]': this.maxPrice() } : {}),
        ...(this.selectedCategoryIds().length > 0
          ? { 'category[in]': this.selectedCategoryIds() }
          : {}),
        ...(this.selectedBrandIds().length > 0 ? { brand: this.selectedBrandIds() } : {}),
      };

      this.isLoading.set(true);
      const sub = this.shopService.getAllMatchingProducts(params).subscribe({
        next: (items) => {
          this.products.set(items);
          this.isLoading.set(false);
        },
        error: () => {
          this.products.set([]);
          this.isLoading.set(false);
        },
      });

      onCleanup(() => sub.unsubscribe());
    });
  }

  ngOnInit(): void {
    this.categoriesService
      .getAllCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.categories.set(res?.data ?? []),
      });

    this.brandsService
      .getAllBrands()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.brands.set(res?.data ?? []),
      });
  }

  ngOnDestroy(): void {
    this.clearPriceDebounce();
    this.setBodyScrollLock(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isMobileFiltersOpen()) {
      this.closeMobileFilters();
    }
  }

  onSearchInput(value: string): void {
    this.searchInput.set(value);
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    const trimmed = this.searchInput().trim();
    this.updateUrlParams({ q: trimmed || null });
  }

  clearSearchQuery(): void {
    this.searchInput.set('');
    this.updateUrlParams({ q: null });
  }

  isCategorySelected(id: string): boolean {
    return this.selectedCategoryIds().includes(id);
  }

  toggleCategory(id: string): void {
    const current = this.selectedCategoryIds();
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];

    this.updateUrlParams({
      category: next.length > 0 ? next : null,
    });
  }

  isBrandSelected(id: string): boolean {
    return this.selectedBrandIds().includes(id);
  }

  toggleBrand(id: string): void {
    const current = this.selectedBrandIds();
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];

    this.updateUrlParams({
      brand: next.length > 0 ? next : null,
    });
  }

  onMinPriceInput(raw: string): void {
    this.minPriceInput.set(raw);
    this.schedulePriceSync();
  }

  onMaxPriceInput(raw: string): void {
    this.maxPriceInput.set(raw);
    this.schedulePriceSync();
  }

  applyPriceImmediately(): void {
    this.clearPriceDebounce();
    const min = this.parsePrice(this.minPriceInput());
    const max = this.parsePrice(this.maxPriceInput());
    this.updateUrlParams({
      minPrice: min ?? null,
      maxPrice: max ?? null,
    });
  }

  applyMaxPricePreset(max: number): void {
    this.clearPriceDebounce();
    const isSame = this.maxPrice() === max && this.minPrice() === undefined;

    if (isSame) {
      this.minPriceInput.set('');
      this.maxPriceInput.set('');
      this.updateUrlParams({ minPrice: null, maxPrice: null });
    } else {
      this.minPriceInput.set('');
      this.maxPriceInput.set(String(max));
      this.updateUrlParams({ minPrice: null, maxPrice: max });
    }
  }

  clearPriceFilter(): void {
    this.clearPriceDebounce();
    this.minPriceInput.set('');
    this.maxPriceInput.set('');
    this.updateUrlParams({ minPrice: null, maxPrice: null });
  }

  clearAllFilters(): void {
    this.clearPriceDebounce();
    this.searchInput.set('');
    this.minPriceInput.set('');
    this.maxPriceInput.set('');

    this.updateUrlParams({
      q: null,
      category: null,
      brand: null,
      minPrice: null,
      maxPrice: null,
    });
  }

  onSortChange(value: string): void {
    const sort = this.parseSortOption(value);
    this.updateUrlParams({ sort: sort || null });
  }

  setViewMode(mode: 'grid' | 'list'): void {
    this.viewMode.set(mode);
  }

  openMobileFilters(): void {
    this.isMobileFiltersOpen.set(true);
    this.setBodyScrollLock(true);
  }

  closeMobileFilters(): void {
    this.isMobileFiltersOpen.set(false);
    this.setBodyScrollLock(false);
  }

  // Client-side pagination helpers (12 items per page)
  getTotalPages(totalItems: number): number {
    return Math.max(1, Math.ceil(totalItems / this.pageSize));
  }

  getSafePage(totalPages: number): number {
    return Math.min(Math.max(1, this.currentPage()), totalPages);
  }

  getPaginatedProducts(items: Product[], page: number): Product[] {
    const start = (page - 1) * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  getPagesArray(totalPages: number): number[] {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  goToPage(page: number, totalPages: number): void {
    if (page >= 1 && page <= totalPages) {
      this.currentPage.set(page);
      if (isPlatformBrowser(this.platformId)) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  private updateUrlParams(changes: {
    q?: string | null;
    sort?: SortOption | null;
    category?: string[] | null;
    brand?: string[] | null;
    minPrice?: number | null;
    maxPrice?: number | null;
  }): void {
    const current = this.queryParamMap();
    const nextQ = changes.q !== undefined ? changes.q : current.get('q');
    const nextSort = changes.sort !== undefined ? changes.sort : current.get('sort');
    const nextCategories =
      changes.category !== undefined ? changes.category : current.getAll('category');
    const nextBrands = changes.brand !== undefined ? changes.brand : current.getAll('brand');
    const nextMinPrice =
      changes.minPrice !== undefined
        ? changes.minPrice
        : this.parsePrice(current.get('minPrice') ?? '') ?? null;
    const nextMaxPrice =
      changes.maxPrice !== undefined
        ? changes.maxPrice
        : this.parsePrice(current.get('maxPrice') ?? '') ?? null;

    const queryParams: Record<string, string | number | string[] | null> = {
      ...(nextQ ? { q: nextQ } : {}),
      ...(nextSort ? { sort: nextSort } : {}),
      ...(nextCategories && nextCategories.length > 0 ? { category: nextCategories } : {}),
      ...(nextBrands && nextBrands.length > 0 ? { brand: nextBrands } : {}),
      ...(nextMinPrice !== null ? { minPrice: nextMinPrice } : {}),
      ...(nextMaxPrice !== null ? { maxPrice: nextMaxPrice } : {}),
    };

    this.currentPage.set(1);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
    });
  }

  private schedulePriceSync(): void {
    this.clearPriceDebounce();
    this.priceDebounceTimer = setTimeout(() => {
      const min = this.parsePrice(this.minPriceInput());
      const max = this.parsePrice(this.maxPriceInput());
      this.updateUrlParams({
        minPrice: min ?? null,
        maxPrice: max ?? null,
      });
    }, 350);
  }

  private parseSortOption(raw: string | null): SortOption {
    const candidate = (raw ?? '') as SortOption;
    return VALID_SORT_OPTIONS.has(candidate) ? candidate : '';
  }

  private parsePrice(raw: string): number | undefined {
    const trimmed = raw.trim();
    if (!trimmed) {
      return undefined;
    }
    const num = Number(trimmed);
    return !Number.isNaN(num) && num >= 0 ? num : undefined;
  }

  private clearPriceDebounce(): void {
    if (this.priceDebounceTimer !== null) {
      clearTimeout(this.priceDebounceTimer);
      this.priceDebounceTimer = null;
    }
  }

  private setBodyScrollLock(locked: boolean): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.document.body.style.overflow = locked ? 'hidden' : '';
  }
}

import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ProductQueryParams, ShopService } from '../../../../core/services/shop.service';
import { Brand, Product } from '../../../../core/models/product.interface';
import { ProductCardComponent } from '../../../../shared/ui/productCard/productCard.component';
import { CategoriesService } from '../../../../core/services/categories.service';
import { BrandsService } from '../../../../core/services/brands.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

export type FilterKind = 'category' | 'subcategory' | 'brand' | null;

export interface ActiveFilterState {
  kind: FilterKind;
  id: string | null;
  name: string;
  image?: string;
  category?: string;
}

@Component({
  selector: 'app-shop',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.css',
})
export class ShopComponent {
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly shopService = inject(ShopService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly brandsService = inject(BrandsService);

  products = signal<Product[]>([]);
  filterEntity = signal<Brand | null>(null);
  isLoading = signal<boolean>(false);

  private readonly queryParams = toSignal(
    this.activatedRoute.queryParamMap.pipe(
      map((params) => ({
        category: params.get('category'),
        subcategory: params.get('subcategory'),
        brand: params.get('brand'),
      }))
    ),
    {
      initialValue: {
        category: this.activatedRoute.snapshot.queryParamMap.get('category'),
        subcategory: this.activatedRoute.snapshot.queryParamMap.get('subcategory'),
        brand: this.activatedRoute.snapshot.queryParamMap.get('brand'),
      },
    }
  );

  activeFilter = computed<ActiveFilterState>(() => {
    const { category, subcategory, brand } = this.queryParams();
    const entity = this.filterEntity();

    if (category) {
      return {
        kind: 'category',
        id: category,
        name: entity?.name ?? 'Category',
        image: entity?.image,
      };
    }
    if (subcategory) {
      return {
        kind: 'subcategory',
        id: subcategory,
        name: entity?.name ?? 'Subcategory',
        category: entity?.category,
      };
    }
    if (brand) {
      return {
        kind: 'brand',
        id: brand,
        name: entity?.name ?? 'Brand',
        image: entity?.image,
      };
    }

    return {
      kind: null,
      id: null,
      name: 'All Products',
    };
  });

  constructor() {
    effect(() => {
      const { category, subcategory, brand } = this.queryParams();

      this.loadShopData(category, subcategory, brand);
    });
  }

  private loadShopData(
    category: string | null,
    subcategory: string | null,
    brand: string | null
  ): void {
    this.isLoading.set(true);

    const query: ProductQueryParams = {
      ...(category ? { category } : {}),
      ...(!category && subcategory ? { subcategory } : {}),
      ...(!category && !subcategory && brand ? { brand } : {}),
    };

    this.shopService.getAllProducts(query).subscribe({
      next: (res) => {
        this.products.set(res?.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.products.set([]);
        this.isLoading.set(false);
      },
    });

    if (category) {
      this.categoriesService.getSpecificCategory(category).subscribe({
        next: (res) => this.filterEntity.set(res?.data ?? null),
        error: () => this.filterEntity.set(null),
      });
    } else if (subcategory) {
      this.categoriesService.getSpecificSubcategory(subcategory).subscribe({
        next: (res) => this.filterEntity.set(res?.data ?? null),
        error: () => this.filterEntity.set(null),
      });
    } else if (brand) {
      this.brandsService.getSpecificBrand(brand).subscribe({
        next: (res) => this.filterEntity.set(res?.data ?? null),
        error: () => this.filterEntity.set(null),
      });
    } else {
      this.filterEntity.set(null);
    }
  }

  clearFilters(): void {
    this.router.navigate(['/shop']);
  }
}

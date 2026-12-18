import { Component, computed, effect, ElementRef, inject, input, OnDestroy, signal, viewChild } from '@angular/core';
import { ShopService } from '../../../../../../core/services/shop.service';
import { Product } from '../../../../../../core/models/product.interface';
import { ProductCardComponent } from '../../../../../../shared/ui/productCard/productCard.component';

@Component({
  imports: [ProductCardComponent],
  selector: 'app-related-products',
  styleUrl: './related-products.component.css',
  templateUrl: './related-products.component.html',
})
export class RelatedProductsComponent implements OnDestroy {
  private readonly shopService = inject(ShopService);

  product = input.required<Product>();

  trackContainer = viewChild<ElementRef<HTMLDivElement>>('trackContainer');

  relatedProducts = signal<Product[]>([]);
  isLoading = signal<boolean>(false);
  currentIndex = signal<number>(0);
  visibleCards = signal<number>(5);

  private readonly onResize = (): void => {
    const width = window.innerWidth;
    if (width < 640) {
      this.visibleCards.set(1);
    } else if (width < 768) {
      this.visibleCards.set(2);
    } else if (width < 1024) {
      this.visibleCards.set(3);
    } else if (width < 1280) {
      this.visibleCards.set(4);
    } else {
      this.visibleCards.set(5);
    }
    this.clampIndex();
  };

  maxIndex = computed(() => Math.max(0, this.relatedProducts().length - this.visibleCards()));
  canPrev = computed(() => this.currentIndex() > 0);
  canNext = computed(() => this.currentIndex() < this.maxIndex());

  constructor() {
    if (typeof window !== 'undefined') {
      this.onResize();
      window.addEventListener('resize', this.onResize);
    }

    effect(() => {
      const current = this.product();
      const categoryId = current?.category?._id;
      this.currentIndex.set(0);

      if (!categoryId) {
        this.relatedProducts.set([]);
        return;
      }

      this.loadRelatedProducts(categoryId, current._id);
    });
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
    }
  }

  private loadRelatedProducts(categoryId: string, currentProductId: string): void {
    this.isLoading.set(true);

    this.shopService
      .getAllProducts({
        category: categoryId,
        limit: 15,
      })
      .subscribe({
        next: (res) => {
          const all: Product[] = Array.isArray(res?.data) ? res.data : [];
          const filtered = all
            .filter((item) => item._id !== currentProductId)
            .slice(0, 9);

          this.relatedProducts.set(filtered);
          this.isLoading.set(false);
          this.resetScroll();
        },
        error: () => {
          this.relatedProducts.set([]);
          this.isLoading.set(false);
        },
      });
  }

  prev(): void {
    if (!this.canPrev()) {
      return;
    }
    this.currentIndex.update((idx) => Math.max(0, idx - 1));
    this.scrollByStep(-1);
  }

  next(): void {
    if (!this.canNext()) {
      return;
    }
    this.currentIndex.update((idx) => Math.min(this.maxIndex(), idx + 1));
    this.scrollByStep(1);
  }

  private scrollByStep(direction: -1 | 1): void {
    const el = this.trackContainer()?.nativeElement;
    if (!el) {
      return;
    }
    const cardStep = el.clientWidth / this.visibleCards();
    el.scrollBy({
      left: direction * cardStep,
      behavior: 'smooth',
    });
  }

  private resetScroll(): void {
    const el = this.trackContainer()?.nativeElement;
    if (el) {
      el.scrollTo({ left: 0, behavior: 'auto' });
    }
  }

  private clampIndex(): void {
    const max = this.maxIndex();
    if (this.currentIndex() > max) {
      this.currentIndex.set(max);
    }
  }
}

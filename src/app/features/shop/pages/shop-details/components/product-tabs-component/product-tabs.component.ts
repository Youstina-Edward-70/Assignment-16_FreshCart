import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../../../../../core/services/toast.service';
import { Product, Review } from '../../../../../../core/models/product.interface';
import { ShopService } from '../../../../../../core/services/shop.service';
import { AuthService } from '../../../../../auth/services/auth.service';
import { RatingStarsComponent } from '../../../../../home/components/product-section/components/rating-stars/rating-stars.component';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';

type TabKey = 'details' | 'reviews' | 'shipping';

@Component({
  imports: [DecimalPipe, TitleCasePipe, ReactiveFormsModule, RatingStarsComponent],
  selector: 'app-product-tabs',
  styleUrl: './product-tabs.component.css',
  templateUrl: './product-tabs.component.html',
})
export class ProductTabsComponent {
  private readonly shopService = inject(ShopService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  product = input.required<Product>();

  activeTab = signal<TabKey>('details');
  reviews = signal<Review[]>([]);
  isLoadingReviews = signal<boolean>(false);

  isFormOpen = signal<boolean>(false);
  editingReviewId = signal<string | null>(null);
  isSubmittingReview = signal<boolean>(false);

  readonly keyFeatures: readonly string[] = [
    'Premium Quality Product',
    '100% Authentic Guarantee',
    'Fast & Secure Packaging',
    'Quality Tested',
  ];

  readonly shippingPoints: readonly string[] = [
    'Free shipping on orders over $50',
    'Standard delivery: 3-5 business days',
    'Express delivery available (1-2 business days)',
    'Track your order in real-time',
  ];

  readonly returnsPoints: readonly string[] = [
    '30-day hassle-free returns',
    'Full refund or exchange available',
    'Free return shipping on defective items',
    'Easy online return process',
  ];

  currentUserId = computed(() => this.authService.user()?.id ?? null);

  hasUserReview = computed(() => {
    const userId = this.currentUserId();
    if (!userId) {
      return false;
    }
    return this.reviews().some((rev) => rev.user?._id === userId);
  });

  reviewForm = this.fb.nonNullable.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    review: ['', [Validators.required, Validators.minLength(3)]],
  });

  constructor() {
    effect(() => {
      const currentProduct = this.product();
      if (currentProduct?._id) {
        this.activeTab.set('details');
        this.resetFormState();
        this.loadReviews(currentProduct._id);
      }
    });
  }

  setTab(tab: TabKey): void {
    this.activeTab.set(tab);
  }

  loadReviews(productId: string): void {
    this.isLoadingReviews.set(true);
    this.shopService.getReviews(productId).subscribe({
      next: (res) => {
        const list: Review[] = Array.isArray(res?.data) ? res.data : [];
        this.reviews.set(list);
        this.isLoadingReviews.set(false);
      },
      error: () => {
        this.reviews.set([]);
        this.isLoadingReviews.set(false);
      },
    });
  }

  openCreateReview(): void {
    if (!this.authService.isLogged()) {
      this.toast.info('Please sign in to write a review.');
      this.router.navigate(['/login'], {
        queryParams: { redirect: this.router.url },
      });
      return;
    }

    this.editingReviewId.set(null);
    this.reviewForm.reset({
      rating: 5,
      review: '',
    });
    this.isFormOpen.set(true);
  }

  startEditReview(item: Review): void {
    this.editingReviewId.set(item._id);
    this.reviewForm.setValue({
      rating: item.rating,
      review: item.review,
    });
    this.isFormOpen.set(true);
  }

  cancelReviewForm(): void {
    this.resetFormState();
  }

  private resetFormState(): void {
    this.isFormOpen.set(false);
    this.editingReviewId.set(null);
    this.reviewForm.reset({
      rating: 5,
      review: '',
    });
  }

  setRatingValue(star: number): void {
    this.reviewForm.controls.rating.setValue(star);
    this.reviewForm.controls.rating.markAsDirty();
  }

  isOwner(item: Review): boolean {
    const userId = this.currentUserId();
    return Boolean(userId && item.user?._id === userId);
  }

  submitReview(): void {
    if (this.reviewForm.invalid || this.isSubmittingReview()) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    const payload = {
      review: this.reviewForm.controls.review.value.trim(),
      rating: Number(this.reviewForm.controls.rating.value),
    };

    const reviewId = this.editingReviewId();
    const productId = this.product()._id;
    this.isSubmittingReview.set(true);

    const request$ = reviewId
      ? this.shopService.updateReview(reviewId, payload)
      : this.shopService.createReview(productId, payload);

    request$.subscribe({
      next: (res) => {
        this.isSubmittingReview.set(false);
        if (res?.status === 'success' || res?.data) {
          this.toast.success(
            reviewId ? 'Review updated successfully!' : 'Review added successfully!'
          );
          this.resetFormState();
          this.loadReviews(productId);
        }
      },
      error: () => {
        this.isSubmittingReview.set(false);
      },
    });
  }

  deleteReview(reviewId: string): void {
    const productId = this.product()._id;

    Swal.fire({
      title: 'Delete Review?',
      html: 'Are you sure you want to delete <strong>this review</strong>?',
      iconHtml: '<i class="fa-solid fa-trash-can text-red-500 text-2xl"></i>',
      showCancelButton: true,
      confirmButtonText: 'Delete',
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
    })
      .then((result) => result.isConfirmed)
      .then((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.shopService.deleteReview(reviewId).subscribe({
          next: (res) => {
            if (res?.status === 'success' || !res?.message) {
              this.toast.success('Review deleted successfully!');
              if (this.editingReviewId() === reviewId) {
                this.resetFormState();
              }
              this.loadReviews(productId);
            }
          },
        });
      });
  }
}

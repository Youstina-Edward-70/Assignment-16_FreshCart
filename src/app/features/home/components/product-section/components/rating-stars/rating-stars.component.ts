import { Component, computed, input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-rating-stars',
  styleUrl: './rating-stars.component.css',
  templateUrl: './rating-stars.component.html',
})
export class RatingStarsComponent {
  rating = input.required<number>();
  quantity = input<number>(0);

  starFills = computed(() => {
    const currentRating = Math.max(0, Math.min(5, this.rating() || 0));

    return [1, 2, 3, 4, 5].map((starIndex) => {
      const diff = currentRating - (starIndex - 1);
      if (diff >= 1) return 100;
      if (diff <= 0) return 0;
      return Math.round(diff * 100);
    });
  });
}

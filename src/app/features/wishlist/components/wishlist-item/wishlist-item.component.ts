import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../../../core/models/product.interface';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-wishlist-item',
  styleUrl: './wishlist-item.component.css',
  templateUrl: './wishlist-item.component.html',
})
export class WishlistItemComponent {
  readonly product = input.required<Product>();
  readonly isRemoving = input<boolean>(false);

  readonly addToCart = output<string>();
  readonly remove = output<string>();

  onAddToCart(): void {
    this.addToCart.emit(this.product()._id);
  }

  onRemove(): void {
    this.remove.emit(this.product()._id);
  }
}

import { Component, inject, OnInit, signal } from '@angular/core';
import { SectionTitleComponent } from '../../../../shared/ui/section-title/section-title.component';
import { ShopService } from '../../../../core/services/shop.service';
import { Product } from '../../../../core/models/product.interface';
import { ProductCardComponent } from '../../../../shared/ui/productCard/productCard.component';

@Component({
  imports: [SectionTitleComponent, ProductCardComponent],
  selector: 'app-product-section',
  styleUrl: './product-section.component.css',
  templateUrl: './product-section.component.html',
})
export class ProductSectionComponent implements OnInit {
  private readonly shopService = inject(ShopService);

  allProducts = signal<Product[]>([]);

  ngOnInit(): void {
    this.getAllProducts();
  }

  getAllProducts(): void {
    this.shopService.getAllProducts().subscribe({
      next: (res) => {
        this.allProducts.set(res.data);
      }
    })
  }
}

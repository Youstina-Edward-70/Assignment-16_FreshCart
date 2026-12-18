import { Component, inject, signal } from '@angular/core';
import { BrandsService } from '../../../../core/services/brands.service';
import { Brand } from '../../../../core/models/product.interface';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-brands',
  styleUrl: './brands.component.css',
  templateUrl: './brands.component.html',
})
export class BrandsComponent {
  private readonly shopService = inject(BrandsService);

  brands = signal<Brand[]>([]);
  isLoading = signal<boolean>(true);

  ngOnInit(): void {
    this.shopService.getAllBrands().subscribe({
      next: (res) => {
        this.brands.set(res?.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.brands.set([]);
        this.isLoading.set(false);
      },
    });
  }
}

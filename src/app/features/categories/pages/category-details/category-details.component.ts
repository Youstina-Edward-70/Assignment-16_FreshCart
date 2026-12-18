import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CategoriesService } from '../../../../core/services/categories.service';
import { Category } from '../../../../core/models/category.interface';

@Component({
  selector: 'app-category-details',
  imports: [RouterLink, DatePipe],
  templateUrl: './category-details.component.html',
  styleUrl: './category-details.component.css',
})
export class CategoryDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly categoriesService = inject(CategoriesService);

  category = signal<Category | null>(null);
  notFound = signal<boolean>(false);

  ngOnInit(): void {
    this.getId();
  }

  getId() {
    this.route.paramMap.subscribe((p) => {
      this.getCategoryDetails(p.get('id')!);
    });
  }

  getCategoryDetails(categoryId: string): void {
    this.category.set(null);
    this.notFound.set(false);

    this.categoriesService.getSpecificCategory(categoryId).subscribe({
      next: (res) => {
        this.category.set(res.data);
      },
      error: () => {
        this.notFound.set(true);
      },
    });
  }
}

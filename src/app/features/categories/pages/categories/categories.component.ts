import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoriesService } from '../../../../core/services/categories.service';
import { Category } from '../../../../core/models/category.interface';
import { CategoryCardComponent } from '../../../../shared/ui/category-card/category-card.component';

@Component({
  selector: 'app-categories',
  imports: [RouterLink, CategoryCardComponent],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.css',
})
export class CategoriesComponent implements OnInit {
  private readonly categoriesService = inject(CategoriesService);

  allCategories = signal<Category[]>([]);

  ngOnInit(): void {
    this.getAllcategories();
  }

  getAllcategories(): void {
    this.categoriesService.getAllCategories().subscribe(
      (res) => {
        this.allCategories.set(res.data);
      }
    );
  }
}

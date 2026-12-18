import { Component, inject, signal } from '@angular/core';
import { SectionTitleComponent } from '../../../../shared/ui/section-title/section-title.component';
import { CategoriesService } from '../../../../core/services/categories.service';
import { Category } from '../../../../core/models/category.interface';
import { RouterLink } from '@angular/router';

@Component({
  imports: [SectionTitleComponent, RouterLink],
  selector: 'app-category-section',
  styleUrl: './category-section.component.css',
  templateUrl: './category-section.component.html',
})
export class CategorySectionComponent {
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
    )
  }
}

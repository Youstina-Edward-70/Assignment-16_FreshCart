import { Pipe, PipeTransform } from '@angular/core';
import { Product } from '../../../core/models/product.interface';

@Pipe({
  name: 'productSearch',
})
export class ProductSearchPipe implements PipeTransform {
  transform(products: Product[] | null | undefined, query: string | null | undefined): Product[] {
    const list = products ?? [];
    const q = (query ?? '').trim().toLowerCase();

    if (!q) {
      return list;
    }

    return list.filter((product) => {
      const title = product.title?.toLowerCase() ?? '';
      const category = product.category?.name?.toLowerCase() ?? '';
      const brand = product.brand?.name?.toLowerCase() ?? '';
      const description = product.description?.toLowerCase() ?? '';

      return (
        title.includes(q) ||
        category.includes(q) ||
        brand.includes(q) ||
        description.includes(q)
      );
    });
  }
}

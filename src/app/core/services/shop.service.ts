import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Product } from '../models/product.interface';

export interface ProductQueryParams {
  limit?: number;
  page?: number;
  sort?: string;
  keyword?: string;
  'price[gte]'?: number;
  'price[lte]'?: number;
  category?: string | string[];
  'category[in]'?: string | string[];
  'subcategory[in]'?: string | string[];
  brand?: string | string[];
}

@Service()
export class ShopService {
  private readonly httpClient = inject(HttpClient);

  private buildProductParams(queryParams?: ProductQueryParams): HttpParams {
    let params = new HttpParams();

    if (!queryParams) {
      return params;
    }

    Object.entries(queryParams).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        return;
      }

      if (Array.isArray(value)) {
        value.forEach((item) => {
          if (item !== undefined && item !== null && item !== '') {
            params = params.append(key, String(item));
          }
        });
      } else {
        params = params.set(key, String(value));
      }
    });

    return params;
  }

  getAllProducts(queryParams?: ProductQueryParams): Observable<any> {
    const params = this.buildProductParams(queryParams);
    return this.httpClient.get(environment.baseurl + `products`, { params });
  }

  getAllMatchingProducts(queryParams?: ProductQueryParams): Observable<Product[]> {
    const firstPageParams: ProductQueryParams = {
      ...queryParams,
      limit: 100,
      page: 1,
    };

    return this.getAllProducts(firstPageParams).pipe(
      switchMap((firstRes: any) => {
        const firstItems: Product[] = Array.isArray(firstRes?.data) ? firstRes.data : [];
        const totalPages = Number(firstRes?.metadata?.numberOfPages ?? 1);

        if (totalPages <= 1) {
          return of(firstItems);
        }

        const remainingRequests = Array.from({ length: totalPages - 1 }, (_, index) =>
          this.getAllProducts({
            ...firstPageParams,
            page: index + 2,
          }),
        );

        return forkJoin(remainingRequests).pipe(
          map((responses: any[]) => [
            ...firstItems,
            ...responses.flatMap((res) => (Array.isArray(res?.data) ? res.data : [])),
          ]),
        );
      }),
    );
  }

  getSpecificProduct(productId: string): Observable<any> {
    return this.httpClient.get(environment.baseurl + `products/${productId}`);
  }

  createReview(productId: string, data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `products/${productId}/reviews`, data);
  }

  getReviews(productId: string): Observable<any> {
    return this.httpClient.get(environment.baseurl + `products/${productId}/reviews`);
  }

  updateReview(reviewId: string, data: object): Observable<any> {
    return this.httpClient.put(environment.baseurl + `reviews/${reviewId}`, data);
  }

  deleteReview(reviewId: string): Observable<any> {
    return this.httpClient.delete(environment.baseurl + `reviews/${reviewId}`);
  }
}

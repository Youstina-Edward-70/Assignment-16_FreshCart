import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Service()
export class BrandsService {
  private readonly httpClient = inject(HttpClient);

  getAllBrands(): Observable<any> {
    return this.httpClient.get(environment.baseurl + `brands`);
  }

  getSpecificBrand(brandId: string): Observable<any> {
    return this.httpClient.get(environment.baseurl + `brands/${brandId}`);
  }
}

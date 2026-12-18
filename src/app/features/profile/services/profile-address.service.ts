import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Service()
export class ProfileAddressService {
  private readonly httpClient = inject(HttpClient);

  addAddress(data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `addresses`, data);
  }

  updateSpecificAddress(addressId: string, data: object): Observable<any> {
    return this.httpClient.put(environment.baseurl + `addresses/${addressId}`, data);
  }

  removeSpecificAddress(addressId: string): Observable<any> {
    return this.httpClient.delete(environment.baseurl + `addresses/${addressId}`);
  }

  getSpecificAddress(addressId: string): Observable<any> {
    return this.httpClient.get(environment.baseurl + `addresses/${addressId}`);
  }

  getLoggedUserAddresses(): Observable<any> {
    return this.httpClient.get(environment.baseurl + `addresses`);
  }
}

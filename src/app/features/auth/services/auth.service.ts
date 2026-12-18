import { HttpClient } from '@angular/common/http';
import { inject, PLATFORM_ID, Service, signal } from '@angular/core';
import { jwtDecode } from 'jwt-decode';
import { map, Observable, of, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

@Service()
export class AuthService {
  private readonly httpClient = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  isLogged = signal<boolean>(false);
  user = signal<AuthUser | null>(null);

  constructor() {
    this.hydrateFromStorage();
  }

  private decodeTokenId(token: string): string | undefined {
    try {
      const decoded = jwtDecode<{ id?: string }>(token);
      return decoded?.id;
    } catch {
      return undefined;
    }
  }

  private mapUser(raw: any, fallbadkId?: string): AuthUser {
    const data = raw?.data ?? raw ?? {};
    return {
      id: data?.id ?? fallbadkId,
      name: data?.name || 'User',
      email: data?.email,
      phone: data?.phone,
      role: data?.role,
    };
  }

  hydrateFromStorage(): void {
    if (!this.isBrowser) {
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      this.isLogged.set(false);
      this.user.set(null);
      return;
    }

    this.isLogged.set(true);

    let parsedUser: AuthUser | null = null;
    const rawUser = localStorage.getItem('user');
    if (rawUser) {
      try {
        parsedUser = JSON.parse(rawUser) as AuthUser;
      } catch {
        parsedUser = null;
      }
    }

    const tokenId = this.decodeTokenId(token);
    const hydrated = this.mapUser(parsedUser, tokenId);
    this.user.set(hydrated);
    localStorage.setItem('user', JSON.stringify(hydrated));
  }

  setSession(token: string, user?: Partial<AuthUser> | null): void {
    const normalizedUser = this.mapUser(user, user?.id ?? this.decodeTokenId(token));

    if (this.isBrowser) {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(normalizedUser));
    }

    this.isLogged.set(true);
    this.user.set(normalizedUser);
  }

  getUserById(id: string): Observable<any> {
    return this.httpClient.get(environment.baseurl + `users/${id}`);
  }

  loadUserProfile(token: string, fallbackUser?: Partial<AuthUser> | null): Observable<AuthUser> {
    const id = fallbackUser?.id ?? this.decodeTokenId(token);

    if (!id) {
      const basicUser = this.mapUser(fallbackUser);
      this.setSession(token, basicUser);
      return of(basicUser);
    }

    if (this.isBrowser) {
      localStorage.setItem('token', token);
    }
    this.isLogged.set(true);

    return this.getUserById(id).pipe(
      map((res) => this.mapUser(res, id)),
      tap((profile) => this.setSession(token, profile)),
    );
  }

  signUp(data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `auth/signup`, data);
  }

  signIn(data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `auth/signin`, data);
  }

  signOut(): void {
    if (this.isBrowser) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    this.isLogged.set(false);
    this.user.set(null);
    this.router.navigate(['/login']);
  }

  forgotPasswords(data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `auth/forgotPasswords`, data);
  }

  verifyResetCode(data: object): Observable<any> {
    return this.httpClient.post(environment.baseurl + `auth/verifyResetCode`, data);
  }

  resetPassword(data: object): Observable<any> {
    return this.httpClient.put(environment.baseurl + `auth/resetPassword`, data);
  }

  updateLoggedUserPassword(data: object): Observable<any> {
    return this.httpClient.put(environment.baseurl + `users/changeMyPassword`, data);
  }

  updateLoggedUserData(data: object): Observable<any> {
    return this.httpClient.put(environment.baseurl + `users/updateMe`, data);
  }
}

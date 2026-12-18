import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const loggedGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const platform_id = inject(PLATFORM_ID);

  if (isPlatformBrowser(platform_id)) {
    if (localStorage.getItem('token')) {
      return true;
    } else {
      return router.parseUrl('login');
    }
  } else {
    return true;
  }
};

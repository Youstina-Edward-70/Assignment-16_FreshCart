import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toastr = inject(ToastrService);
  return next(req).pipe(catchError((err: HttpErrorResponse) => {
    return throwError(() => {
      const msg = err?.error?.message || 'Something went wrong';
      const detail = err?.error?.errors?.msg;
      const fullMessage = detail ? `${msg}: ${detail}` : msg;

      toastr.error(fullMessage, 'Fresh-cart');
    });
  }));
};

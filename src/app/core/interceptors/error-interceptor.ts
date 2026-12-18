import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ToastService } from '../services/toast.service';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  return next(req).pipe(catchError((err: HttpErrorResponse) => {
    return throwError(() => {
      const msg = err?.error?.message || 'Something went wrong';
      const detail = err?.error?.errors?.msg;
      const fullMessage = detail ? `${msg}: ${detail}` : msg;

      toast.error(fullMessage);
    });
  }));
};

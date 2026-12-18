import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID, Service } from '@angular/core';
import Toastify from 'toastify-js';

type ToastType = 'success' | 'error' | 'info' | 'warning';

@Service()
export class ToastService {
  private readonly platformId = inject(PLATFORM_ID);

  show(message: string, type: ToastType = 'info'): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const colors: Record<ToastType, string> = {
      success: '#16a34a',
      error: '#dc2626',
      warning: '#d97706',
      info: '#2563eb',
    };

    Toastify({
      text: message,
      duration: 3000,
      gravity: 'top',
      position: 'right',
      close: true,
      stopOnFocus: true,
      style: {
        background: colors[type],
        borderRadius: '10px',
      },
    }).showToast();
  }

  success(message: string): void {
    this.show(message, 'success');
  }

  error(message: string): void {
    this.show(message, 'error');
  }

  info(message: string): void {
    this.show(message, 'info');
  }

  warning(message: string): void {
    this.show(message, 'warning');
  }
}

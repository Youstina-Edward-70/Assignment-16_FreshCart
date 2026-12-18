declare module 'toastify-js' {
  export interface ToastifyOptions {
    text?: string;
    duration?: number;
    destination?: string;
    newWindow?: boolean;
    close?: boolean;
    gravity?: 'top' | 'bottom';
    position?: 'left' | 'center' | 'right';
    stopOnFocus?: boolean;
    className?: string;
    style?: Record<string, string>;
    onClick?: () => void;
    callback?: () => void;
  }

  export interface ToastifyInstance {
    showToast(): void;
    hideToast(): void;
  }

  export default function Toastify(options?: ToastifyOptions): ToastifyInstance;
}

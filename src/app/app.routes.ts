import { Routes } from '@angular/router';
import { guestGuard } from './core/guards/guest-guard';
import { loggedGuard } from './core/guards/logged-guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/pages/home/home.component').then((m) => m.HomeComponent),
    title: 'Home',
  },
  {
    path: 'shop',
    loadComponent: () =>
      import('./features/shop/pages/shop/shop.component').then((m) => m.ShopComponent),
    title: 'Shop',
  },
  {
    path: 'shop/:slug/:id',
    loadComponent: () =>
      import('./features/shop/pages/shop-details/shop-details.component').then(
        (m) => m.ShopDetailsComponent,
      ),
    title: 'Shop Details',
  },
  {
    path: 'brands',
    loadComponent: () =>
      import('./features/brands/pages/brands/brands.component').then((m) => m.BrandsComponent),
    title: 'Brands',
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./features/categories/pages/categories/categories.component').then(
        (m) => m.CategoriesComponent,
      ),
    title: 'Categories',
  },
  {
    path: 'categories/:slug/:id',
    loadComponent: () =>
      import('./features/categories/pages/category-details/category-details.component').then(
        (m) => m.CategoryDetailsComponent,
      ),
    title: 'Category Details',
  },
  {
    path: 'search',
    loadComponent: () =>
      import('./features/search/pages/search/search.component').then(
        (m) => m.SearchComponent,
      ),
    title: 'Search',
  },
  {
    path: 'cart',
    loadComponent: () =>
      import('./features/cart/pages/cart/cart.component').then((m) => m.CartComponent),
    title: 'Cart',
  },
  {
    path: 'wishlist',
    loadComponent: () =>
      import('./features/wishlist/pages/wishlist/wishlist.component').then(
        (m) => m.WishlistComponent,
      ),
    title: 'Wishlist',
  },
  {
    path: 'checkout/:id',
    canActivate: [loggedGuard],
    loadComponent: () =>
      import('./features/payment/pages/checkout/checkout.component').then(
        (m) => m.CheckoutComponent,
      ),
    title: 'Checkout',
  },
  {
    path: 'allorders',
    canActivate: [loggedGuard],
    loadComponent: () =>
      import('./features/payment/pages/orders/orders.component').then(
        (m) => m.OrdersComponent,
      ),
    title: 'Orders',
  },
  {
    path: 'profile',
    canActivate: [loggedGuard],
    loadComponent: () =>
      import('./features/profile/pages/profile/profile.component').then(
        (m) => m.ProfileComponent,
      ),
    title: 'Profile',
    children: [
      {
        path: '',
        redirectTo: 'addresses',
        pathMatch: 'full',
      },
      {
        path: 'addresses',
        loadComponent: () =>
          import('./features/profile/pages/components/addresses/addresses.component').then(
            (m) => m.AddressesComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/profile/pages/components/settings/settings.component').then(
            (m) => m.SettingsComponent,
          ),
      },
    ]
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/login/login.component').then((m) => m.LoginComponent),
    title: 'Login',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/register/register.component').then((m) => m.RegisterComponent),
    title: 'Register',
  },
  {
    path: 'forget',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/forget-password/forget-password.component').then(
        (m) => m.ForgetPasswordComponent,
      ),
    title: 'Forget Password',
  },
  { path: '**', redirectTo: '' },
];

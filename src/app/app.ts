import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NgxSpinnerComponent } from 'ngx-spinner';
import { FooterComponent } from './layouts/footer/footer.component';
import { NavbarComponent } from './layouts/navbar/navbar.component';
import { register } from 'swiper/element/bundle';
import { AuthService } from './features/auth/services/auth.service';
import { isPlatformBrowser } from '@angular/common';

@Component({
  imports: [RouterOutlet, NgxSpinnerComponent, FooterComponent, NavbarComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly platform_id = inject(PLATFORM_ID);
  private readonly authService = inject(AuthService);

  protected readonly title = signal('fresh-cart');
  ngOnInit(): void {
    if (isPlatformBrowser(this.platform_id)) {
      if (localStorage.getItem('token')) {
        this.authService.isLogged.set(true);
      }
    }
    register();
  }
}

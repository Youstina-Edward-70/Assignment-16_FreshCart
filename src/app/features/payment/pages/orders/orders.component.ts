import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CartService } from '../../../cart/services/cart.service';
import { Order, OrderCartItem } from '../../models/order.interface';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

export type OrderStatus = 'Delivered' | 'On the way' | 'Processing';

@Component({
  imports: [RouterLink, DatePipe],
  selector: 'app-orders',
  styleUrl: './orders.component.css',
  templateUrl: './orders.component.html',
})
export class OrdersComponent implements OnInit {
  private readonly cartService = inject(CartService);

  orders = signal<Order[]>([]);
  expandedOrderIds = signal<Set<string>>(new Set());
  ordersCount = computed(() => this.orders().length);

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.cartService.getUserOrders().subscribe({
      next: (res) => {
        const list: Order[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];

        // sort from newest to oldest
        const sorted = [...list].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

        this.orders.set(sorted);
        console.log(this.orders());

      },
      error: () => {
        this.orders.set([]);
      },
    });
  }

  isExpanded(orderId: string): boolean {
    return this.expandedOrderIds().has(orderId);
  }

  toggleOrderDetails(orderId: string): void {
    const nextSet = new Set(this.expandedOrderIds());
    if (nextSet.has(orderId)) {
      nextSet.delete(orderId);
    } else {
      nextSet.add(orderId);
    }
    this.expandedOrderIds.set(nextSet);
  }

  getOrderStatus(order: Order): OrderStatus {
    if (order.isDelivered) {
      return 'Delivered';
    }
    if (order.isPaid && !order.isDelivered) {
      return 'On the way';
    }
    return 'Processing';
  }

  getTotalItemsCount(order: Order): number {
    return (order.cartItems ?? []).reduce((sum, item) => sum + (item.count || 0), 0);
  }

  getExtraProductsCount(order: Order): number {
    const len = order.cartItems?.length ?? 0;
    return len > 1 ? len - 1 : 0;
  }

  getLeadProduct(order: Order): OrderCartItem | undefined {
    return order.cartItems?.[0];
  }

  getSubtotal(order: Order): number {
    return Math.max(0, (order.totalOrderPrice || 0) - (order.shippingPrice || 0));
  }
}

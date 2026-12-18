export interface Order {
  _id: string;
  id: number;
  shippingAddress: OrderShippingAddress;
  taxPrice: number;
  shippingPrice: number;
  totalOrderPrice: number;
  paymentMethodType: 'cash' | 'card';
  isPaid: boolean;
  isDelivered: boolean;
  user: OrderUser;
  cartItems: OrderCartItem[];
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface OrderShippingAddress {
  details: string;
  phone: string;
  city: string;
}

export interface OrderUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
}

export interface OrderProductCategory {
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

export interface OrderProductBrand {
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

export interface OrderProduct {
  _id: string;
  id: string;
  title: string;
  imageCover: string;
  ratingsAverage?: number;
  ratingsQuantity?: number;
  category?: OrderProductCategory;
  brand?: OrderProductBrand;
}

export interface OrderCartItem {
  _id: string;
  count: number;
  price: number;
  product: OrderProduct;
}

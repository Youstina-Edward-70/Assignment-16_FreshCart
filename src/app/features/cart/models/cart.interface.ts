import { Product } from "../../../core/models/product.interface";

export interface Cart {
  _id: string;
  cartOwner: string;
  products: ProductElement[];
  totalCartPrice: number;
}

export interface ProductElement {
  count: number;
  _id: string;
  product: Product;
  price: number;
}

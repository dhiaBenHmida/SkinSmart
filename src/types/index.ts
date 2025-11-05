export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  imageData?: string;
  imageMimeType?: string;
  category?: string;
  inStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Diagnosis {
  id: string;
  name: string;
  description: string;
}

export interface Order {
  id: string;
  userId: string;
  products: Array<{
    productId: string;
    productName?: string;
    quantity: number;
    price: number;
    productPrice?: number;
  }>;
  status: 'pending' | 'approved' | 'shipped' | 'completed' | 'cancelled';
  totalAmount: number;
  diagnosisId?: string;
  customerInfo: {
    name: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProductAssignment {
  optionId: string;
  questionId: string;
  optionText: string;
  productIds: string[];
  diagnosisId: string;
} 
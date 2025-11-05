import React, { createContext, useContext, useState, useCallback } from 'react';
import { Product } from '../types';

interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);

  const addToCart = useCallback((product: Product, quantity: number = 1) => {
    // Check if the product is a prescription
    const isPrescription = product.id === 'prescription';

    setItems(currentItems => {
      const existingItem = currentItems.find(item => item.product.id === product.id);
      
      // If it's a prescription and already in cart, don't add more
      if (isPrescription && existingItem) {
        // Return the current items unchanged
        return currentItems;
      }
      
      // For prescription products, always set quantity to 1
      const finalQuantity = isPrescription ? 1 : quantity;
      
      if (existingItem) {
        return currentItems.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: isPrescription ? 1 : item.quantity + finalQuantity }
            : item
        );
      }
      
      return [...currentItems, { product, quantity: finalQuantity }];
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setItems(currentItems => currentItems.filter(item => item.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems(currentItems =>
      currentItems.map(item => {
        // If it's a prescription, don't allow quantity changes
        if (item.product.id === 'prescription' && item.product.id === productId) {
          return { ...item, quantity: 1 };
        }
        
        return item.product.id === productId
          ? { ...item, quantity: Math.max(0, quantity) }
          : item;
      }).filter(item => item.quantity > 0)
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const total = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        total
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}; 
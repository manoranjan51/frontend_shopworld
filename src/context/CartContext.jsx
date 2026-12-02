import React, {createContext, useCallback, useEffect, useMemo, useState} from "react";

export const CartContext = createContext();

const readStoredCart = () => {
  const savedCart = localStorage.getItem("shopworldCart");
  if (!savedCart) return [];
  try {
    const parsedCart = JSON.parse(savedCart);
    return Array.isArray(parsedCart) ? parsedCart : [];
  } catch (error) {
    localStorage.removeItem("shopworldCart");
    return [];
  }
};

export const CartProvider = ({children}) => {
  const [items, setItems] = useState(readStoredCart);

  useEffect(() => {
    localStorage.setItem("shopworldCart", JSON.stringify(items));
  }, [items]);

  const addToCart = useCallback((product, quantity = 1, size = "") => {
    if (!product._id) return false;
    const stock = Number(product.stock);
    if (!Number.isFinite(stock) || stock < 1) return false;
    const requiresSize = product.sizeOptions?.length;
    if (requiresSize && !product.sizeOptions.includes(size)) return false;
    setItems((currentItems) => {
      const current = currentItems.find((item) => item.product._id === product._id && (item.size || "") === size);
      const nextQuantity = Math.max(1, (current?.quantity || 0) + quantity);
      if (current) {
        return currentItems.map((item) => item.product._id === product._id
          && (item.size || "") === size
          ? {product, quantity: nextQuantity, size}
          : item);
      }
      return [...currentItems, {product, quantity: nextQuantity, size}];
    });
    return true;
  }, []);

  const updateQuantity = useCallback((productId, quantity, size = "") => {
    setItems((currentItems) => currentItems.map((item) => {
      if (item.product._id !== productId || (item.size || "") !== size) return item;
      return {...item, quantity: Math.max(1, Number.isFinite(Number(quantity)) ? Number(quantity) : 1)};
    }));
  }, []);

  const removeFromCart = useCallback((productId, size = "") => {
    setItems((currentItems) => currentItems.filter((item) => (
      item.product._id !== productId || (item.size || "") !== size
    )));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

  return (
    <CartContext.Provider value={useMemo(() => ({
      items, itemCount, total, addToCart, updateQuantity, removeFromCart, clearCart,
    }), [items, itemCount, total, addToCart, updateQuantity, removeFromCart, clearCart])}>
      {children}
    </CartContext.Provider>
  );
};

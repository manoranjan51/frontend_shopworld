import React, {useContext} from "react";
import {Link} from "react-router-dom";
import {CartContext} from "../context/CartContext";

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const Cart = () => {
  const {items, total, updateQuantity, removeFromCart} = useContext(CartContext);
  const quantitiesByProduct = items.reduce((quantities, item) => {
    const productId = String(item.product._id);
    quantities.set(productId, (quantities.get(productId) || 0) + item.quantity);
    return quantities;
  }, new Map());
  const hasUnavailableItems = items.some(({product}) => (
    !Number.isFinite(Number(product.stock))
    || Number(product.stock) < quantitiesByProduct.get(String(product._id))
  ));
  const promotionDiscount = total >= 3000 ? 300 : 0;
  const amountToPromotion = Math.max(0, 3000 - total);
  const orderTotal = total - promotionDiscount;

  if (!items.length) {
    return (
      <main className="section-wrap cart-empty">
        <div className="eyebrow">YOUR LITTLE CORNER</div>
        <h1>Your bag is taking a breather.</h1>
        <p>Find something you love and it’ll be right here.</p>
        <Link to="/shop" className="hero-cta">Explore the collection <span aria-hidden="true">↗</span></Link>
      </main>
    );
  }

  return (
    <main className="section-wrap cart-page">
      <div className="eyebrow">THE GOOD THINGS YOU FOUND</div>
      <h1>Your bag<span className="cart-count">({items.reduce((sum, item) => sum + item.quantity, 0)})</span></h1>
      <div className="cart-layout">
        <div className="cart-items">
          {items.map(({product, quantity, size}) => (
            <article className="cart-item" key={`${product._id}-${size || ""}`}>
              <Link to={`/products/${product._id}`} className="cart-image">
                {product.imageUrl
                  ? <img src={product.imageUrl} alt={product.name} />
                  : <div className="product-image-placeholder"><span>ShopWorld</span></div>}
              </Link>
              <div className="cart-item-copy">
                <div className="product-category">{product.categeory || "SHOPWORLD FIND"}</div>
                <h2><Link to={`/products/${product._id}`}>{product.name}</Link></h2>
                <p>{formatPrice(product.price)}</p>
                {size && <p className="cart-item-size">Size: {size}</p>}
                {Number(product.stock) < quantitiesByProduct.get(String(product._id)) && (
                  <p className="form-error" role="alert">
                    {Number(product.stock) <= 0
                      ? "This product is out of stock and cannot be purchased."
                      : `Only ${Number(product.stock)} available. Reduce the quantity or remove this product to continue.`}
                  </p>
                )}
                <div className="quantity-control" aria-label={`Quantity of ${product.name}`}>
                  <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => updateQuantity(product._id, quantity - 1, size)}>−</button>
                  <span>{quantity}</span>
                  <button type="button" aria-label="Increase quantity" disabled={quantity >= 99} onClick={() => updateQuantity(product._id, quantity + 1, size)}>+</button>
                </div>
              </div>
              <button
                type="button"
                className="remove-item"
                onClick={() => removeFromCart(product._id, size)}
                aria-label={`Remove ${product.name}${size ? ` in size ${size}` : ""} from cart`}
              >
                Remove
              </button>
            </article>
          ))}
        </div>
        <aside className="cart-summary">
          <h2>Order summary</h2>
          <div className="summary-row"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
          <div className="summary-row"><span>Shipping</span><span>Calculated at checkout</span></div>
          {promotionDiscount > 0 ? (
            <div className="summary-row coupon-savings"><span>Shop ₹3,000+ offer</span><strong>−{formatPrice(promotionDiscount)}</strong></div>
          ) : (
            <p className="cart-promotion-hint">Add {formatPrice(amountToPromotion)} more to get flat ₹300 off.</p>
          )}
          <div className="summary-total"><span>Total</span><strong>{formatPrice(orderTotal)}</strong></div>
          <p>Payment is securely processed in Indian rupees.</p>
          {hasUnavailableItems ? (
            <span className="form-submit checkout-link" aria-disabled="true">Unavailable items in bag <span aria-hidden="true">↗</span></span>
          ) : (
            <Link to="/checkout" className="form-submit checkout-link">Continue to checkout <span aria-hidden="true">↗</span></Link>
          )}
          <Link to="/shop" className="continue-shopping">← Keep looking</Link>
        </aside>
      </div>
    </main>
  );
};

export default Cart;

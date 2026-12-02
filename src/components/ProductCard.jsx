import React from "react";
import { Link } from "react-router-dom";
import '../styles/product.css'

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const ProductCard = ({product}) => {
  return (
    <article className="product-card">
      <Link to={`/products/${product._id}`} className="product-image-link" aria-label={`View ${product.name}`}>
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} className="product-image" loading="lazy" />
        ) : (
          <div className="product-image-placeholder" aria-label="No product image available">
            <span>ShopWorld</span>
          </div>
        )}
        {Number(product.stock) <= 0 && <span className="stock-badge">Sold out</span>}
        {product.couponCode && Number(product.discountPercent) > 0 && (
          <span className="product-promo-badge">Save {product.discountPercent}%</span>
        )}
      </Link>
      <div className="product-info">
        <div className="product-category">{product.categeory || "Everyday essentials"}</div>
        {Number(product.numReviews) > 0 && (
          <div className="product-rating">
            <span aria-hidden="true">★</span>
            <strong>{Number(product.rating).toFixed(1)}</strong>
            <span>({product.numReviews})</span>
          </div>
        )}
        <h3 className="product-name">
          <Link to={`/products/${product._id}`}>{product.name}</Link>
        </h3>
        <div className="product-card-bottom">
          <p className="product-price">{formatPrice(product.price)}</p>
          <Link to={`/products/${product._id}`} className="product-view-button" aria-label={`View product: ${product.name}`}>
            View product <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </article>
  );
};

export default ProductCard;

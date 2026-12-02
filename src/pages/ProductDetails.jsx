import React, {useContext, useEffect, useState} from "react";
import {Link, useNavigate, useParams} from "react-router-dom";
import {apiRequest, getProduct} from "../api";
import {AuthContext} from "../context/AuthContext";
import {CartContext} from "../context/CartContext";

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const getWishlistKey = (user) => `shopworldWishlist:${user?._id || user?.email || "guest"}`;

const readWishlist = (user) => {
  try {
    const saved = JSON.parse(localStorage.getItem(getWishlistKey(user)) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const ProductDetails = () => {
  const {id} = useParams();
  const {user} = useContext(AuthContext);
  const {addToCart} = useContext(CartContext);
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState("");
  const [added, setAdded] = useState(false);
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [canReview, setCanReview] = useState(false);
  const [checkingReviewEligibility, setCheckingReviewEligibility] = useState(false);
  const [reviewEligibilityError, setReviewEligibilityError] = useState("");
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setAdded(false);
    setQuantity(1);
    setSize("");
    setSelectedImageIndex(0);

    getProduct(id, controller.signal)
      .then((nextProduct) => {
        setProduct(nextProduct);
        setWishlisted(readWishlist(user).some((item) => item._id === nextProduct._id));
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message || "We couldn't load this product.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [id, user]);

  useEffect(() => {
    setCanReview(false);
    setReviewEligibilityError("");
    if (!user?.token) {
      setCheckingReviewEligibility(false);
      return undefined;
    }

    const controller = new AbortController();
    setCheckingReviewEligibility(true);
    apiRequest(`/product/${id}/review-eligibility`, {token:user.token, signal:controller.signal})
      .then((result) => setCanReview(Boolean(result.eligible)))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setReviewEligibilityError(requestError.message || "We couldn't check whether you can review this product.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingReviewEligibility(false);
      });

    return () => controller.abort();
  }, [id, user?.token]);

  if (loading) {
    return <main className="section-wrap detail-loading"><div className="product-skeleton" /></main>;
  }

  if (error || !product) {
    return (
      <main className="section-wrap detail-message" role="alert">
        <div className="eyebrow">A LITTLE DETOUR</div>
        <h1>{error || "That product isn’t here."}</h1>
        <p>It may have moved, or the collection may be unavailable right now.</p>
        <Link to="/shop" className="hero-cta">Back to the collection <span aria-hidden="true">↗</span></Link>
      </main>
    );
  }

  const inStock = Number(product.stock) > 0;
  const requiresSize = product.sizeOptions?.length > 0;
  const addProductToCart = () => {
    if (!inStock) return;
    if (addToCart(product, quantity, requiresSize ? size : "")) setAdded(true);
  };

  const buyNow = () => {
    if (!inStock) return;
    navigate("/checkout", {state:{directPurchase:{product, quantity, size:requiresSize ? size : ""}}});
  };

  const toggleWishlist = () => {
    const wishlist = readWishlist(user);
    const existing = wishlist.some((item) => item._id === product._id);
    const nextWishlist = existing
      ? wishlist.filter((item) => item._id !== product._id)
      : [...wishlist, product];
    localStorage.setItem(getWishlistKey(user), JSON.stringify(nextWishlist));
    setWishlisted(!existing);
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setReviewError("");
    setReviewNotice("");
    setSubmittingReview(true);
    try {
      const updatedProduct = await apiRequest(`/product/${id}/reviews`, {
        method:"POST",
        token:user.token,
        body:{rating:Number(reviewRating), comment:reviewComment},
      });
      setProduct(updatedProduct);
      setReviewComment("");
      setReviewNotice("Thanks for sharing your review.");
    } catch (requestError) {
      setReviewError(requestError.message || "We couldn't save your review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="section-wrap product-detail">
      <Link to="/shop" className="detail-back"><span aria-hidden="true">←</span> Back to the collection</Link>
      <div className="detail-layout">
        {(() => {
          const galleryImages = [product.imageUrl, ...(product.additionalImages || [])]
            .filter((image, index, images) => image && images.indexOf(image) === index);
          const selectedImage = galleryImages[selectedImageIndex] || product.imageUrl;
          return (
            <div className="detail-gallery">
              <div className="detail-image-wrap">
                {selectedImage ? (
                  <img src={selectedImage} alt={`${product.name} view ${selectedImageIndex + 1}`} className="detail-image" />
                ) : (
                  <div className="product-image-placeholder detail-placeholder"><span>ShopWorld</span></div>
                )}
              </div>
              {galleryImages.length > 1 && (
                <div className="detail-thumbnails" aria-label="Product image gallery">
                  {galleryImages.map((image, index) => (
                    <button
                      type="button"
                      className={`detail-thumbnail${selectedImageIndex === index ? " active" : ""}`}
                      key={image}
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`View ${product.name} angle ${index + 1}`}
                      aria-pressed={selectedImageIndex === index}
                    >
                      <img src={image} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
        <div className="detail-copy">
          <div className="eyebrow">{product.categeory || "A SHOPWORLD FIND"}</div>
          <h1>{product.name}</h1>
          <p className="detail-price">{formatPrice(product.price)}</p>
          {Number(product.numReviews) > 0 && (
            <div className="detail-rating">
              <span aria-hidden="true">★</span>
              <strong>{Number(product.rating).toFixed(1)}</strong>
              <span>{product.numReviews} {Number(product.numReviews) === 1 ? "review" : "reviews"}</span>
            </div>
          )}
          {product.couponCode && Number(product.discountPercent) > 0 && (
            <div className="product-coupon">
              <span className="product-coupon-label">A little extra for you</span>
              <strong>{product.discountPercent}% off</strong>
              <span>Use <code>{product.couponCode}</code> at checkout</span>
            </div>
          )}
          <p className="detail-description">{product.description}</p>
          <div className={`detail-stock${inStock ? "" : " out-of-stock"}`}>
            <span aria-hidden="true" />{inStock ? "Ready to find a home" : "Currently out of stock"}
          </div>
          {inStock && requiresSize && (
            <label className="detail-size-field">
              <span>Choose a size</span>
              <select value={size} onChange={(event) => {setSize(event.target.value); setAdded(false);}} required>
                <option value="" disabled>Select a size</option>
                {product.sizeOptions.map((option) => <option value={option} key={option}>{option}</option>)}
              </select>
            </label>
          )}
          {inStock && <div className="detail-purchase">
              <div className="quantity-control" aria-label="Choose quantity">
                <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((current) => current - 1)}>−</button>
                <span>{quantity}</span>
                <button type="button" aria-label="Increase quantity" disabled={quantity >= 99} onClick={() => setQuantity((current) => current + 1)}>+</button>
              </div>
              <button type="button" className="form-submit detail-add-button" onClick={addProductToCart} disabled={requiresSize && !size}>
                {added ? "Added to your bag" : "Add to bag"} <span aria-hidden="true">{added ? "✓" : "↗"}</span>
              </button>
              <button type="button" className="form-submit detail-buy-button" onClick={buyNow} disabled={requiresSize && !size}>
                Buy now <span aria-hidden="true">↗</span>
              </button>
              {user && (
                <button
                  type="button"
                  className={`detail-wishlist-button${wishlisted ? " active" : ""}`}
                  onClick={toggleWishlist}
                  aria-pressed={wishlisted}
                >
                  <span aria-hidden="true">{wishlisted ? "♥" : "♡"}</span>
                  {wishlisted ? "Saved" : "Save to wishlist"}
                </button>
              )}
              {added && (
                <Link to="/cart" className="form-submit view-bag-button">
                  View your bag <span aria-hidden="true">↗</span>
                </Link>
              )}
          </div>}
          <div className="detail-divider" />
          <div className="detail-note">
            <span className="detail-note-icon" aria-hidden="true">✳</span>
            <p>Thoughtfully picked for the everyday. A little something to make your space feel more like you.</p>
          </div>
          <Link to="/shop" className="detail-shop-link">Keep exploring <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
      <section className="reviews-section" aria-labelledby="reviews-heading">
        <div className="reviews-heading">
          <div>
            <div className="eyebrow">A NOTE FROM THE COMMUNITY</div>
            <h2 id="reviews-heading">Customer reviews</h2>
          </div>
          <div className="reviews-summary">
            {Number(product.numReviews) > 0 ? (
              <><strong><span aria-hidden="true">★</span> {Number(product.rating).toFixed(1)}</strong><span>{product.numReviews} {Number(product.numReviews) === 1 ? "review" : "reviews"}</span></>
            ) : <span>No reviews yet</span>}
          </div>
        </div>

        {user && checkingReviewEligibility ? (
          <p className="review-sign-in" role="status">Checking your order delivery status…</p>
        ) : user && reviewEligibilityError ? (
          <p className="form-error" role="alert">{reviewEligibilityError}</p>
        ) : user && canReview ? (
          <form className="review-form" onSubmit={submitReview}>
            <label>
              Your rating
              <select value={reviewRating} onChange={(event) => setReviewRating(event.target.value)}>
                <option value="5">5 — Loved it</option>
                <option value="4">4 — Really good</option>
                <option value="3">3 — It was nice</option>
                <option value="2">2 — Not for me</option>
                <option value="1">1 — Disappointed</option>
              </select>
            </label>
            <label>
              Your review
              <textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} required rows="3" maxLength={2000} placeholder="What did you think?" />
            </label>
            {reviewError && <p className="form-error" role="alert">{reviewError}</p>}
            {reviewNotice && <p className="success-notice" role="status">{reviewNotice}</p>}
            <button type="submit" className="form-submit" disabled={submittingReview}>
              {submittingReview ? "Saving review..." : "Share your review"} <span aria-hidden="true">↗</span>
            </button>
            <p className="review-form-note">Submitting again updates your previous review for this product.</p>
          </form>
        ) : user ? (
          <p className="review-sign-in">Only customers whose order for this product has been delivered can leave a review.</p>
        ) : (
          <p className="review-sign-in">Sign in to share your thoughts. <Link to="/login">Sign in</Link></p>
        )}

        <div className="reviews-list">
          {product.reviews?.length ? product.reviews.slice().sort((a, b) => (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )).map((review) => (
            <article className="review-card" key={review._id || review.user}>
              <div className="review-card-header">
                <strong>{review.name}</strong>
                <span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {"★".repeat(Number(review.rating))}{"☆".repeat(5 - Number(review.rating))}
                </span>
              </div>
              <p>{review.comment}</p>
              <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time>
            </article>
          )) : <p className="reviews-empty">There are no reviews for this find yet. Be the first to share one.</p>}
        </div>
      </section>
    </main>
  );
};

export default ProductDetails;

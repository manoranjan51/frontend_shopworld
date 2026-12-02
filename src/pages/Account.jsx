import React, {useContext, useEffect, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";
import SupportChatbot from "../components/SupportChatbot";

const DEFAULT_PREFERENCES = {productNews:false, recommendations:true};

const Account = () => {
  const {user, logout, updateProfile, verifyProfileEmail} = useContext(AuthContext);
  const navigate = useNavigate();
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({name:"", email:""});
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [emailOtpStep, setEmailOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [wishlist, setWishlist] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [preferencesNotice, setPreferencesNotice] = useState("");
  const [preferencesError, setPreferencesError] = useState("");
  const userName = user?.name || "there";
  const userInitial = Array.from(userName.trim())[0]?.toUpperCase() || "U";
  const accountKey = user?._id || user?.email || "guest";
  const wishlistKey = `shopworldWishlist:${accountKey}`;
  const preferencesKey = `shopworldAccountPreferences:${accountKey}`;

  const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
    style:"currency",
    currency:"INR",
    maximumFractionDigits:2,
  }).format(Number(value) || 0);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  useEffect(() => {
    if (!editingProfile) {
      setProfileForm({name:user?.name || "", email:user?.email || ""});
    }
  }, [editingProfile, user?.name, user?.email]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(wishlistKey) || "[]");
      setWishlist(Array.isArray(saved) ? saved : []);
    } catch {
      setWishlist([]);
    }
  }, [wishlistKey]);

  useEffect(() => {
    const controller = new AbortController();
    setReviewsLoading(true);
    setReviewsError("");
    apiRequest("/product/my-reviews", {token:user.token, signal:controller.signal})
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("The reviews service returned an unexpected response.");
        setReviews(data);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setReviewsError(requestError.message || "We couldn't load your reviews.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setReviewsLoading(false);
      });
    return () => controller.abort();
  }, [user.token]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(preferencesKey) || "null");
      setPreferences(saved && typeof saved === "object"
        ? {...DEFAULT_PREFERENCES, ...saved}
        : DEFAULT_PREFERENCES);
      setPreferencesError("");
    } catch {
      setPreferences(DEFAULT_PREFERENCES);
      setPreferencesError("We couldn't load your saved preferences.");
    }
  }, [preferencesKey]);

  const removeFromWishlist = (productId) => {
    const nextWishlist = wishlist.filter((product) => product._id !== productId);
    localStorage.setItem(wishlistKey, JSON.stringify(nextWishlist));
    setWishlist(nextWishlist);
  };

  const updatePreference = (name, value) => {
    const nextPreferences = {...preferences, [name]:value};
    setPreferencesNotice("");
    setPreferencesError("");
    try {
      localStorage.setItem(preferencesKey, JSON.stringify(nextPreferences));
      setPreferences(nextPreferences);
      setPreferencesNotice("Preferences saved on this device.");
    } catch {
      setPreferencesError("We couldn't save your preferences. Check your browser storage settings and try again.");
    }
  };

  const openProfileEditor = () => {
    setProfileForm({name:user?.name || "", email:user?.email || ""});
    setProfileError("");
    setProfileNotice("");
    setEditingProfile(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");
    setSavingProfile(true);
    try {
      const result = await updateProfile(profileForm.name.trim(), profileForm.email.trim());
      if (result.otpRequired) {
        setPendingEmail(result.pendingEmail);
        setEmailOtp("");
        setEmailOtpStep(true);
        setEditingProfile(false);
        setProfileNotice(result.message || "Verification code sent.");
        return;
      }
      setProfileNotice("Profile updated successfully.");
      setEditingProfile(false);
    } catch (requestError) {
      setProfileError(requestError.message || "We couldn't update your profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const verifyEmailChange = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");
    setSavingProfile(true);
    try {
      await verifyProfileEmail(emailOtp);
      setEmailOtpStep(false);
      setPendingEmail("");
      setEmailOtp("");
      setProfileNotice("Email address verified and updated.");
    } catch (requestError) {
      setProfileError(requestError.message || "We couldn't verify the email address.");
    } finally {
      setSavingProfile(false);
    }
  };

  const resendEmailCode = async () => {
    setProfileError("");
    setProfileNotice("");
    setSavingProfile(true);
    try {
      const result = await updateProfile(profileForm.name.trim(), pendingEmail);
      setProfileNotice(result.message || "A new verification code was sent.");
    } catch (requestError) {
      setProfileError(requestError.message || "We couldn't resend the verification code.");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <main className="section-wrap account-page">
      <header className="account-profile-header">
        <div className="account-profile-main">
          <div className="account-avatar" aria-label={`${userName} profile avatar`}>
            {userInitial}
          </div>
          <div className="account-profile-copy">
            <p className="account-welcome-label">Welcome back</p>
            <h1>Hello, {userName}!</h1>
            {user?.email && <p className="account-email">{user.email}</p>}
          </div>
        </div>
        <button type="button" className="edit-profile-button" aria-label="Edit profile" onClick={openProfileEditor}>
          <span aria-hidden="true">Edit profile</span>
          <span className="edit-profile-arrow" aria-hidden="true">↗</span>
        </button>
      </header>
      {emailOtpStep && (
        <form className="edit-profile-form email-verification-form" onSubmit={verifyEmailChange}>
          <div className="edit-profile-form-heading">
            <div>
              <p className="account-welcome-label">VERIFY EMAIL</p>
              <h2>Confirm {pendingEmail}</h2>
            </div>
          </div>
          <p className="email-verification-note">Enter the 6-digit code sent to your new email address. Your email will change only after verification.</p>
          <label className="email-verification-field">
            Verification code
            <input
              value={emailOtp}
              onChange={(event) => setEmailOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              maxLength={6}
              placeholder="000000"
            />
          </label>
          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          {profileNotice && <p className="success-notice" role="status">{profileNotice}</p>}
          <div className="edit-profile-actions">
            <button type="button" className="edit-profile-cancel" onClick={resendEmailCode} disabled={savingProfile}>Resend code</button>
            <button type="submit" className="edit-profile-save" disabled={savingProfile || emailOtp.length !== 6}>
              {savingProfile ? "Verifying..." : "Verify email"} <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>
      )}
      {editingProfile && (
        <form className="edit-profile-form" onSubmit={saveProfile}>
          <div className="edit-profile-form-heading">
            <div>
              <p className="account-welcome-label">PROFILE DETAILS</p>
              <h2>Edit your profile</h2>
            </div>
            <button type="button" className="edit-profile-close" aria-label="Close edit profile" onClick={() => setEditingProfile(false)}>×</button>
          </div>
          <div className="edit-profile-fields">
            <label>
              Full name
              <input
                value={profileForm.name}
                onChange={(event) => setProfileForm((current) => ({...current, name:event.target.value}))}
                autoComplete="name"
                required
                maxLength={80}
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                value={profileForm.email}
                onChange={(event) => setProfileForm((current) => ({...current, email:event.target.value}))}
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
          </div>
          {profileError && <p className="form-error" role="alert">{profileError}</p>}
          <div className="edit-profile-actions">
            <button type="button" className="edit-profile-cancel" onClick={() => setEditingProfile(false)}>Cancel</button>
            <button type="submit" className="edit-profile-save" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save changes"} <span aria-hidden="true">↗</span>
            </button>
          </div>
        </form>
      )}
      {profileNotice && <p className="success-notice" role="status">{profileNotice}</p>}
      <section className="account-orders-panel" aria-labelledby="account-orders-heading">
        <div className="account-orders-intro">
          <span className="account-orders-symbol" aria-hidden="true">▤</span>
          <div>
            <p className="account-welcome-label">ORDER HISTORY</p>
            <h2 id="account-orders-heading">Your orders</h2>
            <p>Track deliveries and revisit your past purchases.</p>
          </div>
        </div>
        <Link to="/orders" className="account-orders-link">
          View orders <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <section className="wishlist-section" aria-labelledby="wishlist-heading">
        <div className="wishlist-heading">
          <div>
            <p className="account-welcome-label">YOUR SAVED FINDS</p>
            <h2 id="wishlist-heading">My Wishlist</h2>
          </div>
          <span className="wishlist-count">{wishlist.length} {wishlist.length === 1 ? "item" : "items"}</span>
        </div>
        {wishlist.length ? (
          <div className="wishlist-grid">
            {wishlist.map((product) => (
              <article className="wishlist-card" key={product._id}>
                <Link to={`/products/${product._id}`} className="wishlist-image-link" aria-label={`View ${product.name}`}>
                  {product.imageUrl
                    ? <img src={product.imageUrl} alt={product.name} />
                    : <div className="product-image-placeholder"><span>SW</span></div>}
                </Link>
                <div className="wishlist-card-body">
                  <p className="wishlist-category">{product.categeory || "ShopWorld find"}</p>
                  <h3><Link to={`/products/${product._id}`}>{product.name}</Link></h3>
                  <strong className="wishlist-price">{formatPrice(product.price)}</strong>
                  <div className="wishlist-actions">
                    <Link to={`/products/${product._id}`} className="wishlist-view-button">View product <span aria-hidden="true">↗</span></Link>
                    <button type="button" className="wishlist-remove-button" onClick={() => removeFromWishlist(product._id)} aria-label={`Remove ${product.name} from wishlist`}>
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="wishlist-empty">
            <span aria-hidden="true">♡</span>
            <h3>Your wishlist is empty</h3>
            <p>Save products you love and find them here anytime.</p>
            <Link to="/shop" className="wishlist-view-button">Explore the collection <span aria-hidden="true">↗</span></Link>
          </div>
        )}
      </section>
      <section className="account-section" aria-labelledby="reviews-heading">
        <div className="account-section-heading">
          <div>
            <p className="account-welcome-label">YOUR THOUGHTS</p>
            <h2 id="reviews-heading">My Reviews</h2>
          </div>
          <span className="wishlist-count">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
        </div>
        {reviewsError && <p className="form-error" role="alert">{reviewsError}</p>}
        {reviewsLoading ? (
          <div className="account-reviews-loading product-skeleton" role="status">Loading your reviews…</div>
        ) : reviews.length ? (
          <div className="account-review-list">
            {reviews.map((review) => (
              <article className="account-review-card" key={review._id}>
                <Link to={`/products/${review._id}`} className="account-review-image" aria-label={`View ${review.name}`}>
                  {review.imageUrl
                    ? <img src={review.imageUrl} alt="" />
                    : <span aria-hidden="true">SW</span>}
                </Link>
                <div className="account-review-copy">
                  <h3><Link to={`/products/${review._id}`}>{review.name}</Link></h3>
                  <span className="account-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                    {"★".repeat(Number(review.rating))}{"☆".repeat(5 - Number(review.rating))}
                  </span>
                  <p>{review.comment}</p>
                  <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time>
                </div>
              </article>
            ))}
          </div>
        ) : !reviewsError ? (
          <div className="account-section-empty">
            <p>You haven’t reviewed a product yet. After an order is delivered, you can share your thoughts from its product page.</p>
            <Link to="/shop" className="wishlist-view-button">Explore the collection <span aria-hidden="true">↗</span></Link>
          </div>
        ) : null}
      </section>
      <section className="account-section" aria-labelledby="support-heading">
        <div className="account-section-heading">
          <div>
            <p className="account-welcome-label">WE’RE HERE TO HELP</p>
            <h2 id="support-heading">Help &amp; Support</h2>
          </div>
        </div>
        <div className="support-layout">
          <div className="support-faqs">
            <h3>Frequently asked questions</h3>
            <details>
              <summary>Where can I check my order status?</summary>
              <p>Visit <Link to="/orders">Your orders</Link> to see your order history and the latest delivery status.</p>
            </details>
            <details>
              <summary>When can I leave a product review?</summary>
              <p>Once your order is marked delivered, open the product page to submit or update your review.</p>
            </details>
          </div>
          <div className="support-contact">
            <h3>Contact us</h3>
            <p>Need help with an order or return? Email our support team with your order number and item details.</p>
            <a className="support-contact-link" href="mailto:support@shopworld.com">support@shopworld.com <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="support-policy">
          <h3>Return policy</h3>
          <p>For return assistance, contact support with your order number and the item you’d like to return. Eligibility and next steps can vary by order; please wait for instructions before sending an item back.</p>
        </div>
      </section>
      <section className="account-section" aria-labelledby="settings-heading">
        <div className="account-section-heading">
          <div>
            <p className="account-welcome-label">MAKE IT YOURS</p>
            <h2 id="settings-heading">Account Settings</h2>
          </div>
          <span className="settings-save-note">Saved on this device</span>
        </div>
        <div className="account-preferences">
          <label className="account-preference">
            <span><strong>New arrivals and offers</strong><small>Get updates about new products and special offers.</small></span>
            <input
              type="checkbox"
              checked={preferences.productNews}
              onChange={(event) => updatePreference("productNews", event.target.checked)}
            />
          </label>
          <label className="account-preference">
            <span><strong>Product recommendations</strong><small>Personalize your browsing with product suggestions.</small></span>
            <input
              type="checkbox"
              checked={preferences.recommendations}
              onChange={(event) => updatePreference("recommendations", event.target.checked)}
            />
          </label>
        </div>
        {preferencesError && <p className="form-error" role="alert">{preferencesError}</p>}
        {preferencesNotice && <p className="success-notice" role="status">{preferencesNotice}</p>}
      </section>
      {user?.role === "admin" && (
        <div className="account-actions">
          <Link to="/admin" className="account-card">
            <span className="account-card-icon" aria-hidden="true">✳</span>
            <span><strong>Store dashboard</strong><small>Manage products, customers and orders.</small></span>
          </Link>
        </div>
      )}
      <button type="button" className="sign-out-button" onClick={handleLogout}>
        <span aria-hidden="true">↪</span>
        <span>Sign out</span>
      </button>
      <SupportChatbot />
    </main>
  );
};

export default Account;

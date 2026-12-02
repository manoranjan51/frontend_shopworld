import React, {useContext, useEffect, useMemo, useState} from "react";
import {Link, useLocation, useNavigate} from "react-router-dom";
import {apiRequest, getProduct} from "../api";
import {AuthContext} from "../context/AuthContext";
import {CartContext} from "../context/CartContext";

const RAZORPAY_KEY_ID = process.env.REACT_APP_RAZORPAY_KEY_ID || "";

const loadRazorpay = () => new Promise((resolve) => {
  if (window.Razorpay) {
    resolve(true);
    return;
  }
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const Checkout = () => {
  const {user} = useContext(AuthContext);
  const {items, clearCart} = useContext(CartContext);
  const location = useLocation();
  const navigate = useNavigate();
  const directPurchase = location.state?.directPurchase;
  const isDirectPurchase = Boolean(directPurchase?.product?._id);
  const checkoutItems = useMemo(
    () => isDirectPurchase ? [directPurchase] : items,
    [directPurchase, isDirectPurchase, items],
  );
  const [address, setAddress] = useState({
    fullname: user?.name || "",
    street: "",
    city: "",
    postalcode: "",
    country: "India",
  });
  const [currentLines, setCurrentLines] = useState([]);
  const [availabilityError, setAvailabilityError] = useState("");
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [automaticPricing, setAutomaticPricing] = useState(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponMessageType, setCouponMessageType] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("razorpay");
  const subtotal = useMemo(() => currentLines.reduce((sum, line) => sum + line.price * line.quantity, 0), [currentLines]);
  const activePricing = appliedCoupon || automaticPricing;
  const total = activePricing?.totalAmount ?? subtotal;
  const couponDiscount = appliedCoupon?.couponDiscountAmount || 0;
  const promotionDiscount = activePricing?.promotionDiscountAmount || 0;

  useEffect(() => {
    setAutomaticPricing(null);
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage("");
    setCouponMessageType("");
  }, [checkoutItems]);

  useEffect(() => {
    if (!checkoutItems.length) {
      navigate("/cart", {replace: true});
      return undefined;
    }

    const controller = new AbortController();
    setLoadingProducts(true);
    setAvailabilityError("");

    Promise.all(checkoutItems.map(async ({product, quantity, size}) => {
      const currentProduct = await getProduct(product._id, controller.signal);
      return {product: currentProduct, quantity, size, price: Number(currentProduct.price)};
    }))
      .then(async (lines) => {
        setCurrentLines(lines);
        const unavailable = lines.find((line) => (
          !Number.isFinite(Number(line.product.stock))
          || Number(line.product.stock) < line.quantity
        ));
        if (unavailable) {
          setAvailabilityError(`${unavailable.product.name} is out of stock or no longer has enough stock. Remove it or update the quantity before payment.`);
          return;
        }

        const unavailableSize = lines.find((line) => (
          line.product.sizeOptions?.length > 0 && !line.product.sizeOptions.includes(line.size)
        ));
        if (unavailableSize) {
          setAvailabilityError(`Choose an available size for ${unavailableSize.product.name} before checkout. Update your bag and try again.`);
          return;
        }

        const quote = await apiRequest("/payment/quote", {
          method:"POST",
          token:user.token,
          body:{
            items:lines.map((line) => ({
              productId:line.product._id,
              qty:line.quantity,
              ...(line.size ? {size:line.size} : {}),
            })),
          },
        });
        setAutomaticPricing(quote);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setAvailabilityError(requestError.message || "We couldn't check current product availability.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingProducts(false);
      });

    return () => controller.abort();
  }, [checkoutItems, navigate, user.token]);

  const updateAddress = (event) => {
    setAddress((current) => ({...current, [event.target.name]: event.target.value}));
  };

  const pricingItems = () => currentLines.map((line) => ({
    productId:line.product._id,
    qty:line.quantity,
    ...(line.size ? {size:line.size} : {}),
  }));

  const applyCoupon = async () => {
    setCouponMessage("");
    setCouponMessageType("");
    if (!couponInput.trim()) {
      setCouponMessage("Enter a coupon code first.");
      setCouponMessageType("error");
      return;
    }

    setCouponBusy(true);
    try {
      const quote = await apiRequest("/payment/quote", {
        method:"POST",
        token:user.token,
        body:{items:pricingItems(), couponCode:couponInput},
      });
      setAppliedCoupon(quote);
      setCouponInput(quote.couponCode);
      setCouponMessage(`Coupon applied. You saved ${formatPrice(quote.couponDiscountAmount)}.`);
      setCouponMessageType("success");
    } catch (requestError) {
      setAppliedCoupon(null);
      setCouponMessage(requestError.message || "That coupon couldn't be applied.");
      setCouponMessageType("error");
    } finally {
      setCouponBusy(false);
    }
  };

  const finishOrder = async (paymentResponse, paymentQuote) => {
    const paymentId = paymentResponse.razorpay_payment_id;

    try {
      const result = await apiRequest("/orders", {
        method: "POST",
        token: user.token,
        body: {
          items: currentLines.map((line) => ({
            productId: line.product._id,
            qty: line.quantity,
            ...(line.size ? {size: line.size} : {}),
          })),
          subtotalAmount:paymentQuote.subtotalAmount,
          discountAmount:paymentQuote.discountAmount,
          couponCode:paymentQuote.couponCode,
          totalAmount:paymentQuote.totalAmount,
          address,
          paymentId,
          razorpayOrderId:paymentResponse.razorpay_order_id,
          razorpaySignature:paymentResponse.razorpay_signature,
        },
      });

      if (!isDirectPurchase) clearCart();
      navigate("/orders", {
        replace: true,
        state: {notice: result.message || "Your order is confirmed. Thank you for shopping with us."},
      });
    } catch (orderError) {
      setError(`${orderError.message || "Your payment completed, but we couldn't confirm your order."} If payment was deducted, contact support with payment ID ${paymentId || "from Razorpay"} before retrying.`);
      setBusy(false);
    }
  };

  const handlePayment = async (event) => {
    event.preventDefault();
    setError("");
    if (availabilityError || loadingProducts || !currentLines.length) {
      setError(availabilityError || "Please wait while we check availability.");
      return;
    }
    if (couponInput.trim() && !appliedCoupon) {
      setCouponMessage("Apply your coupon code before placing the order.");
      setCouponMessageType("error");
      return;
    }
    if (couponBusy) {
      setError("Please wait for the coupon check to finish.");
      return;
    }

    setBusy(true);
    if (paymentMethod === "cod") {
      try {
        const result = await apiRequest("/orders", {
          method: "POST",
          token: user.token,
          body: {
            items: pricingItems(),
            totalAmount: activePricing?.totalAmount ?? subtotal,
            couponCode: appliedCoupon?.couponCode || "",
            address,
            paymentMethod: "cod",
          },
        });
        if (!isDirectPurchase) clearCart();
        navigate("/orders", {
          replace: true,
          state: {notice: result.message || "Your Cash on Delivery order has been placed. Payment is due on delivery."},
        });
      } catch (requestError) {
        setError(requestError.message || "We couldn't place your order. Please try again.");
        setBusy(false);
      }
      return;
    }

    if (!RAZORPAY_KEY_ID) {
      setError("Online payments are not configured yet. Add the Razorpay key ID to the frontend environment.");
      setBusy(false);
      return;
    }
    try {
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("The secure payment window couldn't be loaded. Check your connection and try again.");
      const gatewayOrder = await apiRequest("/payment/order", {
        method: "POST",
        token:user.token,
        body: {items:pricingItems(), couponCode:appliedCoupon?.couponCode || ""},
      });
      const paymentQuote = gatewayOrder.quote;
      setAutomaticPricing(paymentQuote);
      setAppliedCoupon(paymentQuote.couponCode ? paymentQuote : null);

      const payment = new window.Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: gatewayOrder.amount,
        currency: gatewayOrder.currency || "INR",
        name: "ShopWorld",
        description: "Your ShopWorld order",
        order_id: gatewayOrder.id,
        prefill: {name: address.fullname, email: user.email},
        theme: {color: "#245c45"},
        handler: (response) => finishOrder(response, paymentQuote),
        modal: {ondismiss: () => setBusy(false)},
      });
      payment.on("payment.failed", (response) => {
        const reason = response.error?.description || "The payment could not be completed.";
        setError(`Payment unsuccessful. ${reason} No order was placed. Please try again.`);
        setBusy(false);
      });
      payment.open();
    } catch (requestError) {
      setError(requestError.message || "We couldn't start your payment. Please try again.");
      setBusy(false);
    }
  };

  return (
    <main className="section-wrap checkout-page">
      <Link to="/cart" className="detail-back"><span aria-hidden="true">←</span> Back to your bag</Link>
      <div className="eyebrow checkout-eyebrow">ALMOST YOURS</div>
      <h1>Delivery details</h1>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handlePayment}>
          <div className="form-section-title"><span>01</span><h2>Where should we send it?</h2></div>
          <label>Full name<input name="fullname" value={address.fullname} onChange={updateAddress} autoComplete="name" required maxLength={100} /></label>
          <label>Street address<input name="street" value={address.street} onChange={updateAddress} autoComplete="street-address" required maxLength={180} /></label>
          <div className="form-row">
            <label>City<input name="city" value={address.city} onChange={updateAddress} autoComplete="address-level2" required maxLength={80} /></label>
            <label>Postal code<input name="postalcode" value={address.postalcode} onChange={updateAddress} autoComplete="postal-code" required maxLength={20} /></label>
          </div>
          <label>Country<input name="country" value={address.country} onChange={updateAddress} autoComplete="country-name" required maxLength={80} /></label>
          <section className="checkout-coupon" aria-labelledby="coupon-heading">
            <div className="form-section-title"><span>02</span><h2 id="coupon-heading">Discount code</h2></div>
            <p>Use a product coupon to save on eligible items in your bag.</p>
            <div className="coupon-entry">
              <input
                type="text"
                value={couponInput}
                onChange={(event) => {
                  setCouponInput(event.target.value.toUpperCase());
                  setAppliedCoupon(null);
                  setCouponMessage("");
                  setCouponMessageType("");
                }}
                autoComplete="off"
                maxLength={30}
                placeholder="Enter coupon code"
                aria-label="Coupon code"
              />
              <button type="button" className="coupon-apply-button" onClick={applyCoupon} disabled={couponBusy || loadingProducts || !currentLines.length}>
                {couponBusy ? "Checking..." : "Apply"}
              </button>
            </div>
            {couponMessage && <p className={`coupon-message ${couponMessageType}`} role={couponMessageType === "error" ? "alert" : "status"}>{couponMessage}</p>}
          </section>
          <div className="form-section-title payment-title"><span>03</span><h2>Payment</h2></div>
          <fieldset className="checkout-payment-options">
            <legend>Choose a payment method</legend>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="razorpay"
                checked={paymentMethod === "razorpay"}
                onChange={() => setPaymentMethod("razorpay")}
              />
              <span><strong>Pay online</strong><small>Secure checkout powered by Razorpay</small></span>
            </label>
            <label>
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={paymentMethod === "cod"}
                onChange={() => setPaymentMethod("cod")}
              />
              <span><strong>Cash on Delivery</strong><small>Payment stays pending until collected</small></span>
            </label>
          </fieldset>
          {paymentMethod === "razorpay" && (
            <p className="secure-payment-note"><span aria-hidden="true">◈</span> Your payment is confirmed only after Razorpay verifies and captures it.</p>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {availabilityError && <p className="form-error" role="alert">{availabilityError}</p>}
          <button className="form-submit payment-button" type="submit" disabled={busy || couponBusy || loadingProducts || Boolean(availabilityError) || !currentLines.length}>
            <span className="payment-button-lock" aria-hidden="true">◆</span>
            <span className="payment-button-copy">
              <small>{busy ? "Please wait" : paymentMethod === "cod" ? "Place your order" : "Secure checkout"}</small>
              <strong>{busy ? "Confirming your order..." : paymentMethod === "cod" ? `Cash on delivery · ${formatPrice(total)}` : `Pay ${formatPrice(total)}`}</strong>
            </span>
            <span className="payment-button-arrow" aria-hidden="true">↗</span>
          </button>
          {paymentMethod === "razorpay" && !RAZORPAY_KEY_ID && <p className="configuration-note">Payments need a Razorpay key ID in <code>frontend/.env</code>.</p>}
        </form>

        <aside className="checkout-summary">
          <h2>{isDirectPurchase ? "Your find" : "Your finds"} <span>{checkoutItems.length}</span></h2>
          {checkoutItems.map(({product, quantity, size}) => {
            const currentLine = currentLines.find((line) => line.product._id === product._id && (line.size || "") === (size || ""));
            const latestProduct = currentLine?.product || product;
            const couponLine = appliedCoupon?.items?.find((line) => (
              String(line.productId) === product._id && (line.size || "") === (size || "")
            ));
            const linePrice = Number(couponLine?.price ?? currentLine?.price ?? product.price);
            return (
              <div className="checkout-item" key={`${product._id}-${size || ""}`}>
                <div className="checkout-item-image">
                  {latestProduct.imageUrl
                    ? <img src={latestProduct.imageUrl} alt="" />
                    : <div className="product-image-placeholder"><span>SW</span></div>}
                  <span>{quantity}</span>
                </div>
                <div><strong>{latestProduct.name}</strong><small>{size ? `Size: ${size}` : latestProduct.categeory || "ShopWorld find"}</small></div>
                <b className={couponLine?.discountPercent ? "checkout-discounted-price" : ""}>
                  {couponLine?.discountPercent > 0 && <del>{formatPrice(Number(couponLine.originalPrice) * quantity)}</del>}
                  {formatPrice(linePrice * quantity)}
                </b>
              </div>
            );
          })}
          <div className="summary-row"><span>Subtotal</span><strong>{formatPrice(activePricing?.subtotalAmount ?? subtotal)}</strong></div>
          {couponDiscount > 0 && (
            <div className="summary-row coupon-savings">
              <span>{appliedCoupon.couponCode}</span><strong>−{formatPrice(couponDiscount)}</strong>
            </div>
          )}
          {promotionDiscount > 0 && (
            <div className="summary-row coupon-savings">
              <span>Shop ₹3,000+ offer</span><strong>−{formatPrice(promotionDiscount)}</strong>
            </div>
          )}
          <div className="summary-total"><span>Total</span><strong>{loadingProducts ? "Checking..." : formatPrice(total)}</strong></div>
          <p>Prices and availability are checked against the live collection before your order is placed.</p>
        </aside>
      </div>
    </main>
  );
};

export default Checkout;

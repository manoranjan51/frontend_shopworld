import React, {useContext, useEffect, useState} from "react";
import {Link, useLocation} from "react-router-dom";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const TRACKING_STAGES = [
  {status: "pending", label: "Order placed", icon: "✓"},
  {status: "payment", label: "Payment Confirmed", icon: "✓"},
  {status: "processing", label: "Processing", icon: "◷"},
  {status: "shipped", label: "Shipped", icon: "↗"},
  {status: "out_for_delivery", label: "Out for delivery", icon: "⌖"},
  {status: "delivered", label: "Delivered", icon: "✓"},
];

const formatDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
};

const Orders = () => {
  const {user} = useContext(AuthContext);
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState("");
  const [trackingByOrder, setTrackingByOrder] = useState({});
  const [trackingLoading, setTrackingLoading] = useState("");
  const [trackingError, setTrackingError] = useState("");

  const loadTracking = async (orderId) => {
    setTrackingLoading(orderId);
    setTrackingError("");
    try {
      const tracking = await apiRequest(`/orders/${encodeURIComponent(orderId)}/tracking`, {token: user.token});
      setTrackingByOrder((current) => ({...current, [orderId]: tracking}));
    } catch (requestError) {
      setTrackingError(requestError.message || "We couldn't refresh this order's tracking.");
    } finally {
      setTrackingLoading("");
    }
  };

  const toggleTracking = (orderId) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId("");
      return;
    }
    setExpandedOrderId(orderId);
    loadTracking(orderId);
  };

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/orders/myorders", {token: user.token, signal: controller.signal})
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("The orders service returned an unexpected response.");
        setOrders(data);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message || "We couldn't load your orders.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user.token]);

  return (
    <main className="section-wrap orders-page">
      <div className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</div>
      <h1>Your orders</h1>
      {location.state?.notice && <p className="success-notice" role="status">{location.state.notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <div className="orders-loading product-skeleton" /> : orders.length ? (
        <div className="orders-list">
          {orders.map((order) => (
            <article className="order-card" key={order._id}>
              <div className="order-card-header">
                <div><span>ORDER PLACED</span><strong>{new Date(order.createdAt).toLocaleDateString()}</strong></div>
                <div><span>ORDER TOTAL</span><strong>{formatPrice(order.totalAmount)}</strong></div>
                <div className="order-id"><span>ORDER</span><strong>#{order._id.slice(-8).toUpperCase()}</strong></div>
                <span className={`order-status status-${order.status}`}>{order.status.replace(/_/g, " ")}</span>
              </div>
              <div className="order-card-items">
                {(order.items || []).map((item, index) => {
                  const product = item.productId && typeof item.productId === "object" ? item.productId : null;
                  return (
                    <div className="order-line" key={`${item.productId?._id || item.productId}-${index}`}>
                      <span className="order-line-mark" aria-hidden="true">✳</span>
                      <span>{product?.name || "ShopWorld product"} {item.size && <small>· Size: {item.size}</small>} <small>× {item.qty}</small></span>
                      <strong>
                        {Number(item.discountPercent) > 0 && <del>{formatPrice(Number(item.originalPrice) * Number(item.qty))}</del>}
                        {formatPrice(Number(item.price) * Number(item.qty))}
                      </strong>
                    </div>
                  );
                })}
              </div>
              {(order.couponCode || Number(order.promotionDiscountAmount) > 0) && (
                <div className="order-coupon-summary">
                  {order.couponCode && (
                    <span>Coupon <strong>{order.couponCode}</strong> · Saved {formatPrice(order.couponDiscountAmount ?? order.discountAmount)}</span>
                  )}
                  {Number(order.promotionDiscountAmount) > 0 && (
                    <span>Shop ₹3,000+ offer · Saved {formatPrice(order.promotionDiscountAmount)}</span>
                  )}
                </div>
              )}
              <div className="order-address">
                Delivering to {order.address?.fullname}, {order.address?.street}, {order.address?.city}, {order.address?.postalcode}, {order.address?.country}
              </div>
              <div className="order-tracking-toggle">
                <button
                  type="button"
                  className="order-tracking-button"
                  aria-expanded={expandedOrderId === order._id}
                  aria-controls={`tracking-${order._id}`}
                  onClick={() => toggleTracking(order._id)}
                >
                  {expandedOrderId === order._id ? "Hide tracking" : "Track this order"}
                  <span aria-hidden="true">{expandedOrderId === order._id ? "−" : "↗"}</span>
                </button>
              </div>
              {expandedOrderId === order._id && (
                <section className="order-tracking-panel" id={`tracking-${order._id}`} aria-label={`Tracking for order ${order._id.slice(-8)}`}>
                  <div className="order-tracking-heading">
                    <div>
                      <span className="eyebrow">ORDER TRACKING</span>
                      <h2>#{order._id.slice(-8).toUpperCase()}</h2>
                    </div>
                    <button
                      type="button"
                      className="order-tracking-refresh"
                      onClick={() => loadTracking(order._id)}
                      disabled={trackingLoading === order._id}
                    >
                      {trackingLoading === order._id ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>
                  {trackingError && <p className="form-error" role="alert">{trackingError}</p>}
                  {trackingLoading === order._id && !trackingByOrder[order._id] ? (
                    <p className="order-tracking-loading" role="status">Loading the latest tracking information...</p>
                  ) : trackingByOrder[order._id] && (() => {
                    const tracking = trackingByOrder[order._id];
                    const statusPosition = {
                      pending: 0,
                      processing: 2,
                      shipped: 3,
                      out_for_delivery: 4,
                      delivered: 5,
                    };
                    const currentIndex = statusPosition[tracking.status] ?? 0;
                    const latestHistory = tracking.statusHistory || [];
                    const paymentStatus = tracking.paymentStatus || "pending";
                    return (
                      <>
                        <div className={`order-tracking-current status-${tracking.status}`}>
                          <span>Current status</span>
                          <strong>{tracking.status.replace(/_/g, " ")}</strong>
                          {tracking.status === "cancelled" && <p>This order has been cancelled.</p>}
                        </div>
                        <ol className="order-tracking-timeline">
                          {TRACKING_STAGES.map((stage, index) => {
                            const historyEntry = stage.status === "payment"
                              ? null
                              : latestHistory.filter((entry) => entry.status === stage.status).slice(-1)[0];
                            const paymentStage = stage.status === "payment";
                            const completed = paymentStage
                              ? paymentStatus === "confirmed"
                              : tracking.status === "cancelled" ? index === 0 : index < currentIndex;
                            const current = !paymentStage && tracking.status === stage.status;
                            return (
                              <li
                                key={stage.status}
                                className={`tracking-stage${completed ? " is-complete" : ""}${current ? " is-current" : ""}`}
                              >
                                <span className="tracking-stage-icon" aria-hidden="true">{stage.icon}</span>
                                <span className="tracking-stage-copy">
                                  <strong>{stage.label}</strong>
                                  {paymentStage && tracking.paymentVerifiedAt && <time>{formatDateTime(tracking.paymentVerifiedAt)}</time>}
                                  {paymentStage && paymentStatus !== "confirmed" && (
                                    <small>
                                      {tracking.paymentMethod === "cod"
                                        ? tracking.status === "delivered" || tracking.status === "cancelled"
                                          ? "Collection not confirmed"
                                          : "Due on delivery"
                                        : `Payment ${paymentStatus}`}
                                    </small>
                                  )}
                                  {historyEntry?.updatedAt && <time>{formatDateTime(historyEntry.updatedAt)}</time>}
                                  {historyEntry?.message && historyEntry.message !== stage.label && <small>{historyEntry.message}</small>}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                        <div className={`tracking-payment payment-${paymentStatus}`}>
                          <span className="tracking-payment-mark" aria-hidden="true">{paymentStatus === "confirmed" ? "✓" : "◷"}</span>
                          <span>
                            <strong>{paymentStatus === "confirmed" ? "Payment confirmed" : `Payment ${paymentStatus.replace(/_/g, " ")}`}</strong>
                            <small>
                              {tracking.paymentMethod === "cod"
                                ? tracking.status === "delivered"
                                  ? "Cash on Delivery — collection is not confirmed in ShopWorld."
                                  : "Cash on Delivery — payment is due when the order arrives."
                                : tracking.paymentVerifiedAt
                                  ? `Verified ${formatDateTime(tracking.paymentVerifiedAt)}`
                                  : "Payment confirmation is not recorded."}
                            </small>
                          </span>
                        </div>
                        <dl className="order-tracking-delivery">
                          <div><dt>Courier</dt><dd>{tracking.courierName || "Not assigned yet"}</dd></div>
                          <div><dt>Tracking number</dt><dd>{tracking.trackingNumber || "Not available yet"}</dd></div>
                          <div><dt>Estimated delivery</dt><dd>{tracking.estimatedDeliveryDate ? new Date(tracking.estimatedDeliveryDate).toLocaleDateString() : "Not provided"}</dd></div>
                        </dl>
                        <div className="tracking-products">
                          <strong>Items in this order</strong>
                          {(tracking.items || []).map((item, index) => (
                            <span key={`${item.name}-${index}`}>{item.name} · Qty {item.quantity}</span>
                          ))}
                        </div>
                        <div className="tracking-history">
                          <h3>Latest updates</h3>
                          {latestHistory.slice().reverse().map((entry, index) => (
                            <div className="tracking-history-entry" key={`${entry.updatedAt}-${index}`}>
                              <span className="tracking-history-dot" aria-hidden="true" />
                              <div><strong>{entry.message}</strong><time>{formatDateTime(entry.updatedAt)}</time></div>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </section>
              )}
            </article>
          ))}
        </div>
      ) : !error ? (
        <div className="orders-empty">
          <span className="message-symbol" aria-hidden="true">✳</span>
          <h2>Nothing on its way just yet.</h2>
          <p>When you find something you love, your orders will show up here.</p>
          <Link to="/shop" className="hero-cta">Explore the collection <span aria-hidden="true">↗</span></Link>
        </div>
      ) : null}
    </main>
  );
};

export default Orders;

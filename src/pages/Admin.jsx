import React, {useCallback, useContext, useEffect, useState} from "react";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";

const EMPTY_PRODUCT = {name: "", description: "", price: "", categeory: "", stock: "", sizeOptions: "", couponCode: "", discountPercent: ""};
const STATUSES = ["pending", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];
const STATUS_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL"];

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const Admin = () => {
  const {user} = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("analytics");
  const [expandedOrderId, setExpandedOrderId] = useState("");
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [image, setImage] = useState(null);
  const [galleryImages, setGalleryImages] = useState([]);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingProduct, setUpdatingProduct] = useState("");
  const [statusDrafts, setStatusDrafts] = useState({});
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [updatingOrder, setUpdatingOrder] = useState("");
  const [customerReasons, setCustomerReasons] = useState({});
  const [updatingCustomer, setUpdatingCustomer] = useState("");

  const loadDashboard = useCallback(async (signal) => {
    setError("");
    const [nextStats, nextProducts, nextOrders, nextCustomers] = await Promise.all([
      apiRequest("/analytics", {token: user.token, signal}),
      apiRequest("/product", {signal}),
      apiRequest("/orders", {token: user.token, signal}),
      apiRequest("/auth/users", {token: user.token, signal}),
    ]);
    setStats(nextStats);
    setProducts(nextProducts);
    setOrders(nextOrders);
    setCustomers(nextCustomers);
  }, [user.token]);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal)
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message || "We couldn't load the store dashboard.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadDashboard]);

  const resetProductForm = () => {
    setForm(EMPTY_PRODUCT);
    setImage(null);
    setGalleryImages([]);
    setEditingId("");
    const input = document.getElementById("admin-product-image");
    if (input) input.value = "";
    const galleryInput = document.getElementById("admin-product-gallery");
    if (galleryInput) galleryInput.value = "";
  };

  const editProduct = (product) => {
    setEditingId(product._id);
    setForm({
      name: product.name || "",
      description: product.description || "",
      price: product.price ?? "",
      categeory: product.categeory || "",
      stock: product.stock ?? "",
      sizeOptions: product.sizeOptions?.join(", ") || "",
      couponCode: product.couponCode || "",
      discountPercent: product.discountPercent || "",
    });
    setImage(null);
    setGalleryImages([]);
    document.getElementById("product-editor")?.scrollIntoView({behavior: "smooth", block: "start"});
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (Number(form.stock) === 0 && form.sizeOptions) {
      setError("Out-of-stock products cannot include selected sizes.");
      return;
    }
    if (!editingId && !image) {
      setError("Choose a product image before creating a product.");
      return;
    }

    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    if (image) payload.append("image", image);
    Array.from(galleryImages).forEach((file) => payload.append("gallery", file));

    setSaving(true);
    try {
      const isEditing = Boolean(editingId);
      const savedProduct = await apiRequest(isEditing ? `/product/${editingId}` : "/product", {
        method: editingId ? "PUT" : "POST",
        token: user.token,
        body: payload,
        isFormData: true,
      });
      setProducts((current) => isEditing
        ? current.map((product) => product._id === savedProduct._id ? savedProduct : product)
        : [savedProduct, ...current]);
      if (!isEditing) {
        setStats((current) => current ? {...current, totalProducts: current.totalProducts + 1} : current);
      }
      setNotice(isEditing ? "Product updated." : "Product added to your collection.");
      resetProductForm();
      try {
        await loadDashboard();
      } catch (requestError) {
        setError(`Product saved, but the dashboard could not refresh: ${requestError.message || "Please reload the page."}`);
      }
    } catch (requestError) {
      setError(requestError.message || "We couldn't save that product.");
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Remove "${product.name}" from the collection?`)) return;
    setError("");
    setNotice("");
    try {
      await apiRequest(`/product/${product._id}`, {method: "DELETE", token: user.token});
      setProducts((current) => current.filter((item) => item._id !== product._id));
      setStats((current) => current ? {...current, totalProducts: Math.max(0, current.totalProducts - 1)} : current);
      setNotice("Product removed.");
    } catch (requestError) {
      setError(requestError.message || "We couldn't remove that product.");
    }
  };

  const markProductOutOfStock = async (product) => {
    if (Number(product.stock) <= 0 || updatingProduct) return;
    if (!window.confirm(`Mark "${product.name}" as out of stock? Customers won't be able to purchase it.`)) return;
    setUpdatingProduct(product._id);
    setError("");
    setNotice("");
    try {
      const updatedProduct = await apiRequest(`/product/${product._id}`, {
        method: "PUT",
        token: user.token,
        body: {stock: 0},
      });
      setProducts((current) => current.map((item) => item._id === updatedProduct._id ? updatedProduct : item));
      setNotice(`"${product.name}" is now out of stock. Edit its stock quantity to make it available again.`);
    } catch (requestError) {
      setError(requestError.message || "We couldn't update this product's stock.");
    } finally {
      setUpdatingProduct("");
    }
  };

  const hasTrackingChanges = (order) => {
    if ((statusDrafts[order._id] ?? order.status) !== order.status) return true;
    const draft = trackingDrafts[order._id] || {};
    if (draft.message?.trim()) return true;
    return ["courierName", "trackingNumber", "estimatedDeliveryDate"].some((key) => {
      if (draft[key] === undefined) return false;
      const currentValue = key === "estimatedDeliveryDate" && order[key]
        ? new Date(order[key]).toISOString().slice(0, 10)
        : order[key] || "";
      return draft[key] !== currentValue;
    });
  };

  const updateOrderStatus = async (order) => {
    const status = statusDrafts[order._id] ?? order.status;
    const trackingDraft = trackingDrafts[order._id] || {};
    if (!STATUSES.includes(status) || !hasTrackingChanges(order)) return;
    setUpdatingOrder(order._id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/orders/${order._id}/status`, {
        method: "PUT",
        token: user.token,
        body: {
          status,
          courierName: trackingDraft.courierName ?? order.courierName ?? "",
          trackingNumber: trackingDraft.trackingNumber ?? order.trackingNumber ?? "",
          estimatedDeliveryDate: trackingDraft.estimatedDeliveryDate
            ?? (order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toISOString().slice(0, 10) : ""),
          message: trackingDraft.message ?? "",
        },
      });
      if (result.order?._id !== order._id || !STATUSES.includes(result.order.status)) {
        throw new Error("The server returned an unexpected tracking update.");
      }
      setOrders((current) => current.map((item) => item._id === order._id
        ? {...item, ...result.order, user: item.user, items: item.items}
        : item));
      setStatusDrafts((current) => ({...current, [order._id]: result.order.status}));
      setTrackingDrafts((current) => ({...current, [order._id]: {}}));
      setNotice(`Tracking updated for order #${order._id.slice(-8).toUpperCase()}.`);
    } catch (requestError) {
      setError(requestError.message || "We couldn't update that order.");
    } finally {
      setUpdatingOrder("");
    }
  };

  const monthlyRevenue = stats?.monthlyRevenue || [];
  const maxMonthlyRevenue = Math.max(0, ...monthlyRevenue.map((month) => month.revenue));
  const orderStatusCounts = STATUSES.map((status) => ({
    status,
    count: stats?.orderStatuses?.find((item) => item._id === status)?.count || 0,
  }));
  const maxOrderStatusCount = Math.max(1, ...orderStatusCounts.map((item) => item.count));
  const tabCounts = {products: products.length, orders: orders.length, customers: customers.length};
  const adminTabs = [
    {id: "analytics", label: "Dashboard"},
    {id: "products", label: "Products"},
    {id: "orders", label: "Orders"},
    {id: "customers", label: "Customers"},
  ];

  return (
    <main className="section-wrap admin-page">
      <div className="admin-heading">
        <div className="admin-title">
          <div className="admin-kicker"><span>SW</span> SHOPWORLD <i aria-hidden="true">/</i> ADMIN</div>
          <h1>Store dashboard</h1>
          <p>Good to see you, {user.name}. Here’s what’s happening with your store.</p>
        </div>
        <div className="admin-workspace-badge"><span aria-hidden="true" /> Admin workspace</div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-notice" role="status">{notice}</p>}

      {loading ? <div className="admin-loading product-skeleton" /> : (
        <>
          <section className="admin-stats" aria-label="Store overview">
            <div className="admin-stat-card revenue-stat">
              <div className="admin-stat-label"><span>Store revenue</span><i aria-hidden="true">₹</i></div>
              <strong>{formatPrice(stats?.totalRevenue)}</strong>
              <small>Excludes test-mode payments</small>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-label"><span>Orders</span><i aria-hidden="true">↗</i></div>
              <strong>{stats?.totalOrders ?? "—"}</strong>
              <small>Across all order statuses</small>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-label"><span>Products</span><i aria-hidden="true">▦</i></div>
              <strong>{stats?.totalProducts ?? "—"}</strong>
              <small>In your live collection</small>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-label"><span>Customers</span><i aria-hidden="true">♙</i></div>
              <strong>{stats?.totalUsers ?? "—"}</strong>
              <small>Registered shoppers</small>
            </div>
          </section>

          <div className="admin-tabs" role="tablist" aria-label="Admin sections">
            {adminTabs.map(({id, label}) => (
              <button type="button" role="tab" id={`admin-tab-${id}`} aria-controls={`admin-panel-${id}`} aria-selected={tab === id} className={tab === id ? "active" : ""} key={id} onClick={() => setTab(id)}>
                {label} {id !== "analytics" && <span>{tabCounts[id]}</span>}
              </button>
            ))}
          </div>

          {tab === "analytics" && (
            <section className="admin-section analytics-section" id="admin-panel-analytics" role="tabpanel" aria-labelledby="admin-tab-analytics">
              <div className="admin-section-heading">
                <div><div className="eyebrow">HOW THE STORE IS DOING</div><h2>Dashboard</h2></div>
              </div>
              <div className="analytics-grid">
                <section className="analytics-card revenue-card">
                  <div className="analytics-card-heading"><h3>Revenue trend</h3><span>Last 6 months</span></div>
                  {monthlyRevenue.length ? (
                    <div className="revenue-chart" aria-label="Monthly revenue for the last six months">
                      {monthlyRevenue.map((month) => (
                        <div className="revenue-month" key={`${month.year}-${month.month}`}>
                          <strong>{formatPrice(month.revenue)}</strong>
                          <div className="revenue-bar-track">
                            <div
                              className="revenue-bar"
                              style={{height: maxMonthlyRevenue ? `${(month.revenue / maxMonthlyRevenue) * 100}%` : "0%"}}
                            />
                          </div>
                          <span>{month.label}</span>
                          <small>{month.orders} {month.orders === 1 ? "order" : "orders"}</small>
                        </div>
                      ))}
                    </div>
                  ) : <p className="analytics-empty">Revenue data is not available yet.</p>}
                </section>

                <section className="analytics-card">
                  <div className="analytics-card-heading"><h3>Order status</h3><span>{stats?.totalOrders || 0} orders</span></div>
                  <div className="analytics-status-list">
                    {orderStatusCounts.map((item) => (
                      <div className="analytics-status-row" key={item.status}>
                        <div><span className={`order-status status-${item.status}`}>{item.status}</span><strong>{item.count}</strong></div>
                        <div className="analytics-status-track">
                          <span style={{width: `${(item.count / maxOrderStatusCount) * 100}%`}} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="analytics-card">
                  <div className="analytics-card-heading"><h3>Top products</h3><span>By revenue</span></div>
                  {stats?.topProducts?.length ? (
                    <div className="analytics-product-list">
                      {stats.topProducts.map((product) => (
                        <div className="analytics-product-row" key={product.name}>
                          <div><strong>{product.name}</strong><small>{product.category} · {product.quantity} sold</small></div>
                          <b>{formatPrice(product.revenue)}</b>
                        </div>
                      ))}
                    </div>
                  ) : <p className="analytics-empty">Products will appear here after orders are placed.</p>}
                </section>

                <section className="analytics-card recent-orders-card">
                  <div className="analytics-card-heading">
                    <h3>Recent orders</h3>
                    <button type="button" className="text-button" onClick={() => setTab("orders")}>View all orders</button>
                  </div>
                  {stats?.recentOrders?.length ? (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
                        <tbody>
                          {stats.recentOrders.map((order) => (
                            <tr key={order._id}>
                              <td>#{order._id.slice(-8).toUpperCase()}<small>{new Date(order.createdAt).toLocaleDateString()}</small></td>
                              <td>{order.user?.name || "Customer"}</td>
                              <td>{formatPrice(order.totalAmount)}</td>
                              <td><span className={`order-status status-${order.status}`}>{order.status}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="analytics-empty">No orders yet.</p>}
                </section>
              </div>
              <p className="analytics-note">
                Revenue excludes test-mode payments. {stats?.testOrders || 0} test {stats?.testOrders === 1 ? "order" : "orders"} totaling {formatPrice(stats?.testRevenue)}.
              </p>
            </section>
          )}

          {tab === "products" && (
            <section className="admin-section" id="admin-panel-products" role="tabpanel" aria-labelledby="admin-tab-products">
              <div className="admin-section-heading"><div><div className="eyebrow">YOUR COLLECTION</div><h2>Products</h2></div></div>
              <form id="product-editor" className="product-editor" onSubmit={submitProduct}>
                <div className="editor-title"><h3>{editingId ? "Edit product" : "Add a product"}</h3>{editingId && <button type="button" className="text-button" onClick={resetProductForm}>Cancel edit</button>}</div>
                <div className="editor-grid">
                  <label>Product name<input value={form.name} onChange={(event) => setForm({...form, name: event.target.value})} required maxLength={120} /></label>
                  <label>Category<input value={form.categeory} onChange={(event) => setForm({...form, categeory: event.target.value})} required maxLength={80} /></label>
                  <label>Price (INR)<input type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => setForm({...form, price: event.target.value})} required /></label>
                  <label>Stock<input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({...form, stock: event.target.value, ...(event.target.value === "0" ? {sizeOptions: ""} : {})})} required /></label>
                  <fieldset className="size-option-field" disabled={Number(form.stock) === 0}>
                    <legend>Available sizes</legend>
                    <div className="size-option-list">
                      {SIZE_OPTIONS.map((size) => {
                        const selectedSizes = form.sizeOptions ? form.sizeOptions.split(", ").filter(Boolean) : [];
                        return (
                          <label key={size}>
                            <input
                              type="checkbox"
                              checked={selectedSizes.includes(size)}
                              onChange={(event) => {
                                const nextSizes = event.target.checked
                                  ? SIZE_OPTIONS.filter((option) => [...selectedSizes, size].includes(option))
                                  : selectedSizes.filter((option) => option !== size);
                                setForm({...form, sizeOptions: nextSizes.join(", ")});
                              }}
                            />
                            <span>{size}</span>
                          </label>
                        );
                      })}
                    </div>
                    <small className="field-note">Optional. Stock status is controlled by the Stock field.</small>
                  </fieldset>
                  <label>Coupon code<input value={form.couponCode} onChange={(event) => setForm({...form, couponCode: event.target.value.toUpperCase()})} placeholder="e.g. SAVE10" maxLength={30} pattern="[A-Za-z0-9_-]{3,30}" /><small className="field-note">Optional. Customers enter this code at checkout.</small></label>
                  <label>Discount (%)<input type="number" min="1" max="99" step="1" value={form.discountPercent} onChange={(event) => setForm({...form, discountPercent: event.target.value})} required={Boolean(form.couponCode)} /></label>
                  <label className="editor-description">Description<textarea value={form.description} onChange={(event) => setForm({...form, description: event.target.value})} required rows="3" maxLength={2000} /></label>
                  <label>Product image{editingId && <small className="field-note">Leave empty to keep the current image.</small>}<input id="admin-product-image" type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} required={!editingId} /></label>
                  <label>360° gallery images{editingId && <small className="field-note">Adding files replaces the existing gallery.</small>}<input id="admin-product-gallery" type="file" accept="image/*" multiple onChange={(event) => setGalleryImages(event.target.files ? Array.from(event.target.files) : [])} /><small className="field-note">Choose up to 8 additional angles.</small></label>
                </div>
                <button className="form-submit editor-submit" type="submit" disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Add product"} <span aria-hidden="true">↗</span></button>
              </form>

              <div className="admin-product-list">
                {products.map((product) => (
                  <article className="admin-product-row" key={product._id}>
                    <div className="admin-product-thumb">
                      {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span>SW</span>}
                    </div>
                    <div className="admin-product-name"><strong>{product.name}</strong><small>{product.categeory} · {Number(product.stock) > 0 ? `${Number(product.stock)} in stock` : "Out of stock"}</small></div>
                    <strong className="admin-product-price">{formatPrice(product.price)}</strong>
                    <div className="admin-row-actions">
                      <button type="button" className="admin-product-action admin-product-action-edit" onClick={() => editProduct(product)}>Edit</button>
                      {Number(product.stock) > 0 && (
                        <button
                          type="button"
                          className="admin-product-action admin-product-action-stock"
                          onClick={() => markProductOutOfStock(product)}
                          disabled={Boolean(updatingProduct)}
                        >
                          {updatingProduct === product._id ? "Updating..." : "Mark out of stock"}
                        </button>
                      )}
                      <button type="button" className="admin-product-action admin-product-action-remove" onClick={() => deleteProduct(product)}>Remove</button>
                    </div>
                  </article>
                ))}
                {!products.length && <p className="admin-empty">No products yet. Add your first product above.</p>}
              </div>
            </section>
          )}

          {tab === "orders" && (
            <section className="admin-section" id="admin-panel-orders" role="tabpanel" aria-labelledby="admin-tab-orders">
              <div className="admin-section-heading"><div><div className="eyebrow">WHAT’S GOING OUT</div><h2>Orders</h2></div></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Details</th></tr></thead>
                  <tbody>
                    {orders.map((order) => (
                      <React.Fragment key={order._id}>
                        <tr>
                          <td>#{order._id.slice(-8).toUpperCase()}<small>{new Date(order.createdAt).toLocaleDateString()}</small></td>
                          <td>{order.user?.name || "Customer"}<small>{order.user?.email}</small></td>
                          <td>{formatPrice(order.totalAmount)}</td>
                          <td><span className={`order-status status-${order.status}`}>{order.status}</span></td>
                          <td><span className={`payment-status payment-${order.paymentStatus || (order.paymentId ? "confirmed" : "pending")}`}>{order.paymentStatus || (order.paymentId ? "confirmed" : "pending")}</span></td>
                          <td>
                            <button
                              type="button"
                              className="admin-order-action"
                              aria-expanded={expandedOrderId === order._id}
                              aria-controls={`order-details-${order._id}`}
                              onClick={() => setExpandedOrderId((current) => current === order._id ? "" : order._id)}
                            >
                              {expandedOrderId === order._id ? "Hide details" : "View details"}
                            </button>
                          </td>
                        </tr>
                        {expandedOrderId === order._id && (
                          <tr className="admin-order-details-row" id={`order-details-${order._id}`}>
                            <td colSpan="6">
                              <div className="admin-order-details">
                                <section>
                                  <h3>Items</h3>
                                  <div className="admin-order-detail-items">
                                    {(order.items || []).map((item, index) => {
                                      const product = item.productId && typeof item.productId === "object" ? item.productId : null;
                                      return (
                                        <div className="admin-order-detail-line" key={`${item.productId?._id || item.productId}-${index}`}>
                                          <span>
                                            <strong>{product?.name || "ShopWorld product"}</strong>
                                            <small>{item.size ? `Size: ${item.size} · ` : ""}Qty {item.qty}</small>
                                          </span>
                                          <strong>{formatPrice(Number(item.price) * Number(item.qty))}</strong>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </section>
                                <dl className="admin-order-detail-meta">
                                  <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotalAmount)}</dd></div>
                                  {Number(order.couponDiscountAmount || (order.couponCode ? order.discountAmount : 0)) > 0 && (
                                    <div><dt>{order.couponCode ? `Coupon (${order.couponCode})` : "Coupon discount"}</dt><dd>−{formatPrice(order.couponDiscountAmount || order.discountAmount)}</dd></div>
                                  )}
                                  {Number(order.promotionDiscountAmount) > 0 && (
                                    <div><dt>Shop ₹3,000+ offer</dt><dd>−{formatPrice(order.promotionDiscountAmount)}</dd></div>
                                  )}
                                  <div><dt>Order total</dt><dd>{formatPrice(order.totalAmount)}</dd></div>
                                  <div><dt>Deliver to</dt><dd>{[order.address?.fullname, order.address?.street, order.address?.city, order.address?.postalcode, order.address?.country].filter(Boolean).join(", ") || "Address unavailable"}</dd></div>
                                  <div><dt>Payment ID</dt><dd>{order.paymentId || "Unavailable"}</dd></div>
                                  <div><dt>Payment mode</dt><dd>{order.paymentMode || "unknown"}</dd></div>
                                  <div><dt>Payment method</dt><dd>{order.paymentMethod === "cod" ? "Cash on Delivery" : "Razorpay"}</dd></div>
                                  <div><dt>Payment status</dt><dd>{order.paymentStatus || (order.paymentId ? "confirmed" : "pending")}</dd></div>
                                </dl>
                                <section className="admin-tracking-management">
                                  <h3>Tracking management</h3>
                                  <div className="admin-tracking-fields">
                                    <label>
                                      Next order stage
                                      <select
                                        aria-label={`Set status for order ${order._id}`}
                                        value={statusDrafts[order._id] || order.status}
                                        onChange={(event) => setStatusDrafts({...statusDrafts, [order._id]: event.target.value})}
                                      >
                                        {[order.status, ...(STATUS_TRANSITIONS[order.status] || [])].map((status) => (
                                          <option value={status} key={status}>{status.replace(/_/g, " ")}</option>
                                        ))}
                                      </select>
                                    </label>
                                    <label>
                                      Courier name
                                      <input
                                        value={trackingDrafts[order._id]?.courierName ?? order.courierName ?? ""}
                                        maxLength={100}
                                        onChange={(event) => setTrackingDrafts({...trackingDrafts, [order._id]: {...trackingDrafts[order._id], courierName: event.target.value}})}
                                      />
                                    </label>
                                    <label>
                                      Tracking number
                                      <input
                                        value={trackingDrafts[order._id]?.trackingNumber ?? order.trackingNumber ?? ""}
                                        maxLength={100}
                                        onChange={(event) => setTrackingDrafts({...trackingDrafts, [order._id]: {...trackingDrafts[order._id], trackingNumber: event.target.value}})}
                                      />
                                    </label>
                                    <label>
                                      Estimated delivery date
                                      <input
                                        type="date"
                                        value={trackingDrafts[order._id]?.estimatedDeliveryDate
                                          ?? (order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toISOString().slice(0, 10) : "")}
                                        onChange={(event) => setTrackingDrafts({...trackingDrafts, [order._id]: {...trackingDrafts[order._id], estimatedDeliveryDate: event.target.value}})}
                                      />
                                    </label>
                                    <label className="admin-tracking-message">
                                      Status update message
                                      <input
                                        value={trackingDrafts[order._id]?.message ?? ""}
                                        maxLength={500}
                                        placeholder="Optional customer-facing update"
                                        onChange={(event) => setTrackingDrafts({...trackingDrafts, [order._id]: {...trackingDrafts[order._id], message: event.target.value}})}
                                      />
                                    </label>
                                  </div>
                                  <button
                                    type="button"
                                    className="admin-order-action admin-order-action-save"
                                    disabled={updatingOrder === order._id || !hasTrackingChanges(order)}
                                    onClick={() => updateOrderStatus(order)}
                                  >
                                    {updatingOrder === order._id ? "Saving..." : "Save tracking update"}
                                  </button>
                                  <h3>Status history</h3>
                                  <ol className="admin-tracking-history">
                                    {(order.statusHistory || []).slice().reverse().map((entry, index) => (
                                      <li key={`${entry.updatedAt}-${index}`}>
                                        <strong>{entry.status.replace(/_/g, " ")}</strong>
                                        <span>{entry.message}</span>
                                        <time>{entry.updatedAt ? new Date(entry.updatedAt).toLocaleString() : "Time unavailable"}</time>
                                      </li>
                                    ))}
                                  </ol>
                                </section>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                    {!orders.length && <tr><td colSpan="6">No orders yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "customers" && (
            <section className="admin-section" id="admin-panel-customers" role="tabpanel" aria-labelledby="admin-tab-customers">
              <div className="admin-section-heading"><div><div className="eyebrow">PEOPLE WHO SHOP WITH YOU</div><h2>Customers</h2></div></div>
              <div className="customer-list">
                {customers.map((customer) => {
                  const accountStatus = customer.accountStatus || "active";
                  const isSelfOrAdmin = customer.role === "admin" || String(customer._id) === String(user._id);
                  const isPurchaseRestricted = Boolean(customer.purchaseRestricted) || accountStatus === "restricted";
                  const reasonValue = customerReasons[customer._id] ?? customer.restrictionReason ?? "";
                  const isBusy = updatingCustomer === customer._id;

                  const handleStatusUpdate = async (nextStatus, nextPurchaseRestricted) => {
                    setError("");
                    setNotice("");
                    const trimmedReason = reasonValue.trim();
                    if ((nextStatus === "suspended" || nextPurchaseRestricted) && !trimmedReason) {
                      setError("Enter a reason before suspending or restricting a customer.");
                      return;
                    }
                    setUpdatingCustomer(customer._id);
                    try {
                      const updated = await apiRequest(`/auth/users/${customer._id}/status`, {
                        method: "PUT",
                        token: user.token,
                        body: {
                          accountStatus: nextStatus,
                          purchaseRestricted: nextPurchaseRestricted,
                          reason: nextStatus === "active" ? "" : trimmedReason,
                        },
                      });
                      setCustomers((current) => current.map((item) => (item._id === updated._id ? updated : item)));
                      setCustomerReasons((current) => ({
                        ...current,
                        [customer._id]: updated.accountStatus === "active" ? "" : (updated.restrictionReason || ""),
                      }));
                      setNotice(`Updated ${updated.name}'s account status to ${updated.accountStatus}.`);
                    } catch (requestError) {
                      setError(requestError.message || "We couldn't update that customer's account status.");
                    } finally {
                      setUpdatingCustomer("");
                    }
                  };

                  return (
                    <div className="customer-row" key={customer._id}>
                      <span className="customer-avatar">{customer.name?.slice(0, 1).toUpperCase() || "S"}</span>
                      <div className="customer-identity">
                        <strong>{customer.name}</strong>
                        <span>{customer.email}</span>
                        {customer.restrictionReason && (
                          <p className="customer-restriction-reason">Reason: {customer.restrictionReason}</p>
                        )}
                      </div>
                      <div className="customer-status-cell">
                        <span className={`customer-status-badge status-${accountStatus}`}>{accountStatus}</span>
                        <small>{customer.role}</small>
                      </div>
                      <div className="customer-controls">
                        {isSelfOrAdmin ? (
                          <span className="customer-protected-note">Admin account</span>
                        ) : (
                          <>
                            <input
                              type="text"
                              className="customer-reason-input"
                              maxLength={300}
                              placeholder="Reason for suspension or restriction"
                              aria-label={`Restriction reason for ${customer.name}`}
                              value={reasonValue}
                              disabled={isBusy}
                              onChange={(event) => setCustomerReasons((current) => ({
                                ...current,
                                [customer._id]: event.target.value,
                              }))}
                            />
                            <div className="customer-action-buttons">
                              {accountStatus === "suspended" ? (
                                <button
                                  type="button"
                                  className="admin-order-action"
                                  disabled={isBusy}
                                  onClick={() => handleStatusUpdate("active", false)}
                                >
                                  {isBusy ? "Saving..." : "Activate"}
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="admin-order-action customer-suspend-btn"
                                    disabled={isBusy}
                                    onClick={() => handleStatusUpdate("suspended", isPurchaseRestricted)}
                                  >
                                    {isBusy ? "Saving..." : "Suspend"}
                                  </button>
                                  {isPurchaseRestricted ? (
                                    <button
                                      type="button"
                                      className="admin-order-action"
                                      disabled={isBusy}
                                      onClick={() => handleStatusUpdate("active", false)}
                                    >
                                      Restore Purchase
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="admin-order-action"
                                      disabled={isBusy}
                                      onClick={() => handleStatusUpdate("restricted", true)}
                                    >
                                      Restrict Purchase
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!customers.length && <p className="admin-empty">No customer accounts yet.</p>}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
};

export default Admin;

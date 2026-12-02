export const API_BASE_URL = (process.env.REACT_APP_API_URL || "https://backend-shopworld.onrender.com/api").replace(/\/+$/, "");

export const apiRequest = async (path, {signal, token, method = "GET", body, isFormData = false} = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isFormData) headers["Content-Type"] = "application/json";

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    signal,
    credentials: "include",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status})`);
  }

  return data;
};

export const getProducts = (signal) => apiRequest("/product", {signal});
export const getProduct = (id, signal) => apiRequest(`/product/${encodeURIComponent(id)}`, {signal});
export const searchProducts = (params, signal) => apiRequest(`/product/search?${params}`, {signal});
export const getProductCategories = (signal) => apiRequest("/product/categories", {signal});

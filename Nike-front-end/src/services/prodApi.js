// services/prodApi.js
import API_URL from "../../config/config.js";
import { handleResponse } from "./apiHelper.js";

const PRODUCT_URL = `${API_URL}/api/v1/products`;

// Lấy tất cả sản phẩm
// services/prodApi.js

export const getProducts = async ({ page = 1, limit = 12 } = {}) => {
  try {
    const params = new URLSearchParams({ page, limit }).toString();
    const res = await fetch(`${PRODUCT_URL}/?${params}`);
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    const data = await res.json();
    return data; // { results, total, page, totalPages }
  } catch (error) {
    console.error("Error fetching paginated products:", error);
    throw error;
  }
};


// Lấy sản phẩm theo ID
export const getProductById = async (id) => {
  const res = await fetch(`${PRODUCT_URL}/${id}`);
  return handleResponse(res);
};

// Lấy sản phẩm theo category
export const getProductsByCategory = async (category_id) => {
  const res = await fetch(`${PRODUCT_URL}/category/${category_id}`);
  if (res.status === 404) return [];
  return handleResponse(res);
};

export const searchProducts = async ({ q, minPrice, maxPrice, category, size, page, limit, all = false }) => {
  const params = new URLSearchParams();
  if (q) params.append("q", q);
  if (minPrice) params.append("minPrice", minPrice);
  if (maxPrice) params.append("maxPrice", maxPrice);
  if (category) params.append("category", category);
  if (size) params.append("size", size);

  if (!all) {
    if (page) params.append("page", page);
    if (limit) params.append("limit", limit);
  }

  const res = await fetch(`${PRODUCT_URL}/search?${params.toString()}`);
  return handleResponse(res);
};

export const searchProductNoPagination = async ({ query, minPrice, maxPrice, category, size }) => {
  const params = new URLSearchParams();
  if (query) params.append("q", query);
  if (minPrice) params.append("minPrice", minPrice);
  if (maxPrice) params.append("maxPrice", maxPrice);
  if (category) params.append("category", category);
  if (size) params.append("size", size);

  const res = await fetch(`${PRODUCT_URL}/search-navbar?${params.toString()}`);
  return handleResponse(res);
};

// Lấy danh sách nhãn size
export const getSizeLabels = async () => {
  const res = await fetch(`${PRODUCT_URL}/sizes/sizes-label`);
  return handleResponse(res);
};

const authHeaders = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

export const getProductsInventory = async (token) => {
  const res = await fetch(`${PRODUCT_URL}/inventory`, {
    headers: authHeaders(token),
  });
  return handleResponse(res);
};

export const createProduct = async (payload, token) => {
  const res = await fetch(`${PRODUCT_URL}/inventory`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

export const updateProduct = async (id, payload, token) => {
  const res = await fetch(`${PRODUCT_URL}/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

export const deleteProduct = async (id, token) => {
  const res = await fetch(`${PRODUCT_URL}/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return handleResponse(res);
};

export const uploadProductImages = async (productId, files, token) => {
  const formData = new FormData();
  files.forEach((file) => formData.append("images", file));
  const res = await fetch(`${PRODUCT_URL}/${productId}/images`, {
    method: "POST",
    headers: authHeaders(token),
    body: formData,
  });
  return handleResponse(res);
};

export const addProductSize = async (productId, sizeId, stockQuantity, token) => {
  const res = await fetch(`${PRODUCT_URL}/${productId}/sizes/${sizeId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ stock_quantity: Number(stockQuantity) }),
  });
  return handleResponse(res);
};

export const updateProductSize = async (productId, sizeId, stockQuantity, token) => {
  const res = await fetch(`${PRODUCT_URL}/${productId}/sizes/${sizeId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify({ stock_quantity: Number(stockQuantity) }),
  });
  return handleResponse(res);
};

export const deleteProductSize = async (sizeId, token) => {
  const res = await fetch(`${PRODUCT_URL}/sizes/${sizeId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return handleResponse(res);
};

// src/services/categoryApi.js
import API_URL from "../../config/config.js";
import { handleResponse } from "./apiHelper.js";

const CATEGORY_URL = `${API_URL}/api/v1/categories`;

// Lấy tất cả categories
export const getCategories = async () => {
  const res = await fetch(CATEGORY_URL, {
    method: "GET",
    cache: "no-store",
  });
  return handleResponse(res);
};

// Lấy category theo id
export const getCategoryById = async (cat_id) => {
  const res = await fetch(`${CATEGORY_URL}/${cat_id}`, {
    method: "GET",
  });
  return handleResponse(res);
};

const authHeaders = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

export const createCategory = async (payload, token) => {
  const res = await fetch(`${CATEGORY_URL}/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
};

export const deleteCategory = async (id, token) => {
  const res = await fetch(`${CATEGORY_URL}/remove/${id}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  if (!res.ok) return handleResponse(res);
  return null;
};

import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API,
  headers: {
    "Content-Type": "application/json",
  },
});

// Ingredients API
export const ingredientsApi = {
  getAll: (params) => api.get("/ingredients", { params }),
  getOne: (id) => api.get(`/ingredients/${id}`),
  create: (data) => api.post("/ingredients", data),
  update: (id, data) => api.put(`/ingredients/${id}`, data),
  delete: (id) => api.delete(`/ingredients/${id}`),
  getCategories: () => api.get("/ingredient-categories"),
};

// Incoming Goods API
export const incomingGoodsApi = {
  getAll: (params) => api.get("/incoming-goods", { params }),
  create: (data) => api.post("/incoming-goods", data),
  delete: (id) => api.delete(`/incoming-goods/${id}`),
};

// Products API
export const productsApi = {
  getAll: (params) => api.get("/products", { params }),
  getOne: (id) => api.get(`/products/${id}`),
  create: (data) => api.post("/products", data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  getCategories: () => api.get("/product-categories"),
};

// Sales API
export const salesApi = {
  getAll: (params) => api.get("/sales", { params }),
  create: (data) => api.post("/sales", data),
  delete: (id) => api.delete(`/sales/${id}`),
};

// Dashboard API
export const dashboardApi = {
  getStats: () => api.get("/dashboard/stats"),
  getKPI: () => api.get("/dashboard/kpi"),
};

// Categories API
export const categoriesApi = {
  get: (type) => api.get(`/categories/${type}`),
  create: (type, data) => api.post(`/categories/${type}`, data),
  delete: (type, name) => api.delete(`/categories/${type}/${encodeURIComponent(name)}`),
};

// Reports API
export const reportsApi = {
  getDaily: (date) => api.get("/reports/daily", { params: { date } }),
  getPeriod: (startDate, endDate) => api.get("/reports/period", { params: { start_date: startDate, end_date: endDate } }),
};

// Export API
export const exportApi = {
  ingredients: () => api.get("/export/ingredients"),
  products: () => api.get("/export/products"),
  sales: (startDate, endDate) => api.get("/export/sales", { params: { start_date: startDate, end_date: endDate } }),
};

// Import API
export const importApi = {
  ingredients: (data) => api.post("/import/ingredients", data),
};

// Utility
export const recalculateAll = () => api.post("/recalculate-all");

export default api;

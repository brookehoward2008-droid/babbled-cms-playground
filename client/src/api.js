const ROLE_KEY = "babbled-cms-role";

export function getStoredRole() {
  return localStorage.getItem(ROLE_KEY) || "admin";
}

export function setStoredRole(role) {
  localStorage.setItem(ROLE_KEY, role);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-CMS-Role", getStoredRole());
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "The studio could not save that change.");
  }
  return data;
}

export const api = {
  site: () => request("/api/site"),
  bootstrap: () => request("/api/bootstrap"),
  setLearning: (enabled) => request("/api/learning", { method: "PUT", body: JSON.stringify({ enabled }) }),
  setRole: (role) => request("/api/role", { method: "PUT", body: JSON.stringify({ role }) }),
  reset: () => request("/api/reset", { method: "POST", body: JSON.stringify({ confirm: "RESET" }) }),
  createPage: (body) => request("/api/pages", { method: "POST", body: JSON.stringify(body) }),
  updatePage: (id, body) => request(`/api/pages/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePage: (id) => request(`/api/pages/${id}`, { method: "DELETE" }),
  createPost: (body) => request("/api/posts", { method: "POST", body: JSON.stringify(body) }),
  updatePost: (id, body) => request(`/api/posts/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: "DELETE" }),
  uploadMedia: (form) => request("/api/media", { method: "POST", body: form }),
  updateMedia: (id, body) => request(`/api/media/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteMedia: (id) => request(`/api/media/${id}`, { method: "DELETE" }),
  saveMenu: (items) => request("/api/menu", { method: "PUT", body: JSON.stringify({ items }) }),
  addCategory: (name) => request("/api/categories", { method: "POST", body: JSON.stringify({ name }) }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: "DELETE" }),
  addTag: (name) => request("/api/tags", { method: "POST", body: JSON.stringify({ name }) }),
  deleteTag: (id) => request(`/api/tags/${id}`, { method: "DELETE" }),
  saveAppearance: (body) => request("/api/appearance", { method: "PUT", body: JSON.stringify(body) }),
  saveChildCss: (css) => request("/api/child-css", { method: "PUT", body: JSON.stringify({ css }) }),
  savePlugin: (id, body) => request(`/api/plugins/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  saveWidgets: (items) => request("/api/widgets", { method: "PUT", body: JSON.stringify({ items }) }),
  saveSeo: (body) => request("/api/seo", { method: "PUT", body: JSON.stringify(body) }),
  sendContact: (body) => request("/api/contact", { method: "POST", body: JSON.stringify(body) }),
};

export function pluginOn(site, id) {
  return Boolean(site?.plugins?.find((plugin) => plugin.id === id)?.enabled);
}

export function readingMinutes(blocks = []) {
  const words = blocks
    .map((block) => block.text || block.caption || "")
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

export function pagePath(slug) {
  if (!slug || slug === "home") return "/";
  return `/${slug}`;
}

import { localCms } from "./localCms.js";

const ROLE_KEY = "babbled-cms-role";

export function getStoredRole() {
  return localStorage.getItem(ROLE_KEY) || "admin";
}

export function setStoredRole(role) {
  localStorage.setItem(ROLE_KEY, role);
}

let backendPromise;

function wantsServer() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  const hashQuery = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?") + 1) : "";
  const hashParams = new URLSearchParams(hashQuery);
  return params.get("api") === "1" || hashParams.get("api") === "1";
}

async function hasBackend() {
  if (!backendPromise) {
    backendPromise = wantsServer()
      ? fetch("/api/health", { cache: "no-store" })
          .then(async (response) => {
            const type = response.headers.get("content-type") || "";
            if (!response.ok || !type.includes("application/json")) return false;
            const data = await response.json();
            return data?.ok === true;
          })
          .catch(() => false)
      : Promise.resolve(false);
  }
  return backendPromise;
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

async function call(serverCall, localCall) {
  if (await hasBackend()) return serverCall();
  return localCall();
}

export const api = {
  site: () => call(() => request("/api/site"), () => localCms.site()),
  bootstrap: () => call(() => request("/api/bootstrap"), () => localCms.bootstrap()),
  setLearning: (enabled) =>
    call(
      () => request("/api/learning", { method: "PUT", body: JSON.stringify({ enabled }) }),
      () => localCms.setLearning(enabled)
    ),
  setRole: (role) =>
    call(
      () => request("/api/role", { method: "PUT", body: JSON.stringify({ role }) }),
      () => localCms.setRole(role)
    ),
  reset: () =>
    call(
      () => request("/api/reset", { method: "POST", body: JSON.stringify({ confirm: "RESET" }) }),
      () => localCms.reset()
    ),
  createPage: (body) =>
    call(() => request("/api/pages", { method: "POST", body: JSON.stringify(body) }), () => localCms.createPage(body)),
  updatePage: (id, body) =>
    call(() => request(`/api/pages/${id}`, { method: "PUT", body: JSON.stringify(body) }), () => localCms.updatePage(id, body)),
  deletePage: (id) => call(() => request(`/api/pages/${id}`, { method: "DELETE" }), () => localCms.deletePage(id)),
  createPost: (body) =>
    call(() => request("/api/posts", { method: "POST", body: JSON.stringify(body) }), () => localCms.createPost(body)),
  updatePost: (id, body) =>
    call(() => request(`/api/posts/${id}`, { method: "PUT", body: JSON.stringify(body) }), () => localCms.updatePost(id, body)),
  deletePost: (id) => call(() => request(`/api/posts/${id}`, { method: "DELETE" }), () => localCms.deletePost(id)),
  uploadMedia: (form) => call(() => request("/api/media", { method: "POST", body: form }), () => localCms.uploadMedia(form)),
  updateMedia: (id, body) =>
    call(() => request(`/api/media/${id}`, { method: "PUT", body: JSON.stringify(body) }), () => localCms.updateMedia(id, body)),
  deleteMedia: (id) => call(() => request(`/api/media/${id}`, { method: "DELETE" }), () => localCms.deleteMedia(id)),
  saveMenu: (items) =>
    call(() => request("/api/menu", { method: "PUT", body: JSON.stringify({ items }) }), () => localCms.saveMenu(items)),
  addCategory: (name) =>
    call(() => request("/api/categories", { method: "POST", body: JSON.stringify({ name }) }), () => localCms.addCategory(name)),
  deleteCategory: (id) =>
    call(() => request(`/api/categories/${id}`, { method: "DELETE" }), () => localCms.deleteCategory(id)),
  addTag: (name) => call(() => request("/api/tags", { method: "POST", body: JSON.stringify({ name }) }), () => localCms.addTag(name)),
  deleteTag: (id) => call(() => request(`/api/tags/${id}`, { method: "DELETE" }), () => localCms.deleteTag(id)),
  saveAppearance: (body) =>
    call(() => request("/api/appearance", { method: "PUT", body: JSON.stringify(body) }), () => localCms.saveAppearance(body)),
  saveChildCss: (css) =>
    call(() => request("/api/child-css", { method: "PUT", body: JSON.stringify({ css }) }), () => localCms.saveChildCss(css)),
  savePlugin: (id, body) =>
    call(() => request(`/api/plugins/${id}`, { method: "PUT", body: JSON.stringify(body) }), () => localCms.savePlugin(id, body)),
  saveWidgets: (items) =>
    call(() => request("/api/widgets", { method: "PUT", body: JSON.stringify({ items }) }), () => localCms.saveWidgets(items)),
  saveSeo: (body) => call(() => request("/api/seo", { method: "PUT", body: JSON.stringify(body) }), () => localCms.saveSeo(body)),
  sendContact: (body) =>
    call(() => request("/api/contact", { method: "POST", body: JSON.stringify(body) }), () => localCms.sendContact(body)),
  subscribe: (body) => call(() => Promise.resolve({ ok: true }), () => localCms.subscribe(body)),
  exportBackup: () => call(() => request("/api/export"), () => localCms.exportBackup()),
  importBackup: (payload) =>
    call(() => request("/api/import", { method: "POST", body: JSON.stringify(payload) }), () => localCms.importBackup(payload)),
};

export function pluginOn(site, id) {
  return Boolean(site?.plugins?.find((plugin) => plugin.id === id)?.enabled);
}

export { readingMinutes, wordCount } from "./format.js";

export function pagePath(slug) {
  if (!slug || slug === "home") return "/";
  return `/${slug}`;
}

export function appHref(path = "/") {
  const route = path.startsWith("/") ? path : `/${path}`;
  return `${import.meta.env.BASE_URL}#${route}`;
}

export function previewHref(path = "/", xray = false) {
  const route = !path || path === "/" ? "/" : path.startsWith("/") ? path : `/${path}`;
  return `${import.meta.env.BASE_URL}#${route}?embed=1${xray ? "&xray=1" : ""}`;
}

import { createStarterState } from "./starterState.js";
import { THEME_DEFAULTS } from "./format.js";

const STATE_KEY = "babbled-cms-v1";
const ROLE_KEY = "babbled-cms-role";
const DB_NAME = "babbled-cms-media";
const STORE = "files";

const MISSIONS = [
  { id: "pages-posts", title: "Edit a Page, then publish a new Blog Post", why: "Pages stay put, like Home or About. Posts are dated journal entries.", flags: ["page_edited", "post_published"] },
  { id: "media-alt", title: "Add an image and give it Alt Text", why: "Alt text is a short sentence that describes the picture for someone who cannot see it.", flags: ["media_with_alt"] },
  { id: "menu", title: "Rearrange or add a link in the Navigation Menu", why: "The menu changes how visitors move around the site. It does not rewrite the words on a page.", flags: ["menu_changed"] },
  { id: "theme-css", title: "Switch Themes and add a Child Theme CSS override", why: "A theme sets layout and type. Child theme CSS adds extra style on top of that theme.", flags: ["theme_switched", "child_css_saved"] },
  { id: "plugins-widgets", title: "Turn a Plugin on or off and customize a Sidebar Widget", why: "A plugin can add the inquiry form. A widget is a small block in the sidebar.", flags: ["plugin_toggled", "widget_changed"] },
  { id: "seo-roles", title: "Update SEO text, then try a different User Role", why: "SEO is the title and description a search result can show. A role decides who can edit the studio.", flags: ["seo_updated", "role_switched"] },
];

const RULES = {
  admin: ["*"],
  editor: ["pages:write", "posts:write", "media:write", "menus:write", "taxonomies:write", "seo:content"],
  author: ["posts:write", "media:write"],
  visitor: [],
};

const objectUrls = new Map();

function nowIso() {
  return new Date().toISOString();
}

function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}

function currentRole() {
  const role = localStorage.getItem(ROLE_KEY) || "admin";
  return RULES[role] ? role : "admin";
}

function assertCan(permission) {
  const allowed = RULES[currentRole()] || [];
  if (!allowed.includes("*") && !allowed.includes(permission)) {
    throw new Error("This role cannot change that part of the studio.");
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbPut(id, blob) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbGet(id) {
  const db = await openDb();
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}

async function idbDelete(id) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbClear() {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function readState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function migrateState(state) {
  const starter = createStarterState();
  let changed = false;
  if (state.uiVersion !== 2 && state.uiVersion !== 3) {
    state.uiVersion = 2;
    state.learningGuides = false;
    changed = true;
  }
  if (state.uiVersion !== 3) {
    state.uiVersion = 3;
    state.appearance = { ...starter.appearance };
    state.seo = { ...starter.seo };
    state.pages = starter.pages.map((page) => ({ ...page, blocks: page.blocks.map((block) => ({ ...block })) }));
    state.posts = starter.posts.map((post) => ({ ...post, blocks: post.blocks.map((block) => ({ ...block, items: block.items ? [...block.items] : undefined })) }));
    state.projects = starter.projects.map((project) => ({ ...project }));
    const mediaIds = new Set((state.media || []).map((item) => item.id));
    state.media = (state.media || []).map((item) => {
      const seeded = starter.media.find((media) => media.id === item.id && media.storage === "starter");
      return seeded ? { ...item, alt: seeded.alt, caption: seeded.caption } : item;
    });
    for (const seeded of starter.media) {
      if (!mediaIds.has(seeded.id)) state.media.push({ ...seeded });
    }
    state.plugins = starter.plugins.map((plugin) => {
      const current = (state.plugins || []).find((item) => item.id === plugin.id);
      return { ...plugin, enabled: current ? current.enabled : plugin.enabled };
    });
    state.widgets = starter.widgets.map((widget) => {
      const current = (state.widgets || []).find((item) => item.id === widget.id);
      return current ? { ...widget, enabled: current.enabled } : widget;
    });
    changed = true;
  }
  state.appearance = { ...starter.appearance, ...(state.appearance || {}) };
  if (!state.appearance.typePairing) {
    Object.assign(state.appearance, THEME_DEFAULTS[state.appearance.theme] || THEME_DEFAULTS["editorial-print"]);
    changed = true;
  }
  state.menu = (state.menu || []).map((item) => ({ ...item, placement: item.placement || "header" }));
  const pluginIds = new Set((state.plugins || []).map((plugin) => plugin.id));
  for (const plugin of starter.plugins) {
    if (!pluginIds.has(plugin.id)) {
      state.plugins.push(plugin);
      changed = true;
    } else if (plugin.id === "contact-form") {
      const current = state.plugins.find((item) => item.id === "contact-form");
      if (current && current.name === "Contact Form") {
        current.name = "Inquiry Form";
        current.description = plugin.description;
        changed = true;
      }
    }
  }
  state.projects = (state.projects || []).map((project) => {
    const seeded = starter.projects.find((item) => item.id === project.id);
    return {
      ...project,
      slug: project.slug || seeded?.slug || slugify(project.title),
      detail: project.detail || seeded?.detail || project.summary,
    };
  });
  if (!Array.isArray(state.subscribers)) {
    state.subscribers = [];
    changed = true;
  }
  if (changed) writeState(state);
  return state;
}

function loadState() {
  const existing = readState();
  if (existing) return migrateState(existing);
  const starter = createStarterState();
  writeState(starter);
  return starter;
}

function save(state) {
  writeState(state);
  return state;
}

function flag(state, key) {
  state.missionFlags[key] = "1";
}

function missions(state) {
  return MISSIONS.map((mission) => {
    const steps = mission.flags.map((item) => ({ flag: item, done: Boolean(state.missionFlags[item]) }));
    return { ...mission, steps, done: steps.every((step) => step.done) };
  });
}

function uniqueSlug(items, slug, ignoreId = null) {
  const base = slugify(slug);
  let candidate = base;
  let n = 2;
  while (items.some((item) => item.slug === candidate && item.id !== ignoreId)) {
    candidate = `${base}-${n++}`;
  }
  return candidate;
}

async function mediaUrl(item) {
  if (item.storage === "starter") {
    const file = item.filename || item.originalName;
    return `${import.meta.env.BASE_URL}starter/${file}`;
  }
  if (objectUrls.has(item.id)) return objectUrls.get(item.id);
  const blob = await idbGet(item.id);
  if (!blob) return "";
  const url = URL.createObjectURL(blob);
  objectUrls.set(item.id, url);
  return url;
}

async function serializeMedia(item) {
  if (!item?.id) return null;
  return {
    id: item.id,
    filename: item.filename,
    originalName: item.originalName,
    mime: item.mime,
    width: item.width,
    height: item.height,
    size: item.size,
    alt: item.alt,
    caption: item.caption,
    url: await mediaUrl(item),
    createdAt: item.createdAt,
  };
}

function terms(state, post) {
  return {
    categories: state.categories.filter((item) => (post.categoryIds || []).includes(item.id)),
    tags: state.tags.filter((item) => (post.tagIds || []).includes(item.id)),
  };
}

async function serializePost(state, post) {
  const featured = post.featuredMediaId
    ? await serializeMedia(state.media.find((item) => item.id === post.featuredMediaId) || {})
    : null;
  return {
    ...post,
    featuredMedia: featured?.id ? featured : null,
    ...terms(state, post),
  };
}

async function mediaList(state) {
  return Promise.all(state.media.map(serializeMedia));
}

async function sitePayload() {
  const state = loadState();
  const media = await mediaList(state);
  const mediaById = Object.fromEntries(media.map((item) => [item.id, item]));
  const posts = await Promise.all(
    state.posts
      .filter((post) => post.status === "published")
      .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
      .map((post) => serializePost(state, post))
  );
  return {
    appearance: state.appearance,
    logo: state.appearance.logoMediaId ? mediaById[state.appearance.logoMediaId] || null : null,
    childCss: state.childCss,
    seo: state.seo,
    menu: [...state.menu].sort((a, b) => a.sortOrder - b.sortOrder),
    pages: state.pages.filter((page) => page.status === "published"),
    posts,
    media,
    mediaById,
    categories: state.categories,
    tags: state.tags,
    plugins: state.plugins,
    widgets: [...state.widgets].sort((a, b) => a.sortOrder - b.sortOrder),
    projects: state.projects,
  };
}

async function bootstrap() {
  const state = loadState();
  const media = (await mediaList(state)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id);
  const posts = await Promise.all(
    [...state.posts].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).map((post) => serializePost(state, post))
  );
  return {
    role: currentRole(),
    learningGuides: state.learningGuides === true,
    appearance: state.appearance,
    childCss: state.childCss,
    seo: state.seo,
    pages: [...state.pages].sort((a, b) => a.title.localeCompare(b.title)),
    posts,
    media,
    categories: state.categories,
    tags: state.tags,
    menu: [...state.menu].sort((a, b) => a.sortOrder - b.sortOrder),
    plugins: state.plugins,
    widgets: [...state.widgets].sort((a, b) => a.sortOrder - b.sortOrder),
    projects: state.projects,
    missions: missions(state),
    counts: {
      pages: state.pages.length,
      publishedPages: state.pages.filter((page) => page.status === "published").length,
      posts: state.posts.length,
      publishedPosts: state.posts.filter((post) => post.status === "published").length,
      media: state.media.length,
      pluginsOn: state.plugins.filter((plugin) => plugin.enabled).length,
      plugins: state.plugins.length,
    },
    messages: [...state.messages].sort((a, b) => b.id - a.id),
    subscribers: [...(state.subscribers || [])].sort((a, b) => b.id - a.id),
  };
}

async function readImageSize(file) {
  if (file.type === "image/svg+xml") {
    const text = await file.text();
    const width = Number(text.match(/\bwidth="(\d+(?:\.\d+)?)"/)?.[1] || 0) || null;
    const height = Number(text.match(/\bheight="(\d+(?:\.\d+)?)"/)?.[1] || 0) || null;
    return { width, height };
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read that image."));
      img.src = url;
    });
    return { width: image.naturalWidth || null, height: image.naturalHeight || null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const localCms = {
  site: sitePayload,
  bootstrap,

  async setLearning(enabled) {
    const state = loadState();
    state.learningGuides = Boolean(enabled);
    save(state);
    return { learningGuides: state.learningGuides };
  },

  async setRole(role) {
    const next = RULES[role] ? role : "admin";
    localStorage.setItem(ROLE_KEY, next);
    const state = loadState();
    state.role = next;
    flag(state, "role_switched");
    save(state);
    return { role: next, bootstrap: await bootstrap() };
  },

  async reset() {
    assertCan("*");
    for (const url of objectUrls.values()) URL.revokeObjectURL(url);
    objectUrls.clear();
    await idbClear();
    localStorage.removeItem(STATE_KEY);
    localStorage.setItem(ROLE_KEY, "admin");
    const starter = createStarterState();
    save(starter);
    return bootstrap();
  },

  async createPage(body) {
    assertCan("pages:write");
    const state = loadState();
    const stamp = nowIso();
    const page = {
      id: state.nextIds.page++,
      title: String(body?.title || "Untitled page").trim() || "Untitled page",
      slug: uniqueSlug(state.pages, body?.slug || body?.title || "untitled-page"),
      blocks: body?.blocks || [{ type: "paragraph", text: "" }],
      status: body?.status === "published" ? "published" : "draft",
      seoTitle: String(body?.seoTitle || ""),
      seoDescription: String(body?.seoDescription || ""),
      createdAt: stamp,
      updatedAt: stamp,
    };
    state.pages.push(page);
    flag(state, "page_edited");
    save(state);
    return page;
  },

  async updatePage(id, body) {
    assertCan("pages:write");
    const state = loadState();
    const page = state.pages.find((item) => item.id === Number(id));
    if (!page) throw new Error("Page not found.");
    page.title = String(body?.title ?? page.title).trim() || page.title;
    page.slug = uniqueSlug(state.pages, body?.slug || page.slug, page.id);
    page.blocks = body?.blocks ?? page.blocks;
    page.status = body?.status === "draft" ? "draft" : "published";
    page.seoTitle = String(body?.seoTitle ?? page.seoTitle);
    page.seoDescription = String(body?.seoDescription ?? page.seoDescription);
    page.updatedAt = nowIso();
    flag(state, "page_edited");
    if (body?.seoTitle || body?.seoDescription || body?.slug) flag(state, "seo_updated");
    save(state);
    return page;
  },

  async deletePage(id) {
    assertCan("pages:write");
    const state = loadState();
    state.pages = state.pages.filter((page) => page.id !== Number(id));
    save(state);
    return { ok: true };
  },

  async createPost(body) {
    assertCan("posts:write");
    const state = loadState();
    const stamp = nowIso();
    const status = body?.status === "published" ? "published" : "draft";
    const post = {
      id: state.nextIds.post++,
      title: String(body?.title || "Untitled post").trim() || "Untitled post",
      slug: uniqueSlug(state.posts, body?.slug || body?.title || "untitled-post"),
      excerpt: String(body?.excerpt || ""),
      blocks: body?.blocks || [{ type: "paragraph", text: "" }],
      status,
      publishedAt: status === "published" ? stamp : null,
      seoTitle: String(body?.seoTitle || ""),
      seoDescription: String(body?.seoDescription || ""),
      featuredMediaId: body?.featuredMediaId || null,
      authorName: "Brooke Howard",
      categoryIds: body?.categoryIds || [],
      tagIds: body?.tagIds || [],
      createdAt: stamp,
      updatedAt: stamp,
    };
    state.posts.push(post);
    if (status === "published") flag(state, "post_published");
    save(state);
    return serializePost(state, post);
  },

  async updatePost(id, body) {
    assertCan("posts:write");
    const state = loadState();
    const post = state.posts.find((item) => item.id === Number(id));
    if (!post) throw new Error("Post not found.");
    const wasPublished = post.status === "published";
    post.title = String(body?.title ?? post.title).trim() || post.title;
    post.slug = uniqueSlug(state.posts, body?.slug || post.slug, post.id);
    post.excerpt = String(body?.excerpt ?? post.excerpt);
    post.blocks = body?.blocks ?? post.blocks;
    post.status = body?.status === "published" ? "published" : "draft";
    post.publishedAt = post.status === "published" ? post.publishedAt || nowIso() : post.publishedAt;
    post.seoTitle = String(body?.seoTitle ?? post.seoTitle);
    post.seoDescription = String(body?.seoDescription ?? post.seoDescription);
    if (body?.featuredMediaId !== undefined) post.featuredMediaId = body.featuredMediaId;
    if (body?.categoryIds) post.categoryIds = body.categoryIds;
    if (body?.tagIds) post.tagIds = body.tagIds;
    post.updatedAt = nowIso();
    if (post.status === "published" && !wasPublished) flag(state, "post_published");
    if (post.id > 3 && post.status === "published") flag(state, "post_published");
    if (body?.seoTitle || body?.seoDescription || body?.slug) flag(state, "seo_updated");
    save(state);
    return serializePost(state, post);
  },

  async deletePost(id) {
    assertCan("posts:write");
    const state = loadState();
    state.posts = state.posts.filter((post) => post.id !== Number(id));
    save(state);
    return { ok: true };
  },

  async uploadMedia(form) {
    assertCan("media:write");
    const file = form.get("file");
    if (!file) throw new Error("Choose an image to upload.");
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
    if (!allowed.includes(file.type)) throw new Error("That image type is not accepted.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Please choose an image smaller than 8 MB.");
    const state = loadState();
    const id = state.nextIds.media++;
    const size = await readImageSize(file);
    await idbPut(id, file);
    const alt = String(form.get("alt") || "").trim();
    const item = {
      id,
      filename: file.name,
      originalName: file.name,
      mime: file.type,
      width: size.width,
      height: size.height,
      size: file.size,
      alt,
      caption: String(form.get("caption") || ""),
      storage: "idb",
      createdAt: nowIso(),
    };
    state.media.push(item);
    if (alt) flag(state, "media_with_alt");
    save(state);
    return serializeMedia(item);
  },

  async updateMedia(id, body) {
    assertCan("media:write");
    const state = loadState();
    const item = state.media.find((media) => media.id === Number(id));
    if (!item) throw new Error("Image not found.");
    item.alt = String(body?.alt ?? item.alt);
    item.caption = String(body?.caption ?? item.caption);
    if (item.alt.trim()) flag(state, "media_with_alt");
    save(state);
    return serializeMedia(item);
  },

  async deleteMedia(id) {
    assertCan("media:write");
    const state = loadState();
    const mediaId = Number(id);
    state.media = state.media.filter((item) => item.id !== mediaId);
    save(state);
    if (objectUrls.has(mediaId)) {
      URL.revokeObjectURL(objectUrls.get(mediaId));
      objectUrls.delete(mediaId);
    }
    await idbDelete(mediaId);
    return { ok: true };
  },

  async saveMenu(items) {
    assertCan("menus:write");
    const state = loadState();
    state.menu = (items || []).map((item, index) => ({
      id: state.nextIds.menu++,
      label: String(item.label || "Link").trim() || "Link",
      href: String(item.href || "/").trim() || "/",
      sortOrder: index + 1,
      placement: ["header", "footer", "both"].includes(item.placement) ? item.placement : "header",
    }));
    flag(state, "menu_changed");
    save(state);
    return state.menu;
  },

  async addCategory(name) {
    assertCan("taxonomies:write");
    const clean = String(name || "").trim();
    if (!clean) throw new Error("A category needs a name.");
    const state = loadState();
    const category = { id: state.nextIds.category++, name: clean, slug: uniqueSlug(state.categories, clean) };
    state.categories.push(category);
    save(state);
    return category;
  },

  async deleteCategory(id) {
    assertCan("taxonomies:write");
    const state = loadState();
    state.categories = state.categories.filter((item) => item.id !== Number(id));
    state.posts.forEach((post) => {
      post.categoryIds = (post.categoryIds || []).filter((categoryId) => categoryId !== Number(id));
    });
    save(state);
    return { ok: true };
  },

  async addTag(name) {
    assertCan("taxonomies:write");
    const clean = String(name || "").trim();
    if (!clean) throw new Error("A tag needs a name.");
    const state = loadState();
    const tag = { id: state.nextIds.tag++, name: clean, slug: uniqueSlug(state.tags, clean) };
    state.tags.push(tag);
    save(state);
    return tag;
  },

  async deleteTag(id) {
    assertCan("taxonomies:write");
    const state = loadState();
    state.tags = state.tags.filter((item) => item.id !== Number(id));
    state.posts.forEach((post) => {
      post.tagIds = (post.tagIds || []).filter((tagId) => tagId !== Number(id));
    });
    save(state);
    return { ok: true };
  },

  async saveAppearance(body) {
    assertCan("*");
    const state = loadState();
    if (body?.theme && body.theme !== state.appearance.theme) {
      flag(state, "theme_switched");
      state.appearance = { ...state.appearance, ...(THEME_DEFAULTS[body.theme] || {}), ...(body || {}) };
    } else {
      state.appearance = { ...state.appearance, ...(body || {}) };
    }
    save(state);
    return state.appearance;
  },

  async saveChildCss(css) {
    assertCan("*");
    const state = loadState();
    state.childCss = String(css ?? "").replace(/<\/style/gi, "");
    if (/[a-z-]+\s*:/.test(state.childCss)) flag(state, "child_css_saved");
    save(state);
    return { css: state.childCss };
  },

  async savePlugin(id, body) {
    assertCan("*");
    const state = loadState();
    const plugin = state.plugins.find((item) => item.id === id);
    if (!plugin) throw new Error("Plugin not found.");
    if (body?.enabled !== undefined) plugin.enabled = Boolean(body.enabled);
    if (body?.settings) plugin.settings = body.settings;
    flag(state, "plugin_toggled");
    save(state);
    return plugin;
  },

  async saveWidgets(items) {
    assertCan("*");
    const state = loadState();
    state.widgets = (items || []).map((item, index) => ({
      ...item,
      enabled: Boolean(item.enabled),
      sortOrder: index + 1,
      settings: item.settings || {},
    }));
    flag(state, "widget_changed");
    save(state);
    return state.widgets;
  },

  async saveSeo(body) {
    assertCan("*");
    const state = loadState();
    state.seo = { ...state.seo, ...(body || {}) };
    flag(state, "seo_updated");
    save(state);
    return state.seo;
  },

  async sendContact(body) {
    const state = loadState();
    const plugin = state.plugins.find((item) => item.id === "contact-form");
    if (!plugin?.enabled) throw new Error("The contact form is turned off.");
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const message = String(body?.message || "").trim();
    if (!name || !email || !message) throw new Error("Fill in every field on the form.");
    state.messages.push({
      id: state.nextIds.message++,
      name,
      email,
      message,
      createdAt: nowIso(),
    });
    save(state);
    return { ok: true };
  },

  async subscribe(body) {
    const state = loadState();
    const plugin = state.plugins.find((item) => item.id === "newsletter-capture");
    if (!plugin?.enabled) throw new Error("Newsletter capture is turned off.");
    const email = String(body?.email || "").trim();
    if (!email || !email.includes("@")) throw new Error("A valid email is needed.");
    if (!(state.subscribers || []).some((item) => item.email === email)) {
      state.subscribers = state.subscribers || [];
      state.nextIds.message = state.nextIds.message || 1;
      state.subscribers.push({ id: state.nextIds.message++, email, createdAt: nowIso() });
      save(state);
    }
    return { ok: true };
  },

  async exportBackup() {
    const state = loadState();
    const files = {};
    for (const item of state.media) {
      if (item.storage !== "idb") continue;
      const blob = await idbGet(item.id);
      if (!blob) continue;
      files[item.id] = await blobToDataUrl(blob);
    }
    return { kind: "babbled-cms-backup", exportedAt: nowIso(), state, files };
  },

  async importBackup(payload) {
    assertCan("*");
    const backup = typeof payload === "string" ? JSON.parse(payload) : payload;
    const state = backup?.state || backup;
    if (!state || state.version !== 1 || !Array.isArray(state.pages) || !Array.isArray(state.posts)) {
      throw new Error("That file is not a BaBBled studio backup.");
    }
    for (const url of objectUrls.values()) URL.revokeObjectURL(url);
    objectUrls.clear();
    await idbClear();
    const files = backup.files || {};
    for (const [id, dataUrl] of Object.entries(files)) {
      await idbPut(Number(id), dataUrlToBlob(dataUrl));
    }
    save(migrateState(state));
    return bootstrap();
  },
};

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, body] = String(dataUrl).split(",");
  const mime = header.match(/data:(.*?);/)?.[1] || "application/octet-stream";
  const binary = atob(body || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

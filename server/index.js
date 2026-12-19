import fs from "node:fs";
import path from "node:path";
import express from "express";
import multer from "multer";
import { imageSize } from "image-size";
import {
  db,
  ROOT,
  UPLOAD_DIR,
  initSchema,
  getMeta,
  setMeta,
  getJson,
  setJson,
  nowIso,
  slugify,
  parseBlocks,
  uniqueSlug,
} from "./db.js";
import { seedDatabase } from "./seed.js";
import { can, normalizeRole, requirePermission } from "./roles.js";
import { missionStatus, setFlag } from "./missions.js";

initSchema();
seedDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4173);
const CLIENT_DIST = fs.existsSync(path.join(ROOT, "dist", "index.html"))
  ? path.join(ROOT, "dist")
  : path.join(ROOT, "client", "dist");

app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80);
      cb(null, `${Date.now()}-${safe}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"].includes(file.mimetype);
    cb(ok ? null : new Error("Please upload a JPG, PNG, WebP, GIF, or SVG image."), ok);
  },
});

function mediaUrl(row) {
  return row ? `/uploads/${row.filename}` : null;
}

function serializeMedia(row) {
  if (!row) return null;
  return {
    id: row.id,
    filename: row.filename,
    originalName: row.original_name,
    mime: row.mime,
    width: row.width,
    height: row.height,
    size: row.size,
    alt: row.alt,
    caption: row.caption,
    url: mediaUrl(row),
    createdAt: row.created_at,
  };
}

function pagePayload(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    blocks: parseBlocks(row.blocks),
    status: row.status,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function postTaxonomy(postId) {
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug FROM categories c
       JOIN post_categories pc ON pc.category_id = c.id
       WHERE pc.post_id = ? ORDER BY c.name`
    )
    .all(postId);
  const tags = db
    .prepare(
      `SELECT t.id, t.name, t.slug FROM tags t
       JOIN post_tags pt ON pt.tag_id = t.id
       WHERE pt.post_id = ? ORDER BY t.name`
    )
    .all(postId);
  return { categories, tags };
}

function postPayload(row) {
  const featured = row.featured_media_id
    ? serializeMedia(db.prepare("SELECT * FROM media WHERE id = ?").get(row.featured_media_id))
    : null;
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    blocks: parseBlocks(row.blocks),
    status: row.status,
    publishedAt: row.published_at,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    featuredMediaId: row.featured_media_id,
    featuredMedia: featured,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...postTaxonomy(row.id),
  };
}

function setPostTerms(postId, categoryIds = [], tagIds = []) {
  db.prepare("DELETE FROM post_categories WHERE post_id = ?").run(postId);
  db.prepare("DELETE FROM post_tags WHERE post_id = ?").run(postId);
  const addCat = db.prepare("INSERT OR IGNORE INTO post_categories (post_id, category_id) VALUES (?, ?)");
  const addTag = db.prepare("INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)");
  for (const id of categoryIds) addCat.run(postId, Number(id));
  for (const id of tagIds) addTag.run(postId, Number(id));
}

function appearance() {
  return getJson("appearance", {});
}

function seoSettings() {
  return getJson("seo", {});
}

function sitePayload() {
  const media = db.prepare("SELECT * FROM media ORDER BY id").all().map(serializeMedia);
  const mediaById = Object.fromEntries(media.map((item) => [item.id, item]));
  const pages = db
    .prepare("SELECT * FROM pages WHERE status = 'published' ORDER BY title")
    .all()
    .map(pagePayload);
  const posts = db
    .prepare("SELECT * FROM posts WHERE status = 'published' ORDER BY published_at DESC")
    .all()
    .map(postPayload);
  const look = appearance();
  const logo = look.logoMediaId ? mediaById[look.logoMediaId] || null : null;
  return {
    appearance: look,
    logo,
    childCss: getMeta("child_css", ""),
    seo: seoSettings(),
    menu: db.prepare("SELECT id, label, href, sort_order AS sortOrder FROM menu_items ORDER BY sort_order, id").all(),
    pages,
    posts,
    media,
    mediaById,
    categories: db.prepare("SELECT id, name, slug FROM categories ORDER BY name").all(),
    tags: db.prepare("SELECT id, name, slug FROM tags ORDER BY name").all(),
    plugins: db.prepare("SELECT id, name, description, enabled, settings FROM plugins").all().map((row) => ({
      ...row,
      enabled: Boolean(row.enabled),
      settings: JSON.parse(row.settings || "{}"),
    })),
    widgets: db
      .prepare("SELECT id, name, enabled, sort_order AS sortOrder, settings FROM widgets ORDER BY sort_order, id")
      .all()
      .map((row) => ({
        ...row,
        enabled: Boolean(row.enabled),
        settings: JSON.parse(row.settings || "{}"),
      })),
    projects: db.prepare("SELECT id, title, category, summary, media_id AS mediaId, year FROM projects ORDER BY id").all(),
  };
}

function adminBootstrap(role) {
  return {
    role,
    learningGuides: getMeta("learning_guides", "1") === "1",
    appearance: appearance(),
    childCss: getMeta("child_css", ""),
    seo: seoSettings(),
    pages: db.prepare("SELECT * FROM pages ORDER BY title").all().map(pagePayload),
    posts: db.prepare("SELECT * FROM posts ORDER BY updated_at DESC").all().map(postPayload),
    media: db.prepare("SELECT * FROM media ORDER BY created_at DESC, id DESC").all().map(serializeMedia),
    categories: db.prepare("SELECT id, name, slug FROM categories ORDER BY name").all(),
    tags: db.prepare("SELECT id, name, slug FROM tags ORDER BY name").all(),
    menu: db.prepare("SELECT id, label, href, sort_order AS sortOrder FROM menu_items ORDER BY sort_order, id").all(),
    plugins: db.prepare("SELECT id, name, description, enabled, settings FROM plugins").all().map((row) => ({
      ...row,
      enabled: Boolean(row.enabled),
      settings: JSON.parse(row.settings || "{}"),
    })),
    widgets: db
      .prepare("SELECT id, name, enabled, sort_order AS sortOrder, settings FROM widgets ORDER BY sort_order, id")
      .all()
      .map((row) => ({
        ...row,
        enabled: Boolean(row.enabled),
        settings: JSON.parse(row.settings || "{}"),
      })),
    projects: db.prepare("SELECT id, title, category, summary, media_id AS mediaId, year FROM projects ORDER BY id").all(),
    missions: missionStatus(),
    counts: {
      pages: db.prepare("SELECT COUNT(*) AS count FROM pages").get().count,
      publishedPages: db.prepare("SELECT COUNT(*) AS count FROM pages WHERE status = 'published'").get().count,
      posts: db.prepare("SELECT COUNT(*) AS count FROM posts").get().count,
      publishedPosts: db.prepare("SELECT COUNT(*) AS count FROM posts WHERE status = 'published'").get().count,
      media: db.prepare("SELECT COUNT(*) AS count FROM media").get().count,
      pluginsOn: db.prepare("SELECT COUNT(*) AS count FROM plugins WHERE enabled = 1").get().count,
      plugins: db.prepare("SELECT COUNT(*) AS count FROM plugins").get().count,
    },
    messages: db.prepare("SELECT id, name, email, message, created_at AS createdAt FROM contact_messages ORDER BY id DESC").all(),
  };
}

function currentRole(req) {
  return normalizeRole(req.get("x-cms-role") || getMeta("role", "admin"));
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/site", (_req, res) => {
  res.json(sitePayload());
});

app.get("/api/bootstrap", (req, res) => {
  res.json(adminBootstrap(currentRole(req)));
});

app.post("/api/contact", (req, res) => {
  const plugin = db.prepare("SELECT enabled FROM plugins WHERE id = 'contact-form'").get();
  if (!plugin?.enabled) return res.status(400).json({ error: "The contact form is turned off." });
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim();
  const message = String(req.body?.message || "").trim();
  if (!name || !email || !message) return res.status(400).json({ error: "Name, email, and message are all needed." });
  db.prepare("INSERT INTO contact_messages (name, email, message, created_at) VALUES (?, ?, ?, ?)").run(
    name,
    email,
    message,
    nowIso()
  );
  res.json({ ok: true });
});

app.put("/api/learning", (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  setMeta("learning_guides", enabled ? "1" : "0");
  res.json({ learningGuides: enabled });
});

app.put("/api/role", (req, res) => {
  const role = normalizeRole(req.body?.role);
  setMeta("role", role);
  setFlag("role_switched");
  res.json({ role, bootstrap: adminBootstrap(role) });
});

app.post("/api/reset", requirePermission("*"), (req, res) => {
  if (req.body?.confirm !== "RESET") {
    return res.status(400).json({ error: "Reset needs a confirmation." });
  }
  seedDatabase({ reset: true });
  setMeta("role", "admin");
  res.json(adminBootstrap("admin"));
});

app.post("/api/pages", requirePermission("pages:write"), (req, res) => {
  const title = String(req.body?.title || "Untitled page").trim() || "Untitled page";
  const stamp = nowIso();
  const slug = uniqueSlug("pages", req.body?.slug || title);
  const info = db
    .prepare(
      `INSERT INTO pages (title, slug, blocks, status, seo_title, seo_description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      slug,
      JSON.stringify(req.body?.blocks || [{ type: "paragraph", text: "" }]),
      req.body?.status === "published" ? "published" : "draft",
      String(req.body?.seoTitle || ""),
      String(req.body?.seoDescription || ""),
      stamp,
      stamp
    );
  setFlag("page_edited");
  res.json(pagePayload(db.prepare("SELECT * FROM pages WHERE id = ?").get(info.lastInsertRowid)));
});

app.put("/api/pages/:id", requirePermission("pages:write"), (req, res) => {
  const existing = db.prepare("SELECT * FROM pages WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Page not found." });
  const title = String(req.body?.title ?? existing.title).trim() || existing.title;
  const slug = uniqueSlug("pages", req.body?.slug || existing.slug, existing.id);
  db.prepare(
    `UPDATE pages SET title = ?, slug = ?, blocks = ?, status = ?, seo_title = ?, seo_description = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title,
    slug,
    JSON.stringify(req.body?.blocks ?? parseBlocks(existing.blocks)),
    req.body?.status === "draft" ? "draft" : "published",
    String(req.body?.seoTitle ?? existing.seo_title),
    String(req.body?.seoDescription ?? existing.seo_description),
    nowIso(),
    existing.id
  );
  setFlag("page_edited");
  if (req.body?.seoTitle || req.body?.seoDescription || req.body?.slug) setFlag("seo_updated");
  res.json(pagePayload(db.prepare("SELECT * FROM pages WHERE id = ?").get(existing.id)));
});

app.delete("/api/pages/:id", requirePermission("pages:write"), (req, res) => {
  db.prepare("DELETE FROM pages WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.post("/api/posts", requirePermission("posts:write"), (req, res) => {
  const title = String(req.body?.title || "Untitled post").trim() || "Untitled post";
  const stamp = nowIso();
  const status = req.body?.status === "published" ? "published" : "draft";
  const slug = uniqueSlug("posts", req.body?.slug || title);
  const info = db
    .prepare(
      `INSERT INTO posts (title, slug, excerpt, blocks, status, published_at, seo_title, seo_description, featured_media_id, author_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      slug,
      String(req.body?.excerpt || ""),
      JSON.stringify(req.body?.blocks || [{ type: "paragraph", text: "" }]),
      status,
      status === "published" ? stamp : null,
      String(req.body?.seoTitle || ""),
      String(req.body?.seoDescription || ""),
      req.body?.featuredMediaId || null,
      "Brooke Howard",
      stamp,
      stamp
    );
  setPostTerms(info.lastInsertRowid, req.body?.categoryIds, req.body?.tagIds);
  if (status === "published") setFlag("post_published");
  res.json(postPayload(db.prepare("SELECT * FROM posts WHERE id = ?").get(info.lastInsertRowid)));
});

app.put("/api/posts/:id", requirePermission("posts:write"), (req, res) => {
  const existing = db.prepare("SELECT * FROM posts WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Post not found." });
  const status = req.body?.status === "published" ? "published" : "draft";
  const publishedAt =
    status === "published" ? existing.published_at || nowIso() : existing.published_at;
  db.prepare(
    `UPDATE posts SET title = ?, slug = ?, excerpt = ?, blocks = ?, status = ?, published_at = ?, seo_title = ?, seo_description = ?, featured_media_id = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    String(req.body?.title ?? existing.title).trim() || existing.title,
    uniqueSlug("posts", req.body?.slug || existing.slug, existing.id),
    String(req.body?.excerpt ?? existing.excerpt),
    JSON.stringify(req.body?.blocks ?? parseBlocks(existing.blocks)),
    status,
    publishedAt,
    String(req.body?.seoTitle ?? existing.seo_title),
    String(req.body?.seoDescription ?? existing.seo_description),
    req.body?.featuredMediaId === undefined ? existing.featured_media_id : req.body.featuredMediaId,
    nowIso(),
    existing.id
  );
  if (req.body?.categoryIds || req.body?.tagIds) {
    setPostTerms(existing.id, req.body?.categoryIds || [], req.body?.tagIds || []);
  }
  if (status === "published" && existing.status !== "published") setFlag("post_published");
  if (existing.id > 3 && status === "published") setFlag("post_published");
  if (req.body?.seoTitle || req.body?.seoDescription || req.body?.slug) setFlag("seo_updated");
  res.json(postPayload(db.prepare("SELECT * FROM posts WHERE id = ?").get(existing.id)));
});

app.delete("/api/posts/:id", requirePermission("posts:write"), (req, res) => {
  db.prepare("DELETE FROM posts WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.post("/api/media", requirePermission("media:write"), (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || "Upload failed." });
    if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });
    let width = null;
    let height = null;
    try {
      const size = imageSize(fs.readFileSync(req.file.path));
      width = size.width || null;
      height = size.height || null;
    } catch {
      width = null;
      height = null;
    }
    const alt = String(req.body?.alt || "").trim();
    const info = db
      .prepare(
        `INSERT INTO media (filename, original_name, mime, width, height, size, alt, caption, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.file.filename,
        req.file.originalname,
        req.file.mimetype,
        width,
        height,
        req.file.size,
        alt,
        String(req.body?.caption || ""),
        nowIso()
      );
    if (alt) setFlag("media_with_alt");
    res.json(serializeMedia(db.prepare("SELECT * FROM media WHERE id = ?").get(info.lastInsertRowid)));
  });
});

app.put("/api/media/:id", requirePermission("media:write"), (req, res) => {
  const existing = db.prepare("SELECT * FROM media WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Image not found." });
  const alt = String(req.body?.alt ?? existing.alt);
  db.prepare("UPDATE media SET alt = ?, caption = ? WHERE id = ?").run(
    alt,
    String(req.body?.caption ?? existing.caption),
    existing.id
  );
  if (alt.trim()) setFlag("media_with_alt");
  res.json(serializeMedia(db.prepare("SELECT * FROM media WHERE id = ?").get(existing.id)));
});

app.delete("/api/media/:id", requirePermission("media:write"), (req, res) => {
  const existing = db.prepare("SELECT * FROM media WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Image not found." });
  db.prepare("DELETE FROM media WHERE id = ?").run(existing.id);
  fs.rmSync(path.join(UPLOAD_DIR, existing.filename), { force: true });
  res.json({ ok: true });
});

app.put("/api/menu", requirePermission("menus:write"), (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const replace = db.transaction(() => {
    db.prepare("DELETE FROM menu_items").run();
    const insert = db.prepare("INSERT INTO menu_items (label, href, sort_order) VALUES (?, ?, ?)");
    items.forEach((item, index) => {
      insert.run(String(item.label || "Link").trim() || "Link", String(item.href || "/").trim() || "/", index + 1);
    });
  });
  replace();
  setFlag("menu_changed");
  res.json(db.prepare("SELECT id, label, href, sort_order AS sortOrder FROM menu_items ORDER BY sort_order, id").all());
});

app.post("/api/categories", requirePermission("taxonomies:write"), (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "A category needs a name." });
  const info = db.prepare("INSERT INTO categories (name, slug) VALUES (?, ?)").run(name, uniqueSlug("categories", name));
  res.json(db.prepare("SELECT id, name, slug FROM categories WHERE id = ?").get(info.lastInsertRowid));
});

app.delete("/api/categories/:id", requirePermission("taxonomies:write"), (req, res) => {
  db.prepare("DELETE FROM categories WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.post("/api/tags", requirePermission("taxonomies:write"), (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "A tag needs a name." });
  const info = db.prepare("INSERT INTO tags (name, slug) VALUES (?, ?)").run(name, uniqueSlug("tags", name));
  res.json(db.prepare("SELECT id, name, slug FROM tags WHERE id = ?").get(info.lastInsertRowid));
});

app.delete("/api/tags/:id", requirePermission("taxonomies:write"), (req, res) => {
  db.prepare("DELETE FROM tags WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.put("/api/appearance", requirePermission("*"), (req, res) => {
  const current = appearance();
  const next = { ...current, ...(req.body || {}) };
  if (req.body?.theme && req.body.theme !== current.theme) setFlag("theme_switched");
  setJson("appearance", next);
  res.json(next);
});

app.put("/api/child-css", requirePermission("*"), (req, res) => {
  const css = String(req.body?.css ?? "").replace(/<\/style/gi, "");
  setMeta("child_css", css);
  if (css.trim() && !css.trim().startsWith("/* Child theme CSS lives here.")) setFlag("child_css_saved");
  if (/[a-z-]+\s*:/.test(css)) setFlag("child_css_saved");
  res.json({ css });
});

app.put("/api/plugins/:id", requirePermission("*"), (req, res) => {
  const existing = db.prepare("SELECT * FROM plugins WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Plugin not found." });
  const enabled = req.body?.enabled === undefined ? existing.enabled : req.body.enabled ? 1 : 0;
  const settings = req.body?.settings ? JSON.stringify(req.body.settings) : existing.settings;
  db.prepare("UPDATE plugins SET enabled = ?, settings = ? WHERE id = ?").run(enabled, settings, existing.id);
  setFlag("plugin_toggled");
  const row = db.prepare("SELECT id, name, description, enabled, settings FROM plugins WHERE id = ?").get(existing.id);
  res.json({ ...row, enabled: Boolean(row.enabled), settings: JSON.parse(row.settings || "{}") });
});

app.put("/api/widgets", requirePermission("*"), (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const update = db.prepare("UPDATE widgets SET enabled = ?, sort_order = ?, settings = ? WHERE id = ?");
  const save = db.transaction(() => {
    items.forEach((item, index) => {
      update.run(item.enabled ? 1 : 0, index + 1, JSON.stringify(item.settings || {}), item.id);
    });
  });
  save();
  setFlag("widget_changed");
  res.json(
    db
      .prepare("SELECT id, name, enabled, sort_order AS sortOrder, settings FROM widgets ORDER BY sort_order, id")
      .all()
      .map((row) => ({
        ...row,
        enabled: Boolean(row.enabled),
        settings: JSON.parse(row.settings || "{}"),
      }))
  );
});

app.put("/api/seo", requirePermission("*"), (req, res) => {
  const next = { ...seoSettings(), ...(req.body || {}) };
  setJson("seo", next);
  setFlag("seo_updated");
  res.json(next);
});

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || "Something went wrong." });
});

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
    res.sendFile(path.join(CLIENT_DIST, "index.html"));
  });
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`BaBBled CMS running at http://127.0.0.1:${PORT}`);
});

export { can };

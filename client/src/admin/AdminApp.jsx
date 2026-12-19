import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, appHref, getStoredRole, pagePath, previewHref, setStoredRole } from "../api.js";
import BlockEditor from "./BlockEditor.jsx";

const NAV = [
  { to: "/admin", label: "Overview", tone: "plain", end: true },
  { to: "/admin/how-it-works", label: "How It Works", tone: "plain" },
  { to: "/admin/pages", label: "Pages", tone: "content" },
  { to: "/admin/posts", label: "Blog Posts", tone: "content" },
  { to: "/admin/media", label: "Media Library", tone: "content" },
  { to: "/admin/menus", label: "Menus & Tags", tone: "structure" },
  { to: "/admin/appearance", label: "Appearance", tone: "design" },
  { to: "/admin/plugins", label: "Plugins & Widgets", tone: "extras" },
  { to: "/admin/seo", label: "SEO & Roles", tone: "settings" },
];

const ROLE_COPY = {
  admin: "Admin can change everything: words, pictures, menus, themes, plugins, and settings.",
  editor: "Editor can change pages, posts, pictures, menus, and categories. Themes, plugins, and studio settings stay locked.",
  author: "Author can write and publish blog posts and upload pictures. Pages and the rest of the studio stay locked.",
  visitor: "Visitor can look at the live website. The CMS tools stay hidden, the way a client or reader would see the studio.",
};

const CSS_SNIPPETS = [
  {
    label: "Custom accent color",
    css: "\n/* Try this: change the studio accent */\n.site { --accent: #0f766e; }\n.site-button, .contact-form button { background: #0f766e; }\n",
  },
  {
    label: "Rounded cards",
    css: "\n/* Try this: soften the project cards */\n.project-card, .widget, .callout { border-radius: 22px; }\n",
  },
  {
    label: "Serif headings",
    css: "\n/* Try this: give headings a bookish serif */\n.site h1, .site h2, .site .brand strong { font-family: \"Fraunces\", Georgia, serif; }\n",
  },
  {
    label: "Mobile tweak",
    css: "\n/* Try this: give small screens a little more air */\n@media (max-width: 640px) {\n  .site-main { padding: 0.4rem; }\n  .site-nav { gap: 0.6rem; }\n}\n",
  },
];

function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}

function can(role, area) {
  if (role === "admin") return true;
  if (role === "editor") return ["pages", "posts", "media", "menus", "content-seo"].includes(area);
  if (role === "author") return ["posts", "media"].includes(area);
  return false;
}

function Eli5({ show, tone = "content", title, children }) {
  if (!show) return null;
  return (
    <div className={`eli5 ${tone}`}>
      <strong>{title}</strong>
      <div>{children}</div>
    </div>
  );
}

function Locked({ role, need }) {
  return (
    <div className="locked">
      You are looking as <strong>{role}</strong>. {need} Switch back to Admin in the top bar when you want the full studio again.
    </div>
  );
}

export default function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewOpen, setPreviewOpen] = useState(() => (typeof window === "undefined" ? true : window.innerWidth >= 980));
  const [navOpen, setNavOpen] = useState(false);
  const [xray, setXray] = useState(false);
  const [device, setDevice] = useState("desktop");
  const [previewPath, setPreviewPath] = useState("/");
  const [xrayCard, setXrayCard] = useState(null);
  const [missionsOpen, setMissionsOpen] = useState(true);
  const iframeRef = useRef(null);
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(640);

  const role = data?.role || getStoredRole();
  const guides = data?.learningGuides !== false;

  async function refresh() {
    const boot = await api.bootstrap();
    setData(boot);
    return boot;
  }

  useEffect(() => {
    refresh().catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    function onMessage(event) {
      if (event.data?.type === "xray-select") setXrayCard(event.data);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({ type: "cms-preview", xray, reload: true, path: previewPath }, "*");
  }, [xray, previewPath, data]);

  async function run(action, success) {
    try {
      setError("");
      await action();
      await refresh();
      if (success) setNotice(success);
    } catch (err) {
      setError(err.message);
    }
  }

  const path = location.pathname.replace(/\/$/, "") || "/admin";
  const section = path.split("/")[2] || "overview";

  const deviceWidth = device === "mobile" ? 390 : device === "tablet" ? 768 : 1280;
  const previewScale = Math.min(1, Math.max(0.28, (stageWidth - 32) / deviceWidth));

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const update = () => setStageWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [previewOpen]);

  if (!data) {
    return <p className="site-loading">{error || "Opening the CMS…"}</p>;
  }

  if (role === "visitor") {
    return (
      <div className="visitor-screen">
        <div className="visitor-card stack">
          <h1>Visitor view</h1>
          <p>{ROLE_COPY.visitor}</p>
          <p>The live website is still open. The editing rooms are closed.</p>
          <div className="toolbar">
            <Link className="btn primary" to="/">
              View the live site
            </Link>
            <RoleSwitch
              role={role}
              onChange={async (next) => {
                setStoredRole(next);
                await api.setRole(next);
                await refresh();
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`cms ${navOpen ? "nav-open" : ""}`}>
      {navOpen && <button type="button" className="nav-backdrop" aria-label="Close menu" onClick={() => setNavOpen(false)} />}
      <aside className={`cms-sidebar ${navOpen ? "is-open" : ""}`}>
        <div className="cms-mark">
          <strong>BaBBled CMS</strong>
          <span>GRAPH 242 practice studio</span>
        </div>
        <nav className="cms-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `${isActive ? "active" : ""} nav-${item.tone}`}
              onClick={() => setNavOpen(false)}
            >
              {item.label}
              <span className="dot" />
            </NavLink>
          ))}
        </nav>
        <div className="color-key">
          <span className="chip chip-content">Blue · Content</span>
          <span className="chip chip-design">Purple · Design</span>
          <span className="chip chip-structure">Teal · Structure</span>
          <span className="chip chip-extras">Amber · Extras</span>
          <span className="chip chip-settings">Green · Settings</span>
        </div>
      </aside>

      <div className="cms-main">
        <header className="cms-top">
          <button type="button" className="btn nav-toggle" onClick={() => setNavOpen((value) => !value)}>
            {navOpen ? "Close menu" : "Menu"}
          </button>
          <div className="learning-control">
            <strong>Learning guides</strong>
            <label className="toggle">
              <input
                type="checkbox"
                checked={guides}
                onChange={(event) => run(() => api.setLearning(event.target.checked))}
              />
              {guides ? "On" : "Off"}
            </label>
          </div>
          <div className="cms-top-actions">
            <RoleSwitch
              role={role}
              onChange={async (next) => {
                setStoredRole(next);
                await api.setRole(next);
                await refresh();
              }}
            />
            <button type="button" className="btn" onClick={() => setPreviewOpen((value) => !value)}>
              {previewOpen ? "Hide preview" : "Live preview"}
            </button>
            <a className="btn" href={appHref("/")} target="_blank" rel="noreferrer">
              Open live site
            </a>
          </div>
        </header>

        <div className={`cms-body ${previewOpen ? "with-preview" : ""}`}>
          <div className="cms-panel">
            {error && <div className="locked">{error}</div>}
            {notice && <p className="lede">{notice}</p>}
            {section === "overview" || path === "/admin" ? (
              <Overview data={data} guides={guides} missionsOpen={missionsOpen} setMissionsOpen={setMissionsOpen} run={run} role={role} />
            ) : null}
            {section === "how-it-works" && <HowItWorks data={data} guides={guides} navigate={navigate} />}
            {section === "pages" && <PagesView data={data} guides={guides} role={role} run={run} onPreview={setPreviewPath} />}
            {section === "posts" && <PostsView data={data} guides={guides} role={role} run={run} onPreview={setPreviewPath} />}
            {section === "media" && <MediaView data={data} guides={guides} role={role} run={run} />}
            {section === "menus" && <MenusView data={data} guides={guides} role={role} run={run} />}
            {section === "appearance" && <AppearanceView data={data} guides={guides} role={role} run={run} />}
            {section === "plugins" && <PluginsView data={data} guides={guides} role={role} run={run} />}
            {section === "seo" && <SeoView data={data} guides={guides} role={role} run={run} refresh={refresh} />}
          </div>

          {previewOpen && (
            <aside className="preview-pane">
              <div className="preview-toolbar">
                <select value={previewPath} onChange={(event) => setPreviewPath(event.target.value)}>
                  <option value="/">Home</option>
                  <option value="/portfolio">Portfolio</option>
                  <option value="/journal">Journal</option>
                  <option value="/about">About</option>
                  <option value="/contact">Contact</option>
                  {data.posts
                    .filter((post) => post.status === "published")
                    .map((post) => (
                      <option key={post.id} value={`/journal/${post.slug}`}>
                        Post: {post.title}
                      </option>
                    ))}
                </select>
                <button type="button" className="btn" onClick={() => setDevice("desktop")}>
                  Desktop
                </button>
                <button type="button" className="btn" onClick={() => setDevice("tablet")}>
                  Tablet
                </button>
                <button type="button" className="btn" onClick={() => setDevice("mobile")}>
                  Mobile
                </button>
                <label className="toggle">
                  <input type="checkbox" checked={xray} onChange={(event) => setXray(event.target.checked)} />
                  X-Ray Mode
                </label>
              </div>
              {guides && (
                <p className="lede" style={{ margin: "0.6rem 0.8rem" }}>
                  The preview is a real window onto the website. Desktop, Tablet, and Mobile change the window width, so the theme’s media queries can rearrange the page.
                </p>
              )}
              <p className="preview-meta">
                Showing a {device} window at {deviceWidth}px
                {previewScale < 0.99 ? `, scaled to ${Math.round(previewScale * 100)}% so it fits this panel` : ""}.
              </p>
              {xray && xrayCard && (
                <div className="xray-card">
                  <span className={`badge badge-${xrayCard.color}`}>{xrayCard.label}</span>
                  {guides && <p>{xrayCard.text}</p>}
                  <button type="button" className="btn primary" onClick={() => navigate(xrayCard.jump)}>
                    Open that editor
                  </button>
                </div>
              )}
              {xray && !xrayCard && guides && (
                <div className="xray-card">
                  <p>Click a colored tag on the preview. The note will explain what controls that part of the page.</p>
                </div>
              )}
              <div className="preview-stage" ref={stageRef}>
                <div
                  className="preview-scaler"
                  style={{
                    width: deviceWidth * previewScale,
                    height: Math.max(520, (window.innerHeight - 280) ),
                  }}
                >
                  <iframe
                    ref={iframeRef}
                    title="Live site preview"
                    className="preview-frame"
                    style={{
                      width: deviceWidth,
                      height: Math.max(520, window.innerHeight - 280) / previewScale,
                      transform: `scale(${previewScale})`,
                    }}
                    src={previewHref(previewPath, xray)}
                  />
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

function RoleSwitch({ role, onChange }) {
  return (
    <label className="toggle">
      Role
      <select value={role} onChange={(event) => onChange(event.target.value)}>
        <option value="admin">Admin</option>
        <option value="editor">Editor</option>
        <option value="author">Author</option>
        <option value="visitor">Visitor</option>
      </select>
    </label>
  );
}

function Overview({ data, guides, missionsOpen, setMissionsOpen, run, role }) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="stack">
      <h1>Studio overview</h1>
      <p className="lede">A quiet dashboard for BaBBled LLC. Experiment freely. The starter studio can always come back.</p>
      <Eli5 show={guides} title="What is a CMS?">
        A CMS is a Content Management System. It is the back room of a website. You change words, pictures, and settings here, and the live site updates without rewriting the whole website by hand.
      </Eli5>
      <div className="color-key">
        <span className="chip chip-content">Blue · Content</span>
        <span className="chip chip-design">Purple · Design</span>
        <span className="chip chip-structure">Teal · Structure</span>
        <span className="chip chip-extras">Amber · Extras</span>
        <span className="chip chip-settings">Green · Settings</span>
      </div>
      <div className="card-grid">
        <div className="stat-card"><span className="badge badge-content">Pages</span><strong>{data.counts.pages}</strong></div>
        <div className="stat-card"><span className="badge badge-content">Posts</span><strong>{data.counts.posts}</strong></div>
        <div className="stat-card"><span className="badge badge-content">Media</span><strong>{data.counts.media}</strong></div>
        <div className="stat-card"><span className="badge badge-design">Theme</span><strong style={{ fontSize: "1.1rem" }}>{themeName(data.appearance.theme)}</strong></div>
        <div className="stat-card"><span className="badge badge-extras">Plugins on</span><strong>{data.counts.pluginsOn}</strong></div>
      </div>

      <section className="plain-card">
        <header className="toolbar" style={{ justifyContent: "space-between" }}>
          <h2>Hands-on mini-missions</h2>
          <button type="button" className="btn" onClick={() => setMissionsOpen((value) => !value)}>
            {missionsOpen ? "Collapse" : "Open checklist"}
          </button>
        </header>
        {missionsOpen && (
          <div className="mission-list">
            {data.missions.map((mission, index) => (
              <article className={`mission ${mission.done ? "done" : ""}`} key={mission.id}>
                <header>
                  <strong>
                    {index + 1}. {mission.title}
                  </strong>
                  <span className={`badge ${mission.done ? "badge-settings" : "badge-content"}`}>
                    {mission.done ? "Done" : "To try"}
                  </span>
                </header>
                {guides && <p>{mission.why}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="plain-card stack">
        <h2>Contact form test notes</h2>
        <p>When the Contact Form plugin is on, messages sent from the Contact page are saved in this browser and listed here.</p>
        {(data.messages || []).length === 0 ? (
          <p className="lede">No test submissions yet.</p>
        ) : (
          <div className="stack">
            {data.messages.map((message) => (
              <article className="plain-card" key={message.id}>
                <strong>{message.name}</strong>
                <p className="lede">{message.email}</p>
                <p>{message.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="plain-card stack">
        <h2>Reset to starter demo</h2>
        <p>This puts pages, posts, pictures, theme, and plugins back to the classroom starter set.</p>
        {role !== "admin" && <Locked role={role} need="Only Admin can reset the studio." />}
        {!confirmReset ? (
          <button type="button" className="btn danger" disabled={role !== "admin"} onClick={() => setConfirmReset(true)}>
            Reset to Starter Demo
          </button>
        ) : (
          <div className="toolbar">
            <button
              type="button"
              className="btn danger"
              onClick={() =>
                run(async () => {
                  await api.reset();
                  setStoredRole("admin");
                  setConfirmReset(false);
                }, "The starter studio is back.")
              }
            >
              Yes, reset everything
            </button>
            <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
              Keep my changes
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function themeName(id) {
  return { "editorial-print": "Editorial Print", "swiss-grid": "Swiss Grid", "warm-studio": "Warm Studio" }[id] || id;
}

function HowItWorks({ data, guides, navigate }) {
  const [open, setOpen] = useState("content");
  const cards = {
    content: {
      title: "Database · Content",
      body: `${data.counts.publishedPages} published pages, ${data.counts.publishedPosts} published posts, and ${data.counts.media} pictures live in the database. This is the stuff the studio is saying.`,
      jump: "/admin/pages",
    },
    design: {
      title: "Theme & Child CSS · Design",
      body: `The active theme is ${themeName(data.appearance.theme)}. The theme is the outfit. Child Theme CSS is a small extra layer of style on top.`,
      jump: "/admin/appearance",
    },
    structure: {
      title: "Menus · Structure",
      body: `The main menu currently has ${data.menu.length} links. Menus tell visitors how to walk from room to room.`,
      jump: "/admin/menus",
    },
    extras: {
      title: "Plugins · Extras",
      body: `${data.counts.pluginsOn} of ${data.counts.plugins} plugins are on. Plugins add extras such as a contact form or share buttons.`,
      jump: "/admin/plugins",
    },
  };
  return (
    <div className="stack">
      <h1>How a CMS works</h1>
      <Eli5 show={guides} title="The simple picture">
        The website you see is a recipe. The database holds the ingredients. The theme decides how they look. The menu decides the order of the rooms. Plugins sprinkle on extras.
      </Eli5>
      <div className="flow">
        <button type="button" className="flow-card flow-content" onClick={() => setOpen("content")}>
          Content
          <small>{data.counts.pages} pages · {data.counts.posts} posts · {data.counts.media} images</small>
        </button>
        <button type="button" className="flow-card flow-design" onClick={() => setOpen("design")}>
          Design
          <small>{themeName(data.appearance.theme)}</small>
        </button>
        <button type="button" className="flow-card flow-structure" onClick={() => setOpen("structure")}>
          Structure
          <small>{data.menu.length} menu links</small>
        </button>
        <button type="button" className="flow-card flow-extras" onClick={() => setOpen("extras")}>
          Extras
          <small>{data.counts.pluginsOn} plugins on</small>
        </button>
        <div className="flow-result">
          <strong>Live website</strong>
          <p>BaBBled LLC is built when these four parts are combined. Change one part, and the live preview changes with it.</p>
        </div>
      </div>
      <div className="plain-card">
        <h2>{cards[open].title}</h2>
        <p>{cards[open].body}</p>
        <button type="button" className="btn primary" onClick={() => navigate(cards[open].jump)}>
          Open that editor
        </button>
      </div>
    </div>
  );
}

function PagesView({ data, guides, role, run, onPreview }) {
  const writable = can(role, "pages");
  const [selectedId, setSelectedId] = useState(data.pages[0]?.id || null);
  const selected = data.pages.find((page) => page.id === selectedId) || data.pages[0];
  const [draft, setDraft] = useState(selected || null);
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    setDraft(selected ? { ...selected, blocks: selected.blocks.map((block) => ({ ...block })) } : null);
    setSlugTouched(false);
    if (selected && onPreview) onPreview(pagePath(selected.slug));
  }, [selectedId, data.pages]);

  return (
    <div className="stack">
      <h1>Pages</h1>
      <Eli5 show={guides} title="Pages are the standing rooms">
        A Page is a lasting room, like Home, Portfolio, About, or Contact. It does not get a “newest first” date the way a blog post does. If you fix a typo on About, the address stays About.
      </Eli5>
      {guides && (
        <div className="split-2">
          <div className="plain-card">
            <span className="badge badge-content">Page</span>
            <p>Static. Lives in the menu. Good for Home, About, Contact, Portfolio.</p>
          </div>
          <div className="plain-card">
            <span className="badge badge-content">Post</span>
            <p>Dated. Lives in the journal. Good for a studio note, a how-to, or a news item.</p>
          </div>
        </div>
      )}
      {!writable && <Locked role={role} need="This role can look at pages, but cannot rewrite them." />}
      <div className="toolbar">
        <button
          type="button"
          className="btn primary"
          disabled={!writable}
          onClick={() =>
            run(async () => {
              const page = await api.createPage({ title: "New page", status: "draft", blocks: [{ type: "paragraph", text: "" }] });
              setSelectedId(page.id);
            }, "A draft page is ready.")
          }
        >
          New page
        </button>
      </div>
      <div className="split-2">
        <div className="item-list">
          {data.pages.map((page) => (
            <button key={page.id} type="button" className="btn" onClick={() => setSelectedId(page.id)}>
              {page.title} · {page.status}
            </button>
          ))}
        </div>
        {draft && (
          <div className="stack">
            <label>
              Title
              <input
                disabled={!writable}
                value={draft.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setDraft({ ...draft, title, slug: slugTouched ? draft.slug : slugify(title) });
                }}
              />
            </label>
            <label>
              URL slug
              <span className="help">The short address, like about or contact.</span>
              <input
                disabled={!writable}
                value={draft.slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  setDraft({ ...draft, slug: event.target.value });
                }}
              />
            </label>
            <label>
              Status
              <select disabled={!writable} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
            <BlockEditor
              blocks={draft.blocks}
              media={data.media}
              disabled={!writable}
              onChange={(blocks) => setDraft({ ...draft, blocks })}
            />
            <label>
              SEO title
              <input disabled={!writable} value={draft.seoTitle} onChange={(event) => setDraft({ ...draft, seoTitle: event.target.value })} />
            </label>
            <label>
              SEO description
              <textarea disabled={!writable} rows={3} value={draft.seoDescription} onChange={(event) => setDraft({ ...draft, seoDescription: event.target.value })} />
            </label>
            <div className="toolbar">
              <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.updatePage(draft.id, draft), "Page saved.")}>
                Save page
              </button>
              <a className="btn" href={appHref(pagePath(draft.slug))} target="_blank" rel="noreferrer">
                View page
              </a>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deletePage(draft.id), "Page deleted.")}>
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PostsView({ data, guides, role, run, onPreview }) {
  const writable = can(role, "posts");
  const [selectedId, setSelectedId] = useState(data.posts[0]?.id || null);
  const selected = data.posts.find((post) => post.id === selectedId) || data.posts[0];
  const [draft, setDraft] = useState(null);
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (!selected) {
      setDraft(null);
      return;
    }
    setDraft({
      ...selected,
      blocks: selected.blocks.map((block) => ({ ...block })),
      categoryIds: selected.categories.map((category) => category.id),
      tagIds: selected.tags.map((tag) => tag.id),
    });
    setSlugTouched(false);
    if (onPreview && selected.status === "published") onPreview(`/journal/${selected.slug}`);
  }, [selectedId, data.posts]);

  function toggleId(list, id) {
    return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
  }

  return (
    <div className="stack">
      <h1>Blog Posts</h1>
      <Eli5 show={guides} title="Posts are dated journal notes">
        A Post is a journal entry. It has a date, and it can wear Categories and Tags, like folders and stickers. New posts show up at the top of the Journal.
      </Eli5>
      {!writable && <Locked role={role} need="This role cannot write posts." />}
      <button
        type="button"
        className="btn primary"
        disabled={!writable}
        onClick={() =>
          run(async () => {
            const post = await api.createPost({
              title: "New studio note",
              status: "draft",
              excerpt: "",
              blocks: [{ type: "paragraph", text: "" }],
            });
            setSelectedId(post.id);
          }, "A draft post is ready. Publish it when the note feels finished.")
        }
      >
        New post
      </button>
      <div className="split-2">
        <div className="item-list">
          {data.posts.map((post) => (
            <button key={post.id} type="button" className="btn" onClick={() => setSelectedId(post.id)}>
              {post.title} · {post.status}
            </button>
          ))}
        </div>
        {draft && (
          <div className="stack">
            <label>
              Title
              <input
                disabled={!writable}
                value={draft.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setDraft({ ...draft, title, slug: slugTouched ? draft.slug : slugify(title) });
                }}
              />
            </label>
            <label>
              Slug
              <input
                disabled={!writable}
                value={draft.slug}
                onChange={(event) => {
                  setSlugTouched(true);
                  setDraft({ ...draft, slug: event.target.value });
                }}
              />
            </label>
            <label>
              Excerpt
              <textarea disabled={!writable} rows={2} value={draft.excerpt} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} />
            </label>
            <label>
              Status
              <select disabled={!writable} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </label>
            <label>
              Featured image
              <select
                disabled={!writable}
                value={draft.featuredMediaId || ""}
                onChange={(event) => setDraft({ ...draft, featuredMediaId: event.target.value ? Number(event.target.value) : null })}
              >
                <option value="">None</option>
                {data.media.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.originalName}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <strong>Categories</strong>
              {data.categories.map((category) => (
                <label key={category.id} className="toggle">
                  <input
                    type="checkbox"
                    disabled={!writable}
                    checked={draft.categoryIds.includes(category.id)}
                    onChange={() => setDraft({ ...draft, categoryIds: toggleId(draft.categoryIds, category.id) })}
                  />
                  {category.name}
                </label>
              ))}
            </div>
            <div>
              <strong>Tags</strong>
              {data.tags.map((tag) => (
                <label key={tag.id} className="toggle">
                  <input
                    type="checkbox"
                    disabled={!writable}
                    checked={draft.tagIds.includes(tag.id)}
                    onChange={() => setDraft({ ...draft, tagIds: toggleId(draft.tagIds, tag.id) })}
                  />
                  {tag.name}
                </label>
              ))}
            </div>
            <BlockEditor blocks={draft.blocks} media={data.media} disabled={!writable} onChange={(blocks) => setDraft({ ...draft, blocks })} />
            <label>
              SEO title
              <input disabled={!writable} value={draft.seoTitle} onChange={(event) => setDraft({ ...draft, seoTitle: event.target.value })} />
            </label>
            <label>
              SEO description
              <textarea disabled={!writable} rows={3} value={draft.seoDescription} onChange={(event) => setDraft({ ...draft, seoDescription: event.target.value })} />
            </label>
            <div className="toolbar">
              <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.updatePost(draft.id, draft), "Post saved.")}>
                Save post
              </button>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deletePost(draft.id), "Post deleted.")}>
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MediaView({ data, guides, role, run }) {
  const writable = can(role, "media");
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [altWarning, setAltWarning] = useState("");
  const fileRef = useRef(null);

  return (
    <div className="stack">
      <h1>Media Library</h1>
      <Eli5 show={guides} title="The picture drawer">
        The Media Library is the drawer where pictures live. A page can borrow a picture from this drawer. Alt text is a short sentence that describes the picture for someone who cannot see it.
      </Eli5>
      {!writable && <Locked role={role} need="This role cannot add pictures." />}
      <div className="plain-card stack">
        <label>
          Upload an image
          <input ref={fileRef} disabled={!writable} type="file" accept="image/*" />
        </label>
        <label>
          Alt text
          <span className="help">Example: Dark book cover titled Margins and Measure.</span>
          <input disabled={!writable} value={alt} onChange={(event) => setAlt(event.target.value)} />
        </label>
        <label>
          Caption
          <input disabled={!writable} value={caption} onChange={(event) => setCaption(event.target.value)} />
        </label>
        <button
          type="button"
          className="btn primary"
          disabled={!writable}
          onClick={() =>
            run(async () => {
              const file = fileRef.current?.files?.[0];
              if (!file) throw new Error("Choose an image first.");
              if (!alt.trim()) {
                setAltWarning("Add a short alt text sentence so the picture can be understood without seeing it.");
              } else {
                setAltWarning("");
              }
              const form = new FormData();
              form.append("file", file);
              form.append("alt", alt);
              form.append("caption", caption);
              await api.uploadMedia(form);
              setAlt("");
              setCaption("");
              if (fileRef.current) fileRef.current.value = "";
            }, "Image saved in the library.")
          }
        >
          Add to library
        </button>
        {altWarning && <p className="lede">{altWarning}</p>}
      </div>
      <div className="media-grid">
        {data.media.map((item) => (
          <MediaCard key={item.id} item={item} writable={writable} run={run} guides={guides} />
        ))}
      </div>
    </div>
  );
}

function MediaCard({ item, writable, run, guides }) {
  const [alt, setAlt] = useState(item.alt);
  const [caption, setCaption] = useState(item.caption);
  useEffect(() => {
    setAlt(item.alt);
    setCaption(item.caption);
  }, [item.alt, item.caption]);
  const heavy = item.size > 400000;
  return (
    <article className="media-card stack">
      <img src={item.url} alt={item.alt || ""} />
      <strong>{item.originalName}</strong>
      <p className="media-meta">
        {item.width || "?"}×{item.height || "?"} · {Math.round(item.size / 1024)} KB · {item.mime}
      </p>
      {guides && (
        <p className="media-meta">
          {heavy
            ? "This file is fairly large. For a website, a wide image around 1600 pixels is often enough. Keep the high-resolution original for print."
            : "This file size is friendly for a website. Keep a larger original if the piece will be printed."}
        </p>
      )}
      <label>
        Alt text
        <input disabled={!writable} value={alt} onChange={(event) => setAlt(event.target.value)} />
      </label>
      <label>
        Caption
        <input disabled={!writable} value={caption} onChange={(event) => setCaption(event.target.value)} />
      </label>
      <div className="toolbar">
        <button type="button" className="btn" disabled={!writable} onClick={() => run(() => api.updateMedia(item.id, { alt, caption }), "Image details saved.")}>
          Save
        </button>
        <button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deleteMedia(item.id), "Image removed.")}>
          Delete
        </button>
      </div>
    </article>
  );
}

function MenusView({ data, guides, role, run }) {
  const writable = can(role, "menus");
  const [items, setItems] = useState(data.menu);
  const [dragIndex, setDragIndex] = useState(null);
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  useEffect(() => setItems(data.menu), [data.menu]);

  function move(from, to) {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    setItems(next);
  }

  return (
    <div className="stack">
      <h1>Menus, Categories & Tags</h1>
      <Eli5 show={guides} tone="structure" title="Structure is the map">
        A menu is the list of doors visitors can open. Categories are big folders for posts. Tags are smaller stickers. None of these rewrite the words on a page. They organize the rooms.
      </Eli5>
      {!writable && <Locked role={role} need="This role cannot change the menu or the folders." />}
      <h2>Main navigation</h2>
      <div className="stack">
        {items.map((item, index) => (
          <div
            className={`drag-item ${dragIndex === index ? "dragging" : ""}`}
            key={`${item.id || "new"}-${index}`}
            draggable={writable}
            onDragStart={() => setDragIndex(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (dragIndex == null) return;
              move(dragIndex, index);
              setDragIndex(null);
            }}
          >
            <span>⋮⋮</span>
            <input
              disabled={!writable}
              value={item.label}
              onChange={(event) => setItems(items.map((row, i) => (i === index ? { ...row, label: event.target.value } : row)))}
            />
            <input
              disabled={!writable}
              value={item.href}
              onChange={(event) => setItems(items.map((row, i) => (i === index ? { ...row, href: event.target.value } : row)))}
            />
            <div className="toolbar">
              <button type="button" className="btn" disabled={!writable} onClick={() => move(index, index - 1)}>
                Up
              </button>
              <button type="button" className="btn" disabled={!writable} onClick={() => move(index, index + 1)}>
                Down
              </button>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => setItems(items.filter((_, i) => i !== index))}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="toolbar">
        <button type="button" className="btn" disabled={!writable} onClick={() => setItems([...items, { label: "New link", href: "/" }])}>
          Add link
        </button>
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveMenu(items), "Menu saved.")}>
          Save menu
        </button>
      </div>

      <div className="split-2">
        <section className="plain-card stack">
          <h2>Categories</h2>
          {data.categories.map((item) => (
            <div className="toolbar" key={item.id}>
              <span>{item.name}</span>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deleteCategory(item.id))}>
                Remove
              </button>
            </div>
          ))}
          <input disabled={!writable} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="New category" />
          <button
            type="button"
            className="btn"
            disabled={!writable}
            onClick={() =>
              run(async () => {
                await api.addCategory(category);
                setCategory("");
              })
            }
          >
            Add category
          </button>
        </section>
        <section className="plain-card stack">
          <h2>Tags</h2>
          {data.tags.map((item) => (
            <div className="toolbar" key={item.id}>
              <span>{item.name}</span>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deleteTag(item.id))}>
                Remove
              </button>
            </div>
          ))}
          <input disabled={!writable} value={tag} onChange={(event) => setTag(event.target.value)} placeholder="New tag" />
          <button
            type="button"
            className="btn"
            disabled={!writable}
            onClick={() =>
              run(async () => {
                await api.addTag(tag);
                setTag("");
              })
            }
          >
            Add tag
          </button>
        </section>
      </div>
    </div>
  );
}

function AppearanceView({ data, guides, role, run }) {
  const writable = role === "admin";
  const [look, setLook] = useState(data.appearance);
  const [css, setCss] = useState(data.childCss);
  useEffect(() => setLook(data.appearance), [data.appearance]);
  useEffect(() => setCss(data.childCss), [data.childCss]);

  const themes = [
    { id: "editorial-print", name: "Editorial Print", note: "Cream paper, bookish serif type, magazine rules.", swatch: "swatch-editorial" },
    { id: "swiss-grid", name: "Swiss Grid", note: "Black rules, uppercase titles, a strict poster grid.", swatch: "swatch-swiss" },
    { id: "warm-studio", name: "Warm Studio", note: "Soft cards, rounded corners, a friendly studio feel.", swatch: "swatch-warm" },
  ];

  return (
    <div className="stack">
      <h1>Appearance</h1>
      <Eli5 show={guides} tone="design" title="Design is the outfit">
        A theme is the outfit the website wears. Switching themes changes layout and type, and the words stay the same. That is how a CMS keeps content and design separate.
      </Eli5>
      {!writable && <Locked role={role} need="Only Admin can change themes, layout, and Child Theme CSS." />}
      <div className="theme-picks">
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className={`theme-card ${look.theme === theme.id ? "active" : ""}`}
            disabled={!writable}
            onClick={() => {
              const next = { ...look, theme: theme.id };
              setLook(next);
              run(() => api.saveAppearance(next), `${theme.name} is now the active theme.`);
            }}
          >
            <div className={`theme-swatch ${theme.swatch}`} />
            <strong>{theme.name}</strong>
            <p>{theme.note}</p>
          </button>
        ))}
      </div>

      <div className="plain-card stack">
        <h2>Header, footer & sidebar</h2>
        <label>
          Studio name
          <input disabled={!writable} value={look.studioName || ""} onChange={(event) => setLook({ ...look, studioName: event.target.value })} />
        </label>
        <label>
          Tagline
          <input disabled={!writable} value={look.tagline || ""} onChange={(event) => setLook({ ...look, tagline: event.target.value })} />
        </label>
        <label>
          Accent color
          <input disabled={!writable} type="color" value={look.accent || "#9a3412"} onChange={(event) => setLook({ ...look, accent: event.target.value })} />
        </label>
        <label>
          Logo from Media Library
          <select
            disabled={!writable}
            value={look.logoMediaId || ""}
            onChange={(event) => setLook({ ...look, logoMediaId: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">No logo image</option>
            {data.media.map((item) => (
              <option key={item.id} value={item.id}>
                {item.originalName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Footer text
          <input disabled={!writable} value={look.footerText || ""} onChange={(event) => setLook({ ...look, footerText: event.target.value })} />
        </label>
        <label className="toggle">
          <input disabled={!writable} type="checkbox" checked={look.showHeader !== false} onChange={(event) => setLook({ ...look, showHeader: event.target.checked })} />
          Show header
        </label>
        <label className="toggle">
          <input disabled={!writable} type="checkbox" checked={look.showFooter !== false} onChange={(event) => setLook({ ...look, showFooter: event.target.checked })} />
          Show footer
        </label>
        <label className="toggle">
          <input disabled={!writable} type="checkbox" checked={look.showSidebar !== false} onChange={(event) => setLook({ ...look, showSidebar: event.target.checked })} />
          Show sidebar
        </label>
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveAppearance(look), "Layout saved.")}>
          Save layout
        </button>
      </div>

      <div className="plain-card stack">
        <h2>Child Theme CSS</h2>
        <Eli5 show={guides} tone="design" title="Why a child theme?">
          If you paint directly on the parent theme, the next theme update can wash your paint away. A child theme is a clear sheet on top. Your CSS lives on that sheet, and the original theme stays safe.
        </Eli5>
        <div className="snippet-row">
          {CSS_SNIPPETS.map((snippet) => (
            <button key={snippet.label} type="button" className="btn" disabled={!writable} onClick={() => setCss((current) => `${current || ""}${snippet.css}`)}>
              Try: {snippet.label}
            </button>
          ))}
        </div>
        <textarea className="css-editor" disabled={!writable} value={css} onChange={(event) => setCss(event.target.value)} />
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveChildCss(css), "Child theme CSS saved. Check the live preview.")}>
          Save Child Theme CSS
        </button>
      </div>
    </div>
  );
}

function PluginsView({ data, guides, role, run }) {
  const writable = role === "admin";
  const [widgets, setWidgets] = useState(data.widgets);
  useEffect(() => setWidgets(data.widgets), [data.widgets]);

  function move(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    [next[index], next[target]] = [next[target], next[index]];
    setWidgets(next);
  }

  return (
    <div className="stack">
      <h1>Plugins & Widgets</h1>
      <Eli5 show={guides} tone="extras" title="Extras sit on top of the site">
        A plugin is an add-on, like a contact form or share buttons. A widget is a small card in the sidebar. Turning an extra off does not delete your pages.
      </Eli5>
      {!writable && <Locked role={role} need="Only Admin can turn plugins on or off and rearrange widgets." />}
      <div className="stack">
        {data.plugins.map((plugin) => (
          <article className="plain-card" key={plugin.id}>
            <header className="toolbar" style={{ justifyContent: "space-between" }}>
              <div>
                <span className="badge badge-extras">Plugin</span>
                <h2>{plugin.name}</h2>
                <p>{plugin.description}</p>
              </div>
              <button
                type="button"
                className="btn primary"
                disabled={!writable}
                onClick={() => run(() => api.savePlugin(plugin.id, { enabled: !plugin.enabled }), `${plugin.name} is now ${plugin.enabled ? "off" : "on"}.`)}
              >
                {plugin.enabled ? "Turn off" : "Turn on"}
              </button>
            </header>
          </article>
        ))}
      </div>

      <h2>Sidebar widgets</h2>
      <div className="stack">
        {widgets.map((widget, index) => (
          <article className="plain-card stack" key={widget.id}>
            <header className="toolbar" style={{ justifyContent: "space-between" }}>
              <strong>{widget.name}</strong>
              <label className="toggle">
                <input
                  type="checkbox"
                  disabled={!writable}
                  checked={widget.enabled}
                  onChange={(event) =>
                    setWidgets(widgets.map((item) => (item.id === widget.id ? { ...item, enabled: event.target.checked } : item)))
                  }
                />
                Show
              </label>
            </header>
            {widget.settings?.title !== undefined && (
              <label>
                Widget title
                <input
                  disabled={!writable}
                  value={widget.settings.title || ""}
                  onChange={(event) =>
                    setWidgets(
                      widgets.map((item) =>
                        item.id === widget.id ? { ...item, settings: { ...item.settings, title: event.target.value } } : item
                      )
                    )
                  }
                />
              </label>
            )}
            {widget.settings?.body !== undefined && (
              <label>
                Widget text
                <textarea
                  disabled={!writable}
                  rows={3}
                  value={widget.settings.body || ""}
                  onChange={(event) =>
                    setWidgets(
                      widgets.map((item) =>
                        item.id === widget.id ? { ...item, settings: { ...item.settings, body: event.target.value } } : item
                      )
                    )
                  }
                />
              </label>
            )}
            <div className="toolbar">
              <button type="button" className="btn" disabled={!writable} onClick={() => move(index, -1)}>
                Move up
              </button>
              <button type="button" className="btn" disabled={!writable} onClick={() => move(index, 1)}>
                Move down
              </button>
            </div>
          </article>
        ))}
      </div>
      <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveWidgets(widgets), "Widgets saved.")}>
        Save widgets
      </button>
    </div>
  );
}

function SeoView({ data, guides, role, run, refresh }) {
  const writable = role === "admin";
  const contentWritable = can(role, "content-seo") || role === "admin";
  const [seo, setSeo] = useState(data.seo);
  const [pageId, setPageId] = useState(data.pages[0]?.id);
  const page = data.pages.find((item) => item.id === pageId) || data.pages[0];
  const [pageSeo, setPageSeo] = useState({ seoTitle: page?.seoTitle || "", seoDescription: page?.seoDescription || "", slug: page?.slug || "" });

  useEffect(() => setSeo(data.seo), [data.seo]);
  useEffect(() => {
    if (!page) return;
    setPageSeo({ seoTitle: page.seoTitle, seoDescription: page.seoDescription, slug: page.slug });
  }, [pageId, data.pages]);

  const title = pageSeo.seoTitle || page?.title || "";
  const description = pageSeo.seoDescription || "";
  const checks = [
    { ok: title.length >= 30 && title.length <= 60, text: `Title length is ${title.length}. A friendly range is about 30 to 60 characters.` },
    { ok: description.length >= 70 && description.length <= 160, text: `Description length is ${description.length}. A friendly range is about 70 to 160 characters.` },
    { ok: Boolean(pageSeo.slug), text: "The page has a URL slug, which is the short name in the address." },
  ];

  return (
    <div className="stack">
      <h1>SEO & User Roles</h1>
      <Eli5 show={guides} tone="settings" title="SEO is the label Google reads">
        SEO means Search Engine Optimization. It is the title and short description that help a page show up clearly in Google. It is not the same as the big headline on the page, though they can match.
      </Eli5>
      {!writable && <Locked role={role} need="Global SEO settings are for Admin. Editors can still edit a page’s own SEO fields on the Pages screen." />}

      <div className="plain-card stack">
        <h2>Global SEO</h2>
        <label>
          Site title
          <input disabled={!writable} value={seo.siteTitle || ""} onChange={(event) => setSeo({ ...seo, siteTitle: event.target.value })} />
        </label>
        <label>
          Title separator
          <input disabled={!writable} value={seo.titleSeparator || ""} onChange={(event) => setSeo({ ...seo, titleSeparator: event.target.value })} />
        </label>
        <label>
          Default description
          <textarea disabled={!writable} rows={3} value={seo.defaultDescription || ""} onChange={(event) => setSeo({ ...seo, defaultDescription: event.target.value })} />
        </label>
        <p className={(seo.defaultDescription || "").length >= 70 && (seo.defaultDescription || "").length <= 160 ? "check-ok" : "check-wait"}>
          Description length is {(seo.defaultDescription || "").length}. A friendly range is about 70 to 160 characters.
        </p>
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveSeo(seo), "Global SEO saved.")}>
          Save global SEO
        </button>
      </div>

      <div className="plain-card stack">
        <h2>Page SEO preview</h2>
        <label>
          Page
          <select value={pageId || ""} onChange={(event) => setPageId(Number(event.target.value))}>
            {data.pages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Meta title
          <input disabled={!contentWritable} value={pageSeo.seoTitle} onChange={(event) => setPageSeo({ ...pageSeo, seoTitle: event.target.value })} />
        </label>
        <label>
          Meta description
          <textarea disabled={!contentWritable} rows={3} value={pageSeo.seoDescription} onChange={(event) => setPageSeo({ ...pageSeo, seoDescription: event.target.value })} />
        </label>
        <p className={description.length >= 70 && description.length <= 160 ? "check-ok" : "check-wait"}>
          Description length is {description.length}. A friendly range is about 70 to 160 characters.
        </p>
        <label>
          URL slug
          <input disabled={!contentWritable} value={pageSeo.slug} onChange={(event) => setPageSeo({ ...pageSeo, slug: event.target.value })} />
        </label>
        <div className="serp">
          <p className="url">https://babbled.studio/{pageSeo.slug === "home" ? "" : pageSeo.slug}</p>
          <p className="title">{title || "Page title"}</p>
          <p className="desc">{description || "A short description will show here."}</p>
        </div>
        <ul>
          {checks.map((check) => (
            <li key={check.text} className={check.ok ? "check-ok" : "check-wait"}>
              {check.ok ? "Ready: " : "Try this: "}
              {check.text}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn primary"
          disabled={!contentWritable || !page}
          onClick={() =>
            run(
              () =>
                api.updatePage(page.id, {
                  ...page,
                  seoTitle: pageSeo.seoTitle,
                  seoDescription: pageSeo.seoDescription,
                  slug: pageSeo.slug,
                }),
              "Page SEO saved."
            )
          }
        >
          Save page SEO
        </button>
      </div>

      <div className="plain-card stack">
        <h2>User roles</h2>
        <Eli5 show={guides} tone="settings" title="Why not give everyone Admin?">
          Admin can change the whole studio, including themes and plugins. A writer usually only needs to write. Giving every client Admin is like giving every visitor the keys to the supply closet.
        </Eli5>
        <div className="role-grid">
          {Object.entries(ROLE_COPY).map(([id, copy]) => (
            <button
              key={id}
              type="button"
              className={`plain-card role-card ${data.role === id ? "active" : ""}`}
              onClick={async () => {
                setStoredRole(id);
                await api.setRole(id);
                await refresh();
              }}
            >
              <strong>{id[0].toUpperCase() + id.slice(1)}</strong>
              <p>{copy}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

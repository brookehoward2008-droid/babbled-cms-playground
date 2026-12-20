import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, appHref, getStoredRole, pagePath, previewHref, setStoredRole } from "../api.js";
import { readingMinutes, slugify, themeLabel, THEME_DEFAULTS, wordCount } from "../format.js";
import BlockEditor from "./BlockEditor.jsx";
import { Icons } from "./icons.jsx";

const NAV = [
  { to: "/admin", label: "Overview", tone: "plain", end: true, group: "Studio" },
  { to: "/admin/pages", label: "Pages", tone: "content", group: "Content" },
  { to: "/admin/posts", label: "Journal", tone: "content", group: "Content" },
  { to: "/admin/media", label: "Media", tone: "content", group: "Content" },
  { to: "/admin/appearance", label: "Appearance", tone: "design", group: "Design" },
  { to: "/admin/menus", label: "Navigation", tone: "structure", group: "Structure" },
  { to: "/admin/plugins", label: "Extras", tone: "extras", group: "Extras" },
  { to: "/admin/settings", label: "Settings", tone: "settings", group: "Settings" },
];

const ROLE_COPY = {
  admin: "Can change content, design, structure, extras, and studio settings.",
  editor: "Can change pages, posts, media, menus, and categories. Design, extras, and settings stay locked.",
  author: "Can write journal entries and upload media. Pages and studio settings stay locked.",
  visitor: "Can view the public site. The studio stays closed.",
};

const CSS_SNIPPETS = [
  { label: "Accent", css: "\n.site { --accent: #0f766e; }\n.site-button, .contact-form button { background: #0f766e; }\n" },
  { label: "Softer cards", css: "\n.project-card, .widget, .pull-quote { border-radius: 22px; }\n" },
  { label: "Serif titles", css: "\n.site h1, .site h2, .site .brand strong { font-family: \"Fraunces\", Georgia, serif; }\n" },
];

function can(role, area) {
  if (role === "admin") return true;
  if (role === "editor") return ["pages", "posts", "media", "menus", "content-seo"].includes(area);
  if (role === "author") return ["posts", "media"].includes(area);
  return false;
}

function crumbs(path, label) {
  const section = path.split("/")[2] || "overview";
  const names = {
    overview: "Overview",
    pages: "Pages",
    posts: "Journal",
    media: "Media",
    appearance: "Appearance",
    menus: "Navigation",
    plugins: "Extras",
    settings: "Settings",
    "how-it-works": "How it works",
  };
  return ["Studio", names[section] || "Studio", label].filter(Boolean);
}

export default function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [toasts, setToasts] = useState([]);
  const [saveState, setSaveState] = useState("Saved");
  const [modal, setModal] = useState(null);
  const saveRef = useRef(null);
  const [xray, setXray] = useState(false);
  const [previewPath, setPreviewPath] = useState("/");
  const [xrayCard, setXrayCard] = useState(null);

  const role = data?.role || getStoredRole();
  const guides = data?.learningGuides === true;
  const path = location.pathname.replace(/\/$/, "") || "/admin";
  const section = path.split("/")[2] || "overview";

  async function refresh() {
    const boot = await api.bootstrap();
    setData(boot);
    return boot;
  }

  function toast(message) {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items, { id, message }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 2800);
  }

  async function run(action, success) {
    try {
      setError("");
      setSaveState("Saving");
      await action();
      await refresh();
      setSaveState("Saved");
      if (success) toast(success);
    } catch (err) {
      setSaveState("Unsaved");
      setError(err.message);
      toast(err.message);
    }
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
    function onKey(event) {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
        setQuery("");
      }
      if (meta && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current?.();
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setModal(null);
        setNavOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands = useMemo(() => {
    if (!data) return [];
    const nav = NAV.map((item) => ({ label: item.label, hint: item.group, run: () => navigate(item.to) }));
    const pages = data.pages.map((page) => ({ label: page.title, hint: "Page", run: () => navigate("/admin/pages") }));
    const posts = data.posts.map((post) => ({ label: post.title, hint: "Journal", run: () => navigate("/admin/posts") }));
    const media = data.media.map((item) => ({ label: item.originalName, hint: "Media", run: () => navigate("/admin/media") }));
    return [...nav, ...pages, ...posts, ...media];
  }, [data, navigate]);

  const matches = commands.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 10);

  if (!data) return <p className="site-loading">{error || "Opening the studio…"}</p>;

  if (role === "visitor") {
    return (
      <div className="visitor-screen">
        <div className="visitor-card stack">
          <h1>Visitor view</h1>
          <p>{ROLE_COPY.visitor}</p>
          <div className="toolbar">
            <a className="btn primary" href={appHref("/")}>View the live site</a>
            <RoleSwitch role={role} onChange={async (next) => { setStoredRole(next); await api.setRole(next); await refresh(); }} />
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
          <strong>BaBBled</strong>
          <span>Studio</span>
        </div>
        <nav className="cms-nav" aria-label="Studio">
          {NAV.filter((item) => item.to !== "/admin/how-it-works").map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `${isActive ? "active" : ""} nav-${item.tone}`}
              onClick={() => setNavOpen(false)}
            >
              <span className="dot" />
              {item.label}
            </NavLink>
          ))}
          {guides && (
            <NavLink to="/admin/how-it-works" className={({ isActive }) => `${isActive ? "active" : ""} nav-plain`} onClick={() => setNavOpen(false)}>
              <span className="dot" />
              How it works
            </NavLink>
          )}
        </nav>
        {guides && (
          <div className="color-key">
            <span className="chip chip-content">Content</span>
            <span className="chip chip-design">Design</span>
            <span className="chip chip-structure">Structure</span>
            <span className="chip chip-extras">Extras</span>
            <span className="chip chip-settings">Settings</span>
          </div>
        )}
      </aside>

      <div className="cms-main">
        <header className="cms-top">
          <button type="button" className="btn nav-toggle" onClick={() => setNavOpen((value) => !value)} aria-label="Open menu">
            <Icons.menu /> Menu
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            {crumbs(path).map((item, index) => <span key={item}>{index > 0 && <em>/</em>}{item}</span>)}
          </nav>
          <button type="button" className="search-launch" onClick={() => { setPaletteOpen(true); setQuery(""); }}>
            <Icons.search /> Quick search <kbd>⌘K</kbd>
          </button>
          <div className="cms-top-actions">
            <span className={`save-pill ${saveState === "Saved" ? "is-saved" : ""}`}>{saveState}</span>
            <label className="toggle">
              <input type="checkbox" checked={guides} onChange={(event) => run(() => api.setLearning(event.target.checked))} />
              Guided Mode
            </label>
            <a className="btn" href={appHref("/")} target="_blank" rel="noreferrer">
              Live site <Icons.external />
            </a>
          </div>
        </header>

        <div className="cms-panel">
          {error && <div className="notice-error">{error}</div>}
          {section === "overview" && <Overview data={data} guides={guides} run={run} role={role} setModal={setModal} />}
          {section === "how-it-works" && guides && <HowItWorks data={data} navigate={navigate} />}
          {section === "pages" && (
            <ContentManager kind="page" data={data} guides={guides} role={role} run={run} saveRef={saveRef} setSaveState={setSaveState} xray={xray} setXray={setXray} previewPath={previewPath} setPreviewPath={setPreviewPath} xrayCard={xrayCard} navigate={navigate} />
          )}
          {section === "posts" && (
            <ContentManager kind="post" data={data} guides={guides} role={role} run={run} saveRef={saveRef} setSaveState={setSaveState} xray={xray} setXray={setXray} previewPath={previewPath} setPreviewPath={setPreviewPath} xrayCard={xrayCard} navigate={navigate} />
          )}
          {section === "media" && <MediaView data={data} guides={guides} role={role} run={run} setModal={setModal} />}
          {section === "menus" && <MenusView data={data} guides={guides} role={role} run={run} saveRef={saveRef} />}
          {section === "appearance" && <AppearanceView data={data} guides={guides} role={role} run={run} saveRef={saveRef} setSaveState={setSaveState} xray={xray} setXray={setXray} previewPath={previewPath} setPreviewPath={setPreviewPath} xrayCard={xrayCard} navigate={navigate} />}
          {section === "plugins" && <PluginsView data={data} guides={guides} role={role} run={run} />}
          {section === "settings" && <SettingsView data={data} guides={guides} role={role} run={run} refresh={refresh} setModal={setModal} />}
        </div>
      </div>

      {paletteOpen && (
        <div className="modal-backdrop" onClick={() => setPaletteOpen(false)}>
          <div className="palette" role="dialog" aria-label="Quick search" onClick={(event) => event.stopPropagation()}>
            <label>
              Search the studio
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pages, journal, media, settings" />
            </label>
            <ul>
              {matches.length === 0 && <li className="empty">Nothing matches that search.</li>}
              {matches.map((item) => (
                <li key={`${item.hint}-${item.label}`}>
                  <button type="button" onClick={() => { item.run(); setPaletteOpen(false); }}>
                    <span>{item.label}</span>
                    <em>{item.hint}</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {modal}
      <div className="toasts" aria-live="polite">
        {toasts.map((item) => <div className="toast" key={item.id}>{item.message}</div>)}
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

function Guide({ show, tone = "content", title, children }) {
  if (!show) return null;
  return <aside className={`guide ${tone}`}><strong>{title}</strong><div>{children}</div></aside>;
}

function Locked({ role, need }) {
  return <div className="locked">You are looking as <strong>{role}</strong>. {need}</div>;
}

function Overview({ data, guides, run, role, setModal }) {
  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>Studio</h1>
          <p className="lede">BaBBled LLC content, design, and public site in one place.</p>
        </div>
      </header>
      <Guide show={guides} title="What this studio is">
        This is the back room of the website. Change words, pictures, menus, and design here. The public site updates from the same saved copy.
      </Guide>
      <div className="metric-row">
        <article><span className="badge badge-content">Pages</span><strong>{data.counts.pages}</strong></article>
        <article><span className="badge badge-content">Journal</span><strong>{data.counts.posts}</strong></article>
        <article><span className="badge badge-content">Media</span><strong>{data.counts.media}</strong></article>
        <article><span className="badge badge-design">Theme</span><strong>{themeLabel(data.appearance.theme)}</strong></article>
        <article><span className="badge badge-extras">Extras</span><strong>{data.counts.pluginsOn}</strong></article>
      </div>

      {guides && (
        <section className="panel">
          <h2>GRAPH 242 missions</h2>
          <div className="mission-list">
            {data.missions.map((mission, index) => (
              <article className={`mission ${mission.done ? "done" : ""}`} key={mission.id}>
                <strong>{index + 1}. {mission.title}</strong>
                <span className={`badge ${mission.done ? "badge-settings" : "badge-content"}`}>{mission.done ? "Done" : "Open"}</span>
                <p>{mission.why}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <h2>Inquiries</h2>
        {(data.messages || []).length === 0 ? <p className="empty">No inquiries yet.</p> : (
          <div className="stack">
            {data.messages.map((message) => (
              <article key={message.id} className="inquiry">
                <strong>{message.name}</strong>
                <span>{message.email}</span>
                <p>{message.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Reset starter studio</h2>
        <p>Returns pages, journal, media, theme, and extras to the BaBBled starter set.</p>
        <button
          type="button"
          className="btn danger"
          disabled={role !== "admin"}
          onClick={() => setModal(
            <ConfirmModal
              title="Reset to starter demo?"
              body="This replaces the current studio copy in this browser."
              confirm="Reset studio"
              onCancel={() => setModal(null)}
              onConfirm={() => run(async () => { await api.reset(); setStoredRole("admin"); setModal(null); }, "Starter studio restored.")}
            />
          )}
        >
          Reset to Starter Demo
        </button>
      </section>
    </div>
  );
}

function HowItWorks({ data, navigate }) {
  const cards = [
    { id: "content", title: "Content", body: `${data.counts.publishedPages} published pages and ${data.counts.publishedPosts} journal entries.`, jump: "/admin/pages" },
    { id: "design", title: "Design", body: `Active theme: ${themeLabel(data.appearance.theme)}.`, jump: "/admin/appearance" },
    { id: "structure", title: "Structure", body: `${data.menu.length} navigation links.`, jump: "/admin/menus" },
    { id: "extras", title: "Extras", body: `${data.counts.pluginsOn} modules are on.`, jump: "/admin/plugins" },
  ];
  return (
    <div className="stack">
      <h1>How the studio fits together</h1>
      <div className="flow">
        {cards.map((card) => (
          <button key={card.id} type="button" className={`flow-card flow-${card.id}`} onClick={() => navigate(card.jump)}>
            {card.title}
            <small>{card.body}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function ContentManager({ kind, data, guides, role, run, saveRef, setSaveState, xray, setXray, previewPath, setPreviewPath, xrayCard, navigate }) {
  const area = kind === "page" ? "pages" : "posts";
  const writable = can(role, area);
  const records = kind === "page" ? data.pages : data.posts;
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pane, setPane] = useState("editor");
  const [device, setDevice] = useState("desktop");
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(640);

  const filtered = records.filter((item) => {
    const statusOk = filter === "all" || (filter === "published" ? item.status === "published" : item.status !== "published");
    return statusOk && item.title.toLowerCase().includes(search.trim().toLowerCase());
  });
  const selected = records.find((item) => item.id === selectedId);

  useEffect(() => {
    if (!selected) {
      setDraft(null);
      return;
    }
    setDraft(kind === "post" ? {
      ...selected,
      blocks: selected.blocks.map((block) => ({ ...block })),
      categoryIds: (selected.categories || []).map((category) => category.id),
      tagIds: (selected.tags || []).map((tag) => tag.id),
    } : { ...selected, blocks: selected.blocks.map((block) => ({ ...block })) });
    setSlugTouched(false);
    setSaveState("Saved");
    const nextPath = kind === "page" ? pagePath(selected.slug) : `/journal/${selected.slug}`;
    if (selected.status === "published") setPreviewPath(nextPath);
  }, [selectedId, records]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const update = () => setStageWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [selectedId, pane]);

  async function saveDraft() {
    if (!draft || !writable) return;
    if (kind === "page") await run(() => api.updatePage(draft.id, draft), "Page saved.");
    else await run(() => api.updatePost(draft.id, draft), "Journal entry saved.");
  }

  useEffect(() => {
    saveRef.current = () => saveDraft();
    return () => { saveRef.current = null; };
  });

  function toggleId(list, id) {
    return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
  }

  const deviceWidth = device === "mobile" ? 390 : device === "tablet" ? 768 : 1280;
  const previewScale = Math.min(1, Math.max(0.28, (stageWidth - 24) / deviceWidth));
  const seoTitle = draft?.seoTitle || draft?.title || "";
  const seoDescription = draft?.seoDescription || draft?.excerpt || "";

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>{kind === "page" ? "Pages" : "Journal"}</h1>
          <p className="lede">{kind === "page" ? "Standing pages such as Home, About, and Contact." : "Dated studio notes."}</p>
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={!writable}
          onClick={() => run(async () => {
            const created = kind === "page"
              ? await api.createPage({ title: "Untitled page", status: "draft", blocks: [{ type: "paragraph", text: "" }] })
              : await api.createPost({ title: "Untitled note", status: "draft", excerpt: "", blocks: [{ type: "paragraph", text: "" }] });
            setSelectedId(created.id);
          }, "Draft created.")}
        >
          <Icons.plus /> New
        </button>
      </header>
      <Guide show={guides} title={kind === "page" ? "Pages stay put" : "Journal entries are dated"}>
        {kind === "page" ? "A page is a lasting room, such as Home or About. Its address stays the same when you edit it." : "A journal entry has a date, categories, and tags. Published notes appear newest first."}
      </Guide>
      {!writable && <Locked role={role} need="This role cannot edit this content." />}

      {!selected && (
        <>
          <div className="list-tools">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" aria-label="Search content" />
            <div className="tabs" role="tablist">
              {[["all", "All"], ["published", "Published"], ["drafts", "Drafts"]].map(([id, label]) => (
                <button key={id} type="button" className={filter === id ? "is-on" : ""} onClick={() => setFilter(id)}>{label}</button>
              ))}
            </div>
          </div>
          {selectedIds.length > 0 && (
            <div className="toolbar">
              <button type="button" className="btn" disabled={!writable} onClick={() => run(async () => {
                for (const id of selectedIds) {
                  const item = records.find((record) => record.id === id);
                  if (kind === "page") await api.updatePage(id, { ...item, status: "published" });
                  else await api.updatePost(id, { ...item, status: "published" });
                }
                setSelectedIds([]);
              }, "Published.")}>Publish selected</button>
              <button type="button" className="btn" disabled={!writable} onClick={() => run(async () => {
                for (const id of selectedIds) {
                  const item = records.find((record) => record.id === id);
                  if (kind === "page") await api.updatePage(id, { ...item, status: "draft" });
                  else await api.updatePost(id, { ...item, status: "draft" });
                }
                setSelectedIds([]);
              }, "Moved to drafts.")}>Move to drafts</button>
            </div>
          )}
          {filtered.length === 0 ? <p className="empty">No entries match this view.</p> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th /><th>Title</th><th>Status</th><th>Updated</th></tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => setSelectedIds(toggleId(selectedIds, item.id))} aria-label={`Select ${item.title}`} />
                      </td>
                      <td><button type="button" className="row-link" onClick={() => setSelectedId(item.id)}>{item.title}</button></td>
                      <td>
                        <button
                          type="button"
                          className={`status-pill ${item.status === "published" ? "is-live" : ""}`}
                          disabled={!writable}
                          onClick={() => run(() => kind === "page"
                            ? api.updatePage(item.id, { ...item, status: item.status === "published" ? "draft" : "published" })
                            : api.updatePost(item.id, { ...item, status: item.status === "published" ? "draft" : "published" }), "Status updated.")}
                        >
                          {item.status === "published" ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="num">{new Date(item.updatedAt || item.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {draft && (
        <div className="editor-shell">
          <div className="editor-tabs">
            <button type="button" className="btn" onClick={() => setSelectedId(null)}>Back to list</button>
            <button type="button" className={pane === "editor" ? "is-on" : ""} onClick={() => setPane("editor")}>Editor</button>
            <button type="button" className={pane === "preview" ? "is-on" : ""} onClick={() => setPane("preview")}>Preview</button>
          </div>
          <div className={`split-editor pane-${pane}`}>
            <div className="editor-pane stack">
              <label>
                Title
                <input
                  disabled={!writable}
                  value={draft.title}
                  onChange={(event) => {
                    const title = event.target.value;
                    setSaveState("Unsaved");
                    setDraft({ ...draft, title, slug: slugTouched ? draft.slug : slugify(title) });
                  }}
                />
              </label>
              <div className="split-2">
                <label>
                  URL slug
                  <input disabled={!writable} value={draft.slug} onChange={(event) => { setSlugTouched(true); setSaveState("Unsaved"); setDraft({ ...draft, slug: event.target.value }); }} />
                </label>
                <label>
                  Status
                  <select disabled={!writable} value={draft.status} onChange={(event) => { setSaveState("Unsaved"); setDraft({ ...draft, status: event.target.value }); }}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
              </div>
              {kind === "post" && (
                <>
                  <label>
                    Excerpt
                    <textarea disabled={!writable} rows={2} value={draft.excerpt || ""} onChange={(event) => { setSaveState("Unsaved"); setDraft({ ...draft, excerpt: event.target.value }); }} />
                  </label>
                  <label>
                    Cover image
                    <select disabled={!writable} value={draft.featuredMediaId || ""} onChange={(event) => { setSaveState("Unsaved"); setDraft({ ...draft, featuredMediaId: event.target.value ? Number(event.target.value) : null }); }}>
                      <option value="">None</option>
                      {data.media.map((item) => <option key={item.id} value={item.id}>{item.originalName}</option>)}
                    </select>
                  </label>
                  <div>
                    <strong>Categories</strong>
                    <div className="pill-row">
                      {data.categories.map((category) => (
                        <button key={category.id} type="button" className={`pill ${draft.categoryIds.includes(category.id) ? "is-on" : ""}`} disabled={!writable} onClick={() => { setSaveState("Unsaved"); setDraft({ ...draft, categoryIds: toggleId(draft.categoryIds, category.id) }); }}>{category.name}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <strong>Tags</strong>
                    <div className="pill-row">
                      {data.tags.map((tag) => (
                        <button key={tag.id} type="button" className={`pill ${draft.tagIds.includes(tag.id) ? "is-on" : ""}`} disabled={!writable} onClick={() => { setSaveState("Unsaved"); setDraft({ ...draft, tagIds: toggleId(draft.tagIds, tag.id) }); }}>{tag.name}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <BlockEditor blocks={draft.blocks} media={data.media} disabled={!writable} onChange={(blocks) => { setSaveState("Unsaved"); setDraft({ ...draft, blocks }); }} />
              <p className="meta-line num">{wordCount(draft.blocks)} words · {readingMinutes(draft.blocks)} min read</p>
              <div className="serp">
                <p className="url">babbled.studio{kind === "page" ? (draft.slug === "home" ? "" : `/${draft.slug}`) : `/journal/${draft.slug}`}</p>
                <p className="title">{seoTitle || "Title"}</p>
                <p className="desc">{seoDescription || "Description"}</p>
              </div>
              <label>
                SEO title <span className="num">{seoTitle.length}/60</span>
                <input disabled={!writable} value={draft.seoTitle || ""} onChange={(event) => { setSaveState("Unsaved"); setDraft({ ...draft, seoTitle: event.target.value }); }} />
              </label>
              <label>
                Meta description <span className="num">{seoDescription.length}/160</span>
                <textarea disabled={!writable} rows={3} value={draft.seoDescription || ""} onChange={(event) => { setSaveState("Unsaved"); setDraft({ ...draft, seoDescription: event.target.value }); }} />
              </label>
              <div className="toolbar">
                <button type="button" className="btn primary" disabled={!writable} onClick={saveDraft}>Save</button>
                <a className="btn" href={appHref(kind === "page" ? pagePath(draft.slug) : `/journal/${draft.slug}`)} target="_blank" rel="noreferrer">View</a>
                <button type="button" className="btn danger" disabled={!writable} onClick={() => run(async () => {
                  if (kind === "page") await api.deletePage(draft.id);
                  else await api.deletePost(draft.id);
                  setSelectedId(null);
                }, "Deleted.")}>Delete</button>
              </div>
            </div>
            <PreviewPane
              stageRef={stageRef}
              device={device}
              setDevice={setDevice}
              deviceWidth={deviceWidth}
              previewScale={previewScale}
              previewPath={previewPath}
              setPreviewPath={setPreviewPath}
              data={data}
              xray={xray}
              setXray={setXray}
              guides={guides}
              xrayCard={xrayCard}
              navigate={navigate}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewPane({ stageRef, device, setDevice, deviceWidth, previewScale, previewPath, setPreviewPath, data, xray, setXray, guides, xrayCard, navigate }) {
  return (
    <aside className="preview-pane">
      <div className="preview-toolbar">
        <select value={previewPath} onChange={(event) => setPreviewPath(event.target.value)} aria-label="Preview page">
          <option value="/">Home</option>
          <option value="/portfolio">Portfolio</option>
          <option value="/journal">Journal</option>
          <option value="/about">About</option>
          <option value="/contact">Contact</option>
          {data.posts.filter((post) => post.status === "published").map((post) => (
            <option key={post.id} value={`/journal/${post.slug}`}>Post: {post.title}</option>
          ))}
        </select>
        {["desktop", "tablet", "mobile"].map((id) => (
          <button key={id} type="button" className={device === id ? "is-on" : ""} onClick={() => setDevice(id)}>{id[0].toUpperCase() + id.slice(1)}</button>
        ))}
        <label className="toggle">
          <input type="checkbox" checked={xray} onChange={(event) => setXray(event.target.checked)} />
          X-Ray
        </label>
      </div>
      {xray && xrayCard && (
        <div className="xray-card">
          <span className={`badge badge-${xrayCard.color}`}>{xrayCard.label}</span>
          {guides && <p>{xrayCard.text}</p>}
          <button type="button" className="btn primary" onClick={() => navigate(xrayCard.jump)}>Open that area</button>
        </div>
      )}
      <div className="preview-stage" ref={stageRef}>
        <div className="preview-scaler" style={{ width: deviceWidth * previewScale, height: 640 }}>
          <iframe
            title="Live site preview"
            className="preview-frame"
            style={{ width: deviceWidth, height: 640 / previewScale, transform: `scale(${previewScale})` }}
            src={previewHref(previewPath, xray)}
          />
        </div>
      </div>
    </aside>
  );
}

function MediaView({ data, guides, role, run, setModal }) {
  const writable = can(role, "media");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(data.media[0]?.id || null);
  const [coverPost, setCoverPost] = useState(data.posts[0]?.id || "");
  const dropRef = useRef(null);

  async function uploadFiles(files) {
    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      form.append("alt", "");
      form.append("caption", "");
      await api.uploadMedia(form);
    }
  }

  const items = data.media.filter((item) => item.originalName.toLowerCase().includes(search.trim().toLowerCase()));
  const selected = data.media.find((item) => item.id === selectedId) || items[0];

  return (
    <div className="stack">
      <header className="page-head">
        <div>
          <h1>Media</h1>
          <p className="lede">Images used across pages, journal entries, and the portfolio.</p>
        </div>
      </header>
      <Guide show={guides} title="Alt text">Alt text is a short sentence that describes the picture for someone who cannot see it.</Guide>
      {!writable && <Locked role={role} need="This role cannot add pictures." />}
      <div
        className="dropzone"
        ref={dropRef}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!writable) return;
          run(() => uploadFiles([...event.dataTransfer.files]), "Images added.");
        }}
      >
        <strong>Drop images here</strong>
        <label className="btn">
          Browse
          <input disabled={!writable} type="file" accept="image/*" multiple hidden onChange={(event) => run(() => uploadFiles([...event.target.files]), "Images added.")} />
        </label>
      </div>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search media" aria-label="Search media" />
      {items.length === 0 ? <p className="empty">No images match this search.</p> : (
        <div className="media-layout">
          <div className="media-grid">
            {items.map((item) => (
              <button key={item.id} type="button" className={`media-tile ${selected?.id === item.id ? "is-on" : ""}`} onClick={() => setSelectedId(item.id)}>
                <img src={item.url} alt={item.alt || ""} />
                <span>{item.originalName}</span>
              </button>
            ))}
          </div>
          {selected && <MediaInspector item={selected} writable={writable} run={run} posts={data.posts} coverPost={coverPost} setCoverPost={setCoverPost} setModal={setModal} />}
        </div>
      )}
    </div>
  );
}

function MediaInspector({ item, writable, run, posts, coverPost, setCoverPost, setModal }) {
  const [alt, setAlt] = useState(item.alt || "");
  const [caption, setCaption] = useState(item.caption || "");
  useEffect(() => {
    setAlt(item.alt || "");
    setCaption(item.caption || "");
  }, [item.id, item.alt, item.caption]);
  return (
    <aside className="inspector stack">
      <img src={item.url} alt={item.alt || ""} />
      <p className="meta-line num">{item.width || "?"} × {item.height || "?"} · {Math.round(item.size / 1024)} KB · {item.mime}</p>
      <label>Alt text<textarea rows={3} disabled={!writable} value={alt} onChange={(event) => setAlt(event.target.value)} /></label>
      <label>Caption<input disabled={!writable} value={caption} onChange={(event) => setCaption(event.target.value)} /></label>
      <label>
        Set as cover for
        <select value={coverPost} onChange={(event) => setCoverPost(event.target.value)}>
          {posts.map((post) => <option key={post.id} value={post.id}>{post.title}</option>)}
        </select>
      </label>
      <div className="toolbar">
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.updateMedia(item.id, { alt, caption }), "Image details saved.")}>Save</button>
        <button type="button" className="btn" disabled={!writable || !coverPost} onClick={() => {
          const post = posts.find((entry) => entry.id === Number(coverPost));
          run(() => api.updatePost(post.id, { ...post, featuredMediaId: item.id }), "Cover updated.");
        }}>Set as cover</button>
        <button type="button" className="btn danger" disabled={!writable} onClick={() => setModal(
          <ConfirmModal
            title="Delete this image?"
            body="Pages that used it will no longer show the picture."
            confirm="Delete image"
            onCancel={() => setModal(null)}
            onConfirm={() => run(async () => { await api.deleteMedia(item.id); setModal(null); }, "Image removed.")}
          />
        )}>Delete</button>
      </div>
    </aside>
  );
}

function MenusView({ data, guides, role, run, saveRef }) {
  const writable = can(role, "menus");
  const [items, setItems] = useState(data.menu);
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  useEffect(() => setItems(data.menu), [data.menu]);
  useEffect(() => {
    saveRef.current = () => run(() => api.saveMenu(items), "Navigation saved.");
    return () => { saveRef.current = null; };
  });

  function move(from, to) {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    setItems(next);
  }

  function counts(kind, id) {
    return data.posts.filter((post) => (kind === "category" ? post.categories : post.tags).some((item) => item.id === id)).length;
  }

  return (
    <div className="stack">
      <header className="page-head"><div><h1>Navigation</h1><p className="lede">Header and footer links, plus journal categories and tags.</p></div></header>
      <Guide show={guides} tone="structure" title="Structure is the map">Menus change how visitors move. Categories and tags organize journal entries.</Guide>
      {!writable && <Locked role={role} need="This role cannot change navigation." />}
      <div className="stack">
        {items.map((item, index) => (
          <div className="menu-row" key={`${item.id || "new"}-${index}`}>
            <input disabled={!writable} value={item.label} aria-label="Link label" onChange={(event) => setItems(items.map((row, i) => (i === index ? { ...row, label: event.target.value } : row)))} />
            <input disabled={!writable} value={item.href} aria-label="Link address" onChange={(event) => setItems(items.map((row, i) => (i === index ? { ...row, href: event.target.value } : row)))} />
            <select disabled={!writable} value={item.placement || "header"} aria-label="Placement" onChange={(event) => setItems(items.map((row, i) => (i === index ? { ...row, placement: event.target.value } : row)))}>
              <option value="header">Header</option>
              <option value="footer">Footer</option>
              <option value="both">Header and footer</option>
            </select>
            <div className="toolbar">
              <button type="button" className="icon-btn" disabled={!writable} aria-label="Move up" onClick={() => move(index, index - 1)}><Icons.up /></button>
              <button type="button" className="icon-btn" disabled={!writable} aria-label="Move down" onClick={() => move(index, index + 1)}><Icons.down /></button>
              <button type="button" className="btn danger" disabled={!writable} onClick={() => setItems(items.filter((_, i) => i !== index))}>Remove</button>
            </div>
          </div>
        ))}
      </div>
      <div className="toolbar">
        <button type="button" className="btn" disabled={!writable} onClick={() => setItems([...items, { label: "New link", href: "/", placement: "header" }])}>Add link</button>
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveMenu(items), "Navigation saved.")}>Save navigation</button>
      </div>
      <div className="split-2">
        <section className="panel stack">
          <h2>Categories</h2>
          {data.categories.map((item) => (
            <div className="toolbar" key={item.id}><span>{item.name}</span><span className="num">{counts("category", item.id)}</span><button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deleteCategory(item.id))}>Remove</button></div>
          ))}
          <input disabled={!writable} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="New category" />
          <button type="button" className="btn" disabled={!writable} onClick={() => run(async () => { await api.addCategory(category); setCategory(""); })}>Add category</button>
        </section>
        <section className="panel stack">
          <h2>Tags</h2>
          {data.tags.map((item) => (
            <div className="toolbar" key={item.id}><span>{item.name}</span><span className="num">{counts("tag", item.id)}</span><button type="button" className="btn danger" disabled={!writable} onClick={() => run(() => api.deleteTag(item.id))}>Remove</button></div>
          ))}
          <input disabled={!writable} value={tag} onChange={(event) => setTag(event.target.value)} placeholder="New tag" />
          <button type="button" className="btn" disabled={!writable} onClick={() => run(async () => { await api.addTag(tag); setTag(""); })}>Add tag</button>
        </section>
      </div>
    </div>
  );
}

function AppearanceView({ data, guides, role, run, saveRef, setSaveState, xray, setXray, previewPath, setPreviewPath, xrayCard, navigate }) {
  const writable = role === "admin";
  const [look, setLook] = useState(data.appearance);
  const [css, setCss] = useState(data.childCss);
  const [device, setDevice] = useState("desktop");
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(520);
  useEffect(() => setLook(data.appearance), [data.appearance]);
  useEffect(() => setCss(data.childCss), [data.childCss]);
  useEffect(() => {
    saveRef.current = () => run(async () => { await api.saveAppearance(look); await api.saveChildCss(css); }, "Appearance saved.");
    return () => { saveRef.current = null; };
  });
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return undefined;
    const update = () => setStageWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const themes = [
    { id: "editorial-print", name: "Editorial Print", note: "Paper, serif text, and magazine rules." },
    { id: "swiss-grid", name: "Swiss Grid", note: "Black rules, uppercase navigation, poster measure." },
    { id: "warm-studio", name: "Warm Studio", note: "Soft paper, rounded panels, a warmer studio voice." },
  ];
  const deviceWidth = device === "mobile" ? 390 : device === "tablet" ? 768 : 1280;
  const previewScale = Math.min(1, Math.max(0.28, (stageWidth - 24) / deviceWidth));

  return (
    <div className="stack">
      <header className="page-head"><div><h1>Appearance</h1><p className="lede">Theme, type, and the small CSS layer on top.</p></div></header>
      <Guide show={guides} tone="design" title="Design is the outfit">Switching themes changes layout and type. The words stay the same.</Guide>
      {!writable && <Locked role={role} need="Only Admin can change appearance." />}
      <div className="design-layout">
        <div className="stack">
          <div className="theme-picks">
            {themes.map((theme) => (
              <button
                key={theme.id}
                type="button"
                className={`theme-card ${look.theme === theme.id ? "active" : ""}`}
                disabled={!writable}
                onClick={() => {
                  const next = { ...look, theme: theme.id, ...(THEME_DEFAULTS[theme.id] || {}) };
                  setLook(next);
                  setSaveState("Saving");
                  run(() => api.saveAppearance(next), `${theme.name} is active.`);
                }}
              >
                <div className={`theme-swatch swatch-${theme.id}`} />
                <strong>{theme.name}</strong>
                <p>{theme.note}</p>
              </button>
            ))}
          </div>
          <section className="panel stack">
            <h2>Brand</h2>
            <label>Studio name<input disabled={!writable} value={look.studioName || ""} onChange={(event) => setLook({ ...look, studioName: event.target.value })} /></label>
            <label>Tagline<input disabled={!writable} value={look.tagline || ""} onChange={(event) => setLook({ ...look, tagline: event.target.value })} /></label>
            <label>Accent
              <input disabled={!writable} type="color" value={look.accent || "#9a3412"} onChange={(event) => setLook({ ...look, accent: event.target.value })} />
            </label>
            <div className="swatch-row">
              {["#141413", "#9a3412", "#0f766e", "#1d4e89", "#b4532a"].map((color) => (
                <button key={color} type="button" className="swatch-dot" style={{ background: color }} disabled={!writable} aria-label={color} onClick={() => setLook({ ...look, accent: color })} />
              ))}
            </div>
            <label>Logo
              <select disabled={!writable} value={look.logoMediaId || ""} onChange={(event) => setLook({ ...look, logoMediaId: event.target.value ? Number(event.target.value) : null })}>
                <option value="">No logo</option>
                {data.media.map((item) => <option key={item.id} value={item.id}>{item.originalName}</option>)}
              </select>
            </label>
            <label>Footer line<input disabled={!writable} value={look.footerText || ""} onChange={(event) => setLook({ ...look, footerText: event.target.value })} /></label>
            <label className="toggle"><input disabled={!writable} type="checkbox" checked={look.showHeader !== false} onChange={(event) => setLook({ ...look, showHeader: event.target.checked })} /> Header</label>
            <label className="toggle"><input disabled={!writable} type="checkbox" checked={look.showFooter !== false} onChange={(event) => setLook({ ...look, showFooter: event.target.checked })} /> Footer</label>
            <label className="toggle"><input disabled={!writable} type="checkbox" checked={look.showSidebar !== false} onChange={(event) => setLook({ ...look, showSidebar: event.target.checked })} /> Sidebar</label>
          </section>
          <section className="panel stack">
            <h2>Type and spacing</h2>
            <label>Type pairing
              <select disabled={!writable} value={look.typePairing || "editorial"} onChange={(event) => setLook({ ...look, typePairing: event.target.value })}>
                <option value="editorial">Editorial serif</option>
                <option value="swiss">Swiss sans</option>
                <option value="warm">Warm mixed</option>
              </select>
            </label>
            <label>Type scale
              <select disabled={!writable} value={look.typeScale || "regular"} onChange={(event) => setLook({ ...look, typeScale: event.target.value })}>
                <option value="compact">Compact</option>
                <option value="regular">Regular</option>
                <option value="generous">Generous</option>
              </select>
            </label>
            <label>Corner radius <span className="num">{look.radius ?? 0}px</span>
              <input disabled={!writable} type="range" min="0" max="24" value={look.radius ?? 0} onChange={(event) => setLook({ ...look, radius: Number(event.target.value) })} />
            </label>
            <label>Spacing density
              <select disabled={!writable} value={look.density || "regular"} onChange={(event) => setLook({ ...look, density: event.target.value })}>
                <option value="compact">Compact</option>
                <option value="regular">Regular</option>
                <option value="roomy">Roomy</option>
              </select>
            </label>
            <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveAppearance(look), "Appearance saved.")}>Save appearance</button>
          </section>
          <section className="panel stack">
            <h2>Child theme CSS</h2>
            <Guide show={guides} tone="design" title="Why a child theme?">Extra CSS sits on top of the theme, so the original theme stays intact.</Guide>
            <div className="snippet-row">
              {CSS_SNIPPETS.map((snippet) => (
                <button key={snippet.label} type="button" className="btn" disabled={!writable} onClick={() => setCss((current) => `${current || ""}${snippet.css}`)}>{snippet.label}</button>
              ))}
            </div>
            <textarea className="css-editor" disabled={!writable} value={css} onChange={(event) => setCss(event.target.value)} spellCheck="false" />
            <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveChildCss(css), "Child theme CSS saved.")}>Save CSS</button>
          </section>
        </div>
        <PreviewPane stageRef={stageRef} device={device} setDevice={setDevice} deviceWidth={deviceWidth} previewScale={previewScale} previewPath={previewPath} setPreviewPath={setPreviewPath} data={data} xray={xray} setXray={setXray} guides={guides} xrayCard={xrayCard} navigate={navigate} />
      </div>
    </div>
  );
}

function PluginsView({ data, guides, role, run }) {
  const writable = role === "admin";
  const [widgets, setWidgets] = useState(data.widgets);
  useEffect(() => setWidgets(data.widgets), [data.widgets]);
  return (
    <div className="stack">
      <header className="page-head"><div><h1>Extras</h1><p className="lede">Modules that change the public site without rewriting pages.</p></div></header>
      <Guide show={guides} tone="extras" title="Extras sit on top">Turning a module off does not delete pages or journal entries.</Guide>
      {!writable && <Locked role={role} need="Only Admin can change extras." />}
      <div className="module-grid">
        {data.plugins.map((plugin) => (
          <article className="module-card" key={plugin.id}>
            <div>
              <span className="badge badge-extras">Extra</span>
              <h2>{plugin.name}</h2>
              <p>{plugin.description}</p>
            </div>
            <label className="switch">
              <input type="checkbox" disabled={!writable} checked={plugin.enabled} onChange={(event) => run(() => api.savePlugin(plugin.id, { enabled: event.target.checked }), `${plugin.name} ${event.target.checked ? "on" : "off"}.`)} />
              <span />
            </label>
          </article>
        ))}
      </div>
      <section className="panel stack">
        <h2>Sidebar widgets</h2>
        {widgets.map((widget, index) => (
          <article className="widget-row" key={widget.id}>
            <strong>{widget.name}</strong>
            <label className="switch">
              <input type="checkbox" disabled={!writable} checked={widget.enabled} onChange={(event) => setWidgets(widgets.map((item) => item.id === widget.id ? { ...item, enabled: event.target.checked } : item))} />
              <span />
            </label>
            <div className="toolbar">
              <button type="button" className="icon-btn" disabled={!writable} aria-label="Move up" onClick={() => {
                if (index === 0) return;
                const next = [...widgets];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                setWidgets(next);
              }}><Icons.up /></button>
              <button type="button" className="icon-btn" disabled={!writable} aria-label="Move down" onClick={() => {
                if (index === widgets.length - 1) return;
                const next = [...widgets];
                [next[index + 1], next[index]] = [next[index], next[index + 1]];
                setWidgets(next);
              }}><Icons.down /></button>
            </div>
          </article>
        ))}
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveWidgets(widgets), "Widgets saved.")}>Save widgets</button>
      </section>
    </div>
  );
}

function SettingsView({ data, guides, role, run, refresh, setModal }) {
  const writable = role === "admin";
  const [seo, setSeo] = useState(data.seo);
  const fileRef = useRef(null);
  useEffect(() => setSeo(data.seo), [data.seo]);

  async function downloadBackup() {
    const backup = await api.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "babbled-studio-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="stack">
      <header className="page-head"><div><h1>Settings</h1><p className="lede">Site identity, search defaults, roles, and studio data.</p></div></header>
      <Guide show={guides} tone="settings" title="Settings are the studio keys">Search labels and roles decide how the site is found and who can change it.</Guide>
      <section className="panel stack">
        <h2>Site identity and SEO</h2>
        <label>Site title<input disabled={!writable} value={seo.siteTitle || ""} onChange={(event) => setSeo({ ...seo, siteTitle: event.target.value })} /></label>
        <label>Title separator<input disabled={!writable} value={seo.titleSeparator || ""} onChange={(event) => setSeo({ ...seo, titleSeparator: event.target.value })} /></label>
        <label>Default description <span className="num">{(seo.defaultDescription || "").length}/160</span>
          <textarea disabled={!writable} rows={3} value={seo.defaultDescription || ""} onChange={(event) => setSeo({ ...seo, defaultDescription: event.target.value })} />
        </label>
        <button type="button" className="btn primary" disabled={!writable} onClick={() => run(() => api.saveSeo(seo), "SEO defaults saved.")}>Save SEO defaults</button>
      </section>
      <section className="panel stack">
        <h2>Role preview</h2>
        <RoleSwitch role={data.role} onChange={async (next) => { setStoredRole(next); await api.setRole(next); await refresh(); }} />
        <div className="role-grid">
          {Object.entries(ROLE_COPY).map(([id, copy]) => (
            <article key={id} className={`role-card ${data.role === id ? "active" : ""}`}>
              <strong>{id[0].toUpperCase() + id.slice(1)}</strong>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="panel stack">
        <h2>Studio data</h2>
        <div className="toolbar">
          <button type="button" className="btn" onClick={() => downloadBackup().catch((err) => setModal(<ConfirmModal title="Export failed" body={err.message} confirm="Close" onCancel={() => setModal(null)} onConfirm={() => setModal(null)} />))}>Export JSON backup</button>
          <label className="btn">
            Import JSON backup
            <input ref={fileRef} type="file" accept="application/json" hidden disabled={!writable} onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              await run(() => api.importBackup(JSON.parse(text)), "Backup imported.");
              event.target.value = "";
            }} />
          </label>
        </div>
        <button
          type="button"
          className="btn danger"
          disabled={!writable}
          onClick={() => setModal(
            <ConfirmModal
              title="Reset to starter demo?"
              body="This replaces the current studio copy in this browser with the BaBBled starter set."
              confirm="Reset studio"
              onCancel={() => setModal(null)}
              onConfirm={() => run(async () => { await api.reset(); setStoredRole("admin"); setModal(null); }, "Starter studio restored.")}
            />
          )}
        >
          Reset to Starter Demo
        </button>
      </section>
    </div>
  );
}

function ConfirmModal({ title, body, confirm, onCancel, onConfirm }) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="confirm" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="toolbar">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn danger" onClick={onConfirm}>{confirm}</button>
        </div>
      </div>
    </div>
  );
}

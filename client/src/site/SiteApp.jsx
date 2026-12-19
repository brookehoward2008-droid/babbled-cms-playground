import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, pagePath, pluginOn, readingMinutes } from "../api.js";

const XRAY = {
  header: {
    label: "Header",
    color: "design",
    text: "This is your Header. It lives in the Theme, so changing the studio name or logo here updates every page at once.",
    jump: "/admin/appearance",
  },
  nav: {
    label: "Nav Menu",
    color: "structure",
    text: "This is the Navigation Menu. It is the map of the site. Adding or moving a link changes how visitors travel, not the words on a page.",
    jump: "/admin/menus",
  },
  content: {
    label: "Page / Post Content",
    color: "content",
    text: "This is the main content. Pages and posts live in the database. A theme can change the clothes, but these words stay the same.",
    jump: "/admin/pages",
  },
  sidebar: {
    label: "Sidebar Widgets",
    color: "extras",
    text: "These are Sidebar Widgets. They are small extra cards, like Recent Posts or a newsletter box, and you can turn them on, off, or reorder them.",
    jump: "/admin/plugins",
  },
  footer: {
    label: "Footer",
    color: "design",
    text: "This is the Footer. Like the header, it belongs to the Theme and layout, so one edit can update the bottom of every page.",
    jump: "/admin/appearance",
  },
  seo: {
    label: "SEO Snippet",
    color: "settings",
    text: "This is the SEO snippet. Visitors do not see it on the page. Google uses the title and description as the label in search results.",
    jump: "/admin/seo",
  },
};

function useSite() {
  const [site, setSite] = useState(null);
  const [error, setError] = useState("");

  async function reload() {
    try {
      setSite(await api.site());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  return { site, error, reload };
}

function Blocks({ blocks, mediaById }) {
  return (
    <div className="blocks">
      {(blocks || []).map((block, index) => {
        if (block.type === "heading") {
          const Tag = block.level === 1 ? "h1" : "h2";
          return <Tag key={index}>{block.text}</Tag>;
        }
        if (block.type === "image") {
          const media = mediaById?.[block.mediaId];
          if (!media) return null;
          return (
            <figure key={index}>
              <img src={media.url} alt={media.alt || ""} />
              {(block.caption || media.caption) && <figcaption>{block.caption || media.caption}</figcaption>}
            </figure>
          );
        }
        if (block.type === "callout") {
          return (
            <aside className="callout" key={index}>
              {block.text}
            </aside>
          );
        }
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

function XrayFrame({ region, xray, selected, onSelect, children, className = "" }) {
  if (!xray) return <div className={className}>{children}</div>;
  const meta = XRAY[region];
  return (
    <div
      className={`xray-region xray-${meta.color} ${selected === region ? "is-selected" : ""} ${className}`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onSelect(region);
      }}
    >
      <button type="button" className={`xray-tag tag-${meta.color}`}>
        {meta.label}
      </button>
      {children}
    </div>
  );
}

function Sidebar({ site }) {
  const widgets = (site.widgets || []).filter((widget) => widget.enabled);
  if (!site.appearance?.showSidebar || widgets.length === 0) return null;
  return (
    <aside className="site-sidebar">
      {widgets.map((widget) => {
        if (widget.id === "about-studio") {
          return (
            <section className="widget" key={widget.id}>
              <h2>{widget.settings.title || "About the studio"}</h2>
              <p>{widget.settings.body}</p>
            </section>
          );
        }
        if (widget.id === "recent-posts") {
          const count = Number(widget.settings.count || 3);
          return (
            <section className="widget" key={widget.id}>
              <h2>{widget.settings.title || "From the journal"}</h2>
              <ul>
                {site.posts.slice(0, count).map((post) => (
                  <li key={post.id}>
                    <Link to={`/journal/${post.slug}`}>{post.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        if (widget.id === "category-list") {
          return (
            <section className="widget" key={widget.id}>
              <h2>{widget.settings.title || "Categories"}</h2>
              <ul>
                {site.categories.map((category) => (
                  <li key={category.id}>{category.name}</li>
                ))}
              </ul>
            </section>
          );
        }
        return (
          <section className="widget" key={widget.id}>
            <h2>{widget.settings.title || "Studio notes"}</h2>
            <p>{widget.settings.body}</p>
            <NewsletterButton label={widget.settings.button || "Keep me posted"} />
          </section>
        );
      })}
    </aside>
  );
}

function Portfolio({ site }) {
  const [filter, setFilter] = useState("All");
  const categories = ["All", ...new Set(site.projects.map((project) => project.category))];
  const showFilter = pluginOn(site, "portfolio-filter");
  const projects = site.projects.filter((project) => filter === "All" || project.category === filter);
  return (
    <div>
      {showFilter && (
        <div className="filter-row" role="tablist" aria-label="Portfolio filters">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className={filter === category ? "is-on" : ""}
              onClick={() => setFilter(category)}
            >
              {category}
            </button>
          ))}
        </div>
      )}
      <div className="project-grid">
        {projects.map((project) => {
          const media = site.mediaById[project.mediaId];
          return (
            <article className="project-card" key={project.id}>
              {media && <img src={media.url} alt={media.alt || project.title} />}
              <p className="eyebrow">
                {project.category} · {project.year}
              </p>
              <h2>{project.title}</h2>
              <p>{project.summary}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function ContactForm() {
  const [status, setStatus] = useState("");
  async function onSubmit(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api.sendContact({
        name: form.get("name"),
        email: form.get("email"),
        message: form.get("message"),
      });
      formEl.reset();
      setStatus("Thank you. The studio has the note.");
    } catch (err) {
      setStatus(err.message);
    }
  }
  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <label>
        Name
        <input name="name" required />
      </label>
      <label>
        Email
        <input name="email" type="email" required />
      </label>
      <label>
        Message
        <textarea name="message" rows="5" required />
      </label>
      <button type="submit" className="site-button">
        Send to the studio
      </button>
      {status && <p className="form-status">{status}</p>}
    </form>
  );
}

function ShareButtons({ title }) {
  const url = typeof window !== "undefined" ? window.location.href : "";
  const [copied, setCopied] = useState(false);
  return (
    <div className="share-row">
      <span>Share</span>
      <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">
        Post
      </a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard?.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}

function NewsletterButton({ label }) {
  const [joined, setJoined] = useState(false);
  return (
    <button type="button" className="site-button" onClick={() => setJoined(true)}>
      {joined ? "You are on the list" : label}
    </button>
  );
}

function menuTarget(href, embed) {
  if (!embed) return href;
  return `${href}${href.includes("?") ? "&" : "?"}embed=1`;
}

export default function SiteApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { site, error, reload } = useSite();
  const params = new URLSearchParams(location.search);
  const embed = params.get("embed") === "1";
  const [xray, setXray] = useState(params.get("xray") === "1");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    function onMessage(event) {
      if (event.data?.type === "cms-preview") {
        if (typeof event.data.xray === "boolean") setXray(event.data.xray);
        if (event.data.reload) reload();
        if (event.data.path && event.data.path !== location.pathname) {
          navigate(`${event.data.path}?embed=1${event.data.xray ? "&xray=1" : ""}`);
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [location.pathname, navigate]);

  const view = useMemo(() => {
    if (!site) return null;
    const path = location.pathname;
    if (path === "/journal") return { kind: "journal" };
    if (path.startsWith("/journal/")) {
      const slug = path.slice("/journal/".length);
      return { kind: "post", post: site.posts.find((post) => post.slug === slug) };
    }
    const slug = path === "/" ? "home" : path.slice(1);
    return { kind: "page", page: site.pages.find((page) => page.slug === slug) };
  }, [site, location.pathname]);

  useEffect(() => {
    if (!site || !view) return;
    const seo = site.seo || {};
    let title = seo.siteTitle || "BaBBled LLC";
    let description = seo.defaultDescription || "";
    if (view.kind === "page" && view.page) {
      title = view.page.seoTitle || `${view.page.title} ${seo.titleSeparator || "—"} ${seo.siteTitle || "BaBBled LLC"}`;
      description = view.page.seoDescription || description;
    }
    if (view.kind === "post" && view.post) {
      title = view.post.seoTitle || `${view.post.title} ${seo.titleSeparator || "—"} ${seo.siteTitle || "BaBBled LLC"}`;
      description = view.post.seoDescription || view.post.excerpt || description;
    }
    if (view.kind === "journal") {
      title = `Journal ${seo.titleSeparator || "—"} ${seo.siteTitle || "BaBBled LLC"}`;
    }
    document.title = title;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "description");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", description);
  }, [site, view]);

  function selectRegion(region) {
    setSelected(region);
    const payload = { type: "xray-select", region, ...XRAY[region] };
    if (window.parent && window.parent !== window) window.parent.postMessage(payload, "*");
  }

  if (error) return <p className="site-error">{error}</p>;
  if (!site || !view) return <p className="site-loading">Opening the studio…</p>;

  const theme = site.appearance?.theme || "editorial-print";
  const accent = site.appearance?.accent || "#9a3412";
  const seoTitle =
    view.kind === "post"
      ? view.post?.seoTitle || view.post?.title
      : view.kind === "page"
        ? view.page?.seoTitle || view.page?.title
        : "Journal — BaBBled LLC";
  const seoDescription =
    view.kind === "post"
      ? view.post?.seoDescription || view.post?.excerpt
      : view.kind === "page"
        ? view.page?.seoDescription
        : site.seo?.defaultDescription;

  return (
    <div
      className={`site theme-${theme} ${embed ? "is-embed" : ""} ${xray ? "xray-on" : ""}`}
      style={{ "--accent": accent }}
    >
      <style>{site.childCss || ""}</style>
      {xray && (
        <XrayFrame region="seo" xray={xray} selected={selected} onSelect={selectRegion} className="seo-snippet">
          <p className="seo-url">babbled.studio{location.pathname === "/" ? "" : location.pathname}</p>
          <p className="seo-title">{seoTitle}</p>
          <p className="seo-desc">{seoDescription}</p>
        </XrayFrame>
      )}

      {site.appearance?.showHeader !== false && (
        <XrayFrame region="header" xray={xray} selected={selected} onSelect={selectRegion}>
          <header className="site-header">
            <Link to={embed ? "/?embed=1" : "/"} className="brand">
              {site.logo && <img src={site.logo.url} alt={site.logo.alt || site.appearance.studioName} />}
              <span>
                <strong>{site.appearance.studioName}</strong>
                <em>{site.appearance.tagline}</em>
              </span>
            </Link>
          </header>
        </XrayFrame>
      )}

      <XrayFrame region="nav" xray={xray} selected={selected} onSelect={selectRegion}>
        <nav className="site-nav" aria-label="Main">
          {site.menu.map((item) => (
            <NavLink
              key={item.id}
              to={menuTarget(item.href, embed)}
              end={item.href === "/"}
              className={({ isActive }) => (isActive ? "is-current" : undefined)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </XrayFrame>

      <div className={`site-shell ${site.appearance?.showSidebar ? "has-sidebar" : ""}`}>
        <XrayFrame region="content" xray={xray} selected={selected} onSelect={selectRegion} className="site-main">
          <main>
            {view.kind === "page" && view.page && (
              <>
                <Blocks blocks={view.page.blocks} mediaById={site.mediaById} />
                {view.page.slug === "portfolio" && <Portfolio site={site} />}
                {view.page.slug === "contact" && pluginOn(site, "contact-form") && <ContactForm />}
                {view.page.slug === "contact" && !pluginOn(site, "contact-form") && (
                  <p className="quiet-note">Write to the studio at hello@babbled.studio.</p>
                )}
              </>
            )}
            {view.kind === "page" && !view.page && <p>This page is not published.</p>}
            {view.kind === "journal" && (
              <>
                <h1>Journal</h1>
                <p>Dated notes from the studio about print, type, and the page.</p>
                <div className="journal-list">
                  {site.posts.map((post) => (
                    <article key={post.id}>
                      <p className="eyebrow">{new Date(post.publishedAt).toLocaleDateString()}</p>
                      <h2>
                        <Link to={embed ? `/journal/${post.slug}?embed=1` : `/journal/${post.slug}`}>{post.title}</Link>
                      </h2>
                      <p>{post.excerpt}</p>
                    </article>
                  ))}
                </div>
              </>
            )}
            {view.kind === "post" && view.post && (
              <article className="post-article">
                <p className="eyebrow">
                  {new Date(view.post.publishedAt).toLocaleDateString()}
                  {pluginOn(site, "reading-time") && ` · ${readingMinutes(view.post.blocks)} min read`}
                </p>
                <h1>{view.post.title}</h1>
                <p className="post-meta">
                  {view.post.categories.map((category) => category.name).join(", ")}
                  {view.post.tags.length > 0 && ` · ${view.post.tags.map((tag) => tag.name).join(", ")}`}
                </p>
                {view.post.featuredMedia && (
                  <figure>
                    <img src={view.post.featuredMedia.url} alt={view.post.featuredMedia.alt || ""} />
                  </figure>
                )}
                <Blocks blocks={view.post.blocks} mediaById={site.mediaById} />
                {pluginOn(site, "social-share") && <ShareButtons title={view.post.title} />}
              </article>
            )}
            {view.kind === "post" && !view.post && <p>This journal entry is not published.</p>}
          </main>
        </XrayFrame>

        {site.appearance?.showSidebar && (
          <XrayFrame region="sidebar" xray={xray} selected={selected} onSelect={selectRegion}>
            <Sidebar site={site} />
          </XrayFrame>
        )}
      </div>

      {site.appearance?.showFooter !== false && (
        <XrayFrame region="footer" xray={xray} selected={selected} onSelect={selectRegion}>
          <footer className="site-footer">
            <p>{site.appearance.footerText}</p>
          </footer>
        </XrayFrame>
      )}

      {xray && selected && window.parent === window && (
        <div className="xray-local-card">
          <strong>{XRAY[selected].label}</strong>
          <p>{XRAY[selected].text}</p>
        </div>
      )}

      {!embed && (
        <Link className="studio-door" to="/admin">
          Open CMS
        </Link>
      )}
    </div>
  );
}

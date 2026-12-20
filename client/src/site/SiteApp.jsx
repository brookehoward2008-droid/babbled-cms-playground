import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, pluginOn, readingMinutes } from "../api.js";
import { renderInline } from "../format.js";

const XRAY = {
  header: { label: "Header", color: "design", text: "Header and brand live in Design. One change updates every page.", jump: "/admin/appearance" },
  nav: { label: "Navigation", color: "structure", text: "The menu is Structure. It changes how visitors move, not the words on a page.", jump: "/admin/menus" },
  content: { label: "Content", color: "content", text: "Pages, posts, and projects live in Content.", jump: "/admin/pages" },
  sidebar: { label: "Sidebar", color: "extras", text: "Sidebar widgets are Extras.", jump: "/admin/plugins" },
  footer: { label: "Footer", color: "design", text: "The footer belongs to Design and layout.", jump: "/admin/appearance" },
  seo: { label: "SEO", color: "settings", text: "Search title and description live in Settings.", jump: "/admin/settings" },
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

function Inline({ text }) {
  return <span dangerouslySetInnerHTML={{ __html: renderInline(text) }} />;
}

function Blocks({ blocks, mediaById }) {
  return (
    <div className="blocks">
      {(blocks || []).map((block, index) => {
        if (block.type === "heading") {
          const Tag = block.level === 1 ? "h1" : block.level === 3 ? "h3" : "h2";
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
        if (block.type === "quote" || block.type === "callout") {
          return (
            <blockquote className="pull-quote" key={index}>
              <Inline text={block.text} />
            </blockquote>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={index}>
              {(block.items || []).filter(Boolean).map((item, itemIndex) => (
                <li key={itemIndex}><Inline text={item} /></li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            <Inline text={block.text} />
          </p>
        );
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
      <button type="button" className={`xray-tag tag-${meta.color}`}>{meta.label}</button>
      {children}
    </div>
  );
}

function menuItems(site, placement) {
  return (site.menu || []).filter((item) => {
    const where = item.placement || "header";
    return where === placement || where === "both";
  });
}

function menuTarget(href, embed) {
  if (!embed) return href;
  return `${href}${href.includes("?") ? "&" : "?"}embed=1`;
}

function Sidebar({ site, embed }) {
  const widgets = (site.widgets || []).filter((widget) => widget.enabled);
  if (!site.appearance?.showSidebar || widgets.length === 0) return null;
  return (
    <aside className="site-sidebar">
      {widgets.map((widget) => {
        if (widget.id === "recent-posts") {
          const count = Number(widget.settings.count || 3);
          return (
            <section className="widget" key={widget.id}>
              <h2>{widget.settings.title || "From the journal"}</h2>
              <ul>
                {site.posts.slice(0, count).map((post) => (
                  <li key={post.id}>
                    <Link to={embed ? `/journal/${post.slug}?embed=1` : `/journal/${post.slug}`}>{post.title}</Link>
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
            <h2>{widget.settings.title || widget.name}</h2>
            <p>{widget.settings.body}</p>
          </section>
        );
      })}
    </aside>
  );
}

function Portfolio({ site, embed }) {
  const [filter, setFilter] = useState("All");
  const categories = ["All", ...new Set(site.projects.map((project) => project.category))];
  const showFilter = pluginOn(site, "portfolio-filter");
  const projects = site.projects.filter((project) => filter === "All" || project.category === filter);
  return (
    <div>
      {showFilter && (
        <div className="filter-row" role="tablist" aria-label="Portfolio filters">
          {categories.map((category) => (
            <button key={category} type="button" className={filter === category ? "is-on" : ""} onClick={() => setFilter(category)}>
              {category}
            </button>
          ))}
        </div>
      )}
      <div className="project-grid">
        {projects.map((project) => {
          const media = site.mediaById[project.mediaId];
          const href = embed ? `/work/${project.slug}?embed=1` : `/work/${project.slug}`;
          return (
            <article className="project-card" key={project.id}>
              <Link to={href} className="project-link">
                {media && <img src={media.url} alt={media.alt || project.title} />}
                <p className="eyebrow">{project.category} · {project.year}</p>
                <h2>{project.title}</h2>
                <p>{project.summary}</p>
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function InquiryForm() {
  const [status, setStatus] = useState("");
  async function onSubmit(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api.sendContact({ name: form.get("name"), email: form.get("email"), message: form.get("message") });
      formEl.reset();
      setStatus("Thank you. The studio has the note.");
    } catch (err) {
      setStatus(err.message);
    }
  }
  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <label>Name<input name="name" required /></label>
      <label>Email<input name="email" type="email" required /></label>
      <label>Project note<textarea name="message" rows="5" required /></label>
      <button type="submit" className="site-button">Send inquiry</button>
      {status && <p className="form-status">{status}</p>}
    </form>
  );
}

function NewsletterForm({ plugin }) {
  const [status, setStatus] = useState("");
  async function onSubmit(event) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const email = new FormData(formEl).get("email");
    try {
      await api.subscribe({ email });
      formEl.reset();
      setStatus("You are on the studio list.");
    } catch (err) {
      setStatus(err.message);
    }
  }
  return (
    <form className="newsletter-form" onSubmit={onSubmit}>
      <div>
        <strong>{plugin?.settings?.title || "Studio notes"}</strong>
        <p>{plugin?.settings?.body || "A short letter when a new print study is posted."}</p>
      </div>
      <label>
        Email
        <input name="email" type="email" required placeholder="studio@example.com" />
      </label>
      <button type="submit" className="site-button">Subscribe</button>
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
      <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">Post</a>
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

function Related({ site, post, embed }) {
  if (!pluginOn(site, "related-work")) return null;
  const posts = site.posts.filter((item) => item.id !== post?.id).slice(0, 2);
  const projects = site.projects.slice(0, 2);
  return (
    <section className="related-work">
      <h2>Related work</h2>
      <div className="related-grid">
        {posts.map((item) => (
          <Link key={`post-${item.id}`} to={embed ? `/journal/${item.slug}?embed=1` : `/journal/${item.slug}`}>
            <span className="eyebrow">Journal</span>
            <strong>{item.title}</strong>
          </Link>
        ))}
        {projects.map((item) => (
          <Link key={`project-${item.id}`} to={embed ? `/work/${item.slug}?embed=1` : `/work/${item.slug}`}>
            <span className="eyebrow">{item.category}</span>
            <strong>{item.title}</strong>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ReadingProgress({ active }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    function onScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [active]);
  if (!active) return null;
  return <div className="reading-progress" style={{ width: `${progress}%` }} aria-hidden="true" />;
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
    setXray(params.get("xray") === "1");
  }, [location.search]);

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
    if (path.startsWith("/work/")) {
      const slug = path.slice("/work/".length);
      return { kind: "project", project: site.projects.find((project) => project.slug === slug) };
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
    if (view.kind === "project" && view.project) {
      title = `${view.project.title} ${seo.titleSeparator || "—"} ${seo.siteTitle || "BaBBled LLC"}`;
      description = view.project.summary || description;
    }
    if (view.kind === "journal") title = `Journal ${seo.titleSeparator || "—"} ${seo.siteTitle || "BaBBled LLC"}`;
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
  const announcement = site.plugins?.find((plugin) => plugin.id === "announcement-bar");
  const newsletter = site.plugins?.find((plugin) => plugin.id === "newsletter-capture");
  const radius = Number(site.appearance?.radius ?? 0);
  const density = site.appearance?.density || "regular";
  const scale = site.appearance?.typeScale || "regular";
  const pairing = site.appearance?.typePairing || "editorial";
  const seoTitle =
    view.kind === "post" ? view.post?.seoTitle || view.post?.title
      : view.kind === "project" ? view.project?.title
        : view.kind === "page" ? view.page?.seoTitle || view.page?.title
          : "Journal — BaBBled LLC";
  const seoDescription =
    view.kind === "post" ? view.post?.seoDescription || view.post?.excerpt
      : view.kind === "project" ? view.project?.summary
        : view.kind === "page" ? view.page?.seoDescription
          : site.seo?.defaultDescription;

  return (
    <div
      className={`site theme-${theme} pair-${pairing} scale-${scale} density-${density} ${embed ? "is-embed" : ""} ${xray ? "xray-on" : ""}`}
      style={{ "--accent": accent, "--radius": `${radius}px` }}
    >
      <style>{site.childCss || ""}</style>
      <ReadingProgress active={pluginOn(site, "reading-progress") && view.kind === "post"} />

      {xray && (
        <XrayFrame region="seo" xray={xray} selected={selected} onSelect={selectRegion} className="seo-snippet">
          <p className="seo-url">babbled.studio{location.pathname === "/" ? "" : location.pathname}</p>
          <p className="seo-title">{seoTitle}</p>
          <p className="seo-desc">{seoDescription}</p>
        </XrayFrame>
      )}

      {announcement?.enabled && announcement.settings?.text && (
        <div className="announce-bar">{announcement.settings.text}</div>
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
            {!embed && <Link className="studio-admin-link" to="/admin">Studio Admin</Link>}
          </header>
        </XrayFrame>
      )}

      <XrayFrame region="nav" xray={xray} selected={selected} onSelect={selectRegion}>
        <nav className="site-nav" aria-label="Main">
          {menuItems(site, "header").map((item) => (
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
                {view.page.slug === "home" && (
                  <section className="hero">
                    <p className="eyebrow">BaBBled LLC</p>
                    <Blocks blocks={view.page.blocks.slice(0, 2)} mediaById={site.mediaById} />
                    <div className="hero-actions">
                      <Link className="site-button" to={embed ? "/portfolio?embed=1" : "/portfolio"}>View selected work</Link>
                      <Link className="text-link" to={embed ? "/contact?embed=1" : "/contact"}>Start a project</Link>
                    </div>
                  </section>
                )}
                {view.page.slug !== "home" && <Blocks blocks={view.page.blocks} mediaById={site.mediaById} />}
                {view.page.slug === "home" && (
                  <section className="home-work">
                    <div className="section-head">
                      <h2>Selected work</h2>
                      <Link to={embed ? "/portfolio?embed=1" : "/portfolio"}>All projects</Link>
                    </div>
                    <Portfolio site={site} embed={embed} />
                  </section>
                )}
                {view.page.slug === "home" && view.page.blocks.length > 2 && (
                  <Blocks blocks={view.page.blocks.slice(2)} mediaById={site.mediaById} />
                )}
                {view.page.slug === "portfolio" && <Portfolio site={site} embed={embed} />}
                {view.page.slug === "contact" && pluginOn(site, "contact-form") && <InquiryForm />}
                {view.page.slug === "contact" && !pluginOn(site, "contact-form") && (
                  <p className="quiet-note">Write to the studio at hello@babbled.studio.</p>
                )}
              </>
            )}
            {view.kind === "page" && !view.page && <p>This page is not published.</p>}
            {view.kind === "journal" && (
              <>
                <h1>Journal</h1>
                <p className="lede">Dated notes from the studio about print, type, and the page.</p>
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
                <Related site={site} post={view.post} embed={embed} />
              </article>
            )}
            {view.kind === "post" && !view.post && <p>This journal entry is not published.</p>}
            {view.kind === "project" && view.project && (
              <article className="project-detail">
                <p className="eyebrow">{view.project.category} · {view.project.year}</p>
                <h1>{view.project.title}</h1>
                {site.mediaById[view.project.mediaId] && (
                  <figure>
                    <img src={site.mediaById[view.project.mediaId].url} alt={site.mediaById[view.project.mediaId].alt || view.project.title} />
                  </figure>
                )}
                <p className="lede">{view.project.summary}</p>
                <p>{view.project.detail}</p>
                <Related site={site} embed={embed} />
              </article>
            )}
            {view.kind === "project" && !view.project && <p>This project is not in the portfolio.</p>}
          </main>
        </XrayFrame>

        {site.appearance?.showSidebar && (
          <XrayFrame region="sidebar" xray={xray} selected={selected} onSelect={selectRegion}>
            <Sidebar site={site} embed={embed} />
          </XrayFrame>
        )}
      </div>

      {site.appearance?.showFooter !== false && (
        <XrayFrame region="footer" xray={xray} selected={selected} onSelect={selectRegion}>
          <footer className="site-footer">
            <div>
              <strong>{site.appearance.studioName}</strong>
              <p>{site.appearance.footerText}</p>
            </div>
            <nav aria-label="Footer">
              {menuItems(site, "footer").map((item) => (
                <Link key={item.id} to={menuTarget(item.href, embed)}>{item.label}</Link>
              ))}
            </nav>
            {newsletter?.enabled && <NewsletterForm plugin={newsletter} />}
          </footer>
        </XrayFrame>
      )}

      {xray && selected && window.parent === window && (
        <div className="xray-local-card">
          <strong>{XRAY[selected].label}</strong>
          <p>{XRAY[selected].text}</p>
        </div>
      )}
    </div>
  );
}

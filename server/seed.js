import fs from "node:fs";
import path from "node:path";
import { imageSize } from "image-size";
import {
  db,
  UPLOAD_DIR,
  SEED_MEDIA_DIR,
  nowIso,
  setJson,
  setMeta,
} from "./db.js";
import { clearMissions } from "./missions.js";

const STARTER_MEDIA = [
  {
    file: "margins-and-measure.svg",
    alt: "Dark book cover titled Margins and Measure, with a copper rule and the name Brooke Howard.",
    caption: "Cover study for Margins & Measure.",
  },
  {
    file: "harbor-review.svg",
    alt: "Two-page magazine spread for Harbor Review, with a large title on the left and a photograph grid.",
    caption: "Editorial spread for Harbor Review, Issue 14.",
  },
  {
    file: "press-sheet.svg",
    alt: "Print-ready press sheet with crop marks, a dashed bleed line, and color bars.",
    caption: "Press sheet showing trim, bleed, and crop marks.",
  },
  {
    file: "type-specimen.svg",
    alt: "Dark typography specimen with large letters Aa Bb Cc and notes about type sizes.",
    caption: "Type specimen used in studio notes.",
  },
  {
    file: "studio-mark.svg",
    alt: "Square studio mark reading BaBBled LLC, Print-ready studio.",
    caption: "Studio mark for BaBBled LLC.",
  },
  {
    file: "packaging-folio.svg",
    alt: "Folded stationery folio labeled Folio No. 3 on a soft green background.",
    caption: "Packaging folio for an uncoated stationery suite.",
  },
];

function copySeedMedia() {
  const inserted = [];
  const stamp = nowIso();
  const insert = db.prepare(`
    INSERT INTO media (filename, original_name, mime, width, height, size, alt, caption, created_at)
    VALUES (@filename, @original_name, @mime, @width, @height, @size, @alt, @caption, @created_at)
  `);

  for (const item of STARTER_MEDIA) {
    const source = path.join(SEED_MEDIA_DIR, item.file);
    const destName = `starter-${item.file}`;
    const dest = path.join(UPLOAD_DIR, destName);
    fs.copyFileSync(source, dest);
    const buffer = fs.readFileSync(dest);
    let width = null;
    let height = null;
    try {
      const size = imageSize(buffer);
      width = size.width || null;
      height = size.height || null;
    } catch {
      width = null;
      height = null;
    }
    const info = insert.run({
      filename: destName,
      original_name: item.file,
      mime: "image/svg+xml",
      width,
      height,
      size: buffer.length,
      alt: item.alt,
      caption: item.caption,
      created_at: stamp,
    });
    inserted.push(Number(info.lastInsertRowid));
  }
  return inserted;
}

function blocks(list) {
  return JSON.stringify(list);
}

export function seedDatabase({ reset = false } = {}) {
  const already = db.prepare("SELECT COUNT(*) AS count FROM pages").get().count;
  if (already > 0 && !reset) return false;

  const wipe = db.transaction(() => {
    db.exec(`
      DELETE FROM post_categories;
      DELETE FROM post_tags;
      DELETE FROM pages;
      DELETE FROM posts;
      DELETE FROM media;
      DELETE FROM categories;
      DELETE FROM tags;
      DELETE FROM menu_items;
      DELETE FROM plugins;
      DELETE FROM widgets;
      DELETE FROM projects;
      DELETE FROM contact_messages;
      DELETE FROM meta;
      DELETE FROM mission_flags;
    `);

    for (const file of fs.readdirSync(UPLOAD_DIR)) {
      if (file === ".gitkeep") continue;
      fs.rmSync(path.join(UPLOAD_DIR, file), { force: true });
    }

    const mediaIds = copySeedMedia();
    const [coverId, spreadId, pressId, typeId, markId, folioId] = mediaIds;
    const stamp = nowIso();

    const insertPage = db.prepare(`
      INSERT INTO pages (title, slug, blocks, status, seo_title, seo_description, created_at, updated_at)
      VALUES (@title, @slug, @blocks, @status, @seo_title, @seo_description, @created_at, @updated_at)
    `);

    insertPage.run({
      title: "Home",
      slug: "home",
      status: "published",
      seo_title: "BaBBled LLC — Editorial and print-ready design",
      seo_description:
        "Brooke Howard’s studio for book design, editorial layouts, and print-ready files that survive the press.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Print-ready design for books, journals, and the page" },
        {
          type: "paragraph",
          text: "BaBBled LLC is Brooke Howard’s graphic design studio. The work is editorial: book interiors, magazine spreads, covers, and the quiet production details that keep a file from failing at the printer.",
        },
        { type: "image", mediaId: spreadId, caption: "A Harbor Review spread, set so the photograph can breathe." },
        {
          type: "callout",
          text: "A page is a standing room in the studio, like Home or About. It stays where visitors expect it. A blog post is a dated note that joins the journal.",
        },
        { type: "heading", level: 2, text: "What the studio makes" },
        {
          type: "paragraph",
          text: "Book design, editorial layouts, covers, and print production. Every project is built to be read on paper: measured margins, type that can be read for a long time, and files with bleed, trim, and a safe area.",
        },
      ]),
    });

    insertPage.run({
      title: "Portfolio",
      slug: "portfolio",
      status: "published",
      seo_title: "Portfolio — BaBBled LLC",
      seo_description:
        "Selected book, editorial, and print projects from Brooke Howard’s BaBBled LLC studio.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Selected work" },
        {
          type: "paragraph",
          text: "A short shelf of recent studio pieces: a book cover, a magazine spread, a press sheet, and a folded stationery suite. Turn on the Portfolio Grid Filter plugin to sort them by kind.",
        },
      ]),
    });

    insertPage.run({
      title: "About",
      slug: "about",
      status: "published",
      seo_title: "About Brooke Howard — BaBBled LLC",
      seo_description:
        "Meet Brooke Howard, the designer behind BaBBled LLC, and the studio’s approach to editorial and print-ready design.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "A studio for the page that has to be printed" },
        { type: "image", mediaId: markId, caption: "The BaBBled LLC studio mark." },
        {
          type: "paragraph",
          text: "Brooke Howard is a graphic design student building BaBBled LLC as a working studio. The practice is hands-on: set the type, check the margins, export the file, and look at it as if a printer were waiting.",
        },
        {
          type: "paragraph",
          text: "The studio cares about hierarchy, paper, and restraint. A beautiful screen mockup is not finished until the trim, the bleed, and the reading order still make sense.",
        },
        {
          type: "callout",
          text: "This About page is a Page, not a Post. If Brooke updates her bio, the address stays /about. A journal entry would get a date and join the blog.",
        },
      ]),
    });

    insertPage.run({
      title: "Contact",
      slug: "contact",
      status: "published",
      seo_title: "Contact BaBBled LLC",
      seo_description:
        "Start a book, editorial, or print-ready design project with Brooke Howard at BaBBled LLC.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Start a project" },
        {
          type: "paragraph",
          text: "Tell the studio what you are making, when it needs to print, and whether you already have a manuscript or photographs. Brooke replies with a simple next step.",
        },
        {
          type: "callout",
          text: "The contact form is a Plugin. Turn Contact Form off in the CMS and this page keeps its words, but the form goes away. That is the difference between content and an extra.",
        },
      ]),
    });

    const insertCategory = db.prepare("INSERT INTO categories (name, slug) VALUES (?, ?)");
    const printId = insertCategory.run("Print Production", "print-production").lastInsertRowid;
    const typeCatId = insertCategory.run("Typography", "typography").lastInsertRowid;
    const studioId = insertCategory.run("Studio Notes", "studio-notes").lastInsertRowid;

    const insertTag = db.prepare("INSERT INTO tags (name, slug) VALUES (?, ?)");
    const bleedTag = insertTag.run("bleed", "bleed").lastInsertRowid;
    const leadingTag = insertTag.run("leading", "leading").lastInsertRowid;
    const coverTag = insertTag.run("covers", "covers").lastInsertRowid;
    const proofTag = insertTag.run("proofing", "proofing").lastInsertRowid;

    const insertPost = db.prepare(`
      INSERT INTO posts (title, slug, excerpt, blocks, status, published_at, seo_title, seo_description, featured_media_id, author_name, created_at, updated_at)
      VALUES (@title, @slug, @excerpt, @blocks, @status, @published_at, @seo_title, @seo_description, @featured_media_id, @author_name, @created_at, @updated_at)
    `);
    const linkCat = db.prepare("INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)");
    const linkTag = db.prepare("INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)");

    const post1 = insertPost.run({
      title: "Why print-ready files fail at the press",
      slug: "why-print-ready-files-fail",
      excerpt: "Bleed, trim, and the small production misses that turn a finished design into a reprint.",
      status: "published",
      published_at: "2026-11-12T16:00:00.000Z",
      seo_title: "Why print-ready files fail at the press — BaBBled LLC",
      seo_description:
        "A plain-language note on bleed, trim, and safe area, and why a screen-perfect file can still fail at the printer.",
      featured_media_id: pressId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "The screen is not the sheet" },
        {
          type: "paragraph",
          text: "A file can look finished on a laptop and still arrive at the printer missing the extra edge called bleed. When the blade trims the sheet, that missing edge becomes a thin white line.",
        },
        { type: "image", mediaId: pressId, caption: "Crop marks sit outside the trim. Bleed sits outside the crop." },
        {
          type: "paragraph",
          text: "Print-ready means the file already knows the trim size, carries 0.125 inch of bleed, and keeps type and logos inside a safe area. Those are production facts, not decoration.",
        },
        {
          type: "callout",
          text: "This entry is a Post. It has a date, categories, and tags. It lives in the journal, not in the main Pages list.",
        },
      ]),
    }).lastInsertRowid;
    linkCat.run(post1, printId);
    linkTag.run(post1, bleedTag);
    linkTag.run(post1, proofTag);

    const post2 = insertPost.run({
      title: "Choosing type for a book people actually finish",
      slug: "choosing-type-for-a-book",
      excerpt: "Text type has a quieter job than a cover: it has to stay comfortable for many pages.",
      status: "published",
      published_at: "2026-11-28T16:00:00.000Z",
      seo_title: "Choosing type for a book people finish — BaBBled LLC",
      seo_description:
        "How text size, leading, and line length help a reader stay with a book, from the BaBBled LLC studio journal.",
      featured_media_id: typeId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "Display type invites. Text type carries." },
        {
          type: "paragraph",
          text: "A cover can shout. A chapter cannot. Body type needs a size a reader can hold, leading that gives each line a little air, and a line length that does not tire the eye.",
        },
        { type: "image", mediaId: typeId, caption: "A specimen is a way to compare sizes before a single page is set." },
        {
          type: "paragraph",
          text: "If a paragraph feels dense, the first fix is often leading or measure, not a new typeface. The reader should notice the story, then the calm of the page.",
        },
      ]),
    }).lastInsertRowid;
    linkCat.run(post2, typeCatId);
    linkTag.run(post2, leadingTag);

    const post3 = insertPost.run({
      title: "The quiet power of a well-set margin",
      slug: "well-set-margin",
      excerpt: "Margins are not empty leftovers. They are the frame that lets a page be held and read.",
      status: "published",
      published_at: "2026-12-08T16:00:00.000Z",
      seo_title: "The quiet power of a well-set margin — BaBBled LLC",
      seo_description:
        "Why margins, gutters, and thumbs matter in book and editorial design, from Brooke Howard’s studio journal.",
      featured_media_id: coverId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "A margin is a place for the hand" },
        {
          type: "paragraph",
          text: "On a printed page, the inner margin has to survive the binding, and the outer margin has to survive a thumb. If type runs too close to either edge, the page feels nervous.",
        },
        { type: "image", mediaId: coverId, caption: "Margins & Measure began as a study of how much air a page needs." },
        {
          type: "paragraph",
          text: "Editorial design uses the same idea. A caption can live in the margin. A wide gutter keeps two pages from colliding. Empty space is doing work.",
        },
      ]),
    }).lastInsertRowid;
    linkCat.run(post3, studioId);
    linkTag.run(post3, coverTag);

    const insertMenu = db.prepare(
      "INSERT INTO menu_items (label, href, sort_order) VALUES (?, ?, ?)"
    );
    [
      ["Home", "/", 1],
      ["Portfolio", "/portfolio", 2],
      ["Journal", "/journal", 3],
      ["About", "/about", 4],
      ["Contact", "/contact", 5],
    ].forEach((row) => insertMenu.run(...row));

    const insertPlugin = db.prepare(
      "INSERT INTO plugins (id, name, description, enabled, settings) VALUES (?, ?, ?, ?, ?)"
    );
    insertPlugin.run(
      "contact-form",
      "Contact Form",
      "Adds a working message form to the Contact page.",
      1,
      "{}"
    );
    insertPlugin.run(
      "portfolio-filter",
      "Portfolio Grid Filter",
      "Adds category chips so visitors can filter the portfolio grid.",
      1,
      "{}"
    );
    insertPlugin.run(
      "social-share",
      "Social Share Buttons",
      "Adds share buttons at the end of each journal post.",
      1,
      "{}"
    );
    insertPlugin.run(
      "reading-time",
      "Reading Time Badge",
      "Shows a short reading-time badge on journal posts.",
      1,
      "{}"
    );

    const insertWidget = db.prepare(
      "INSERT INTO widgets (id, name, enabled, sort_order, settings) VALUES (?, ?, ?, ?, ?)"
    );
    insertWidget.run(
      "about-studio",
      "About Studio",
      1,
      1,
      JSON.stringify({
        title: "About the studio",
        body: "BaBBled LLC is Brooke Howard’s studio for editorial, book, and print-ready design.",
      })
    );
    insertWidget.run("recent-posts", "Recent Posts", 1, 2, JSON.stringify({ title: "From the journal", count: 3 }));
    insertWidget.run("category-list", "Category List", 1, 3, JSON.stringify({ title: "Categories" }));
    insertWidget.run(
      "newsletter",
      "Newsletter Box",
      1,
      4,
      JSON.stringify({
        title: "Studio notes",
        body: "A short letter when a new print study is posted.",
        button: "Keep me posted",
      })
    );

    const insertProject = db.prepare(
      "INSERT INTO projects (title, category, summary, media_id, year) VALUES (?, ?, ?, ?, ?)"
    );
    insertProject.run(
      "Margins & Measure",
      "Books",
      "A cloth-bound field guide whose cover is built from rules, a copper accent, and a quiet title.",
      coverId,
      "2026"
    );
    insertProject.run(
      "Harbor Review, Issue 14",
      "Editorial",
      "A winter spread with a wide gutter, margin captions, and a photograph grid that does not crowd the type.",
      spreadId,
      "2026"
    );
    insertProject.run(
      "Press Sheet Study",
      "Print",
      "A production sheet that shows trim, bleed, crop marks, and color bars before a job goes to press.",
      pressId,
      "2025"
    );
    insertProject.run(
      "Folio No. 3",
      "Print",
      "An uncoated stationery suite where the fold is part of the reading order.",
      folioId,
      "2025"
    );

    setMeta("learning_guides", "1");
    setMeta("role", "admin");
    setMeta("child_css", "/* Child theme CSS lives here. It overrides the active theme without rewriting it. */\n");
    setJson("appearance", {
      theme: "editorial-print",
      studioName: "BaBBled LLC",
      tagline: "Editorial, book, and print-ready design",
      accent: "#9a3412",
      logoMediaId: markId,
      showHeader: true,
      showFooter: true,
      showSidebar: true,
      footerText: "BaBBled LLC · Brooke Howard · Print-ready studio",
    });
    setJson("seo", {
      siteTitle: "BaBBled LLC",
      titleSeparator: "—",
      defaultDescription:
        "Brooke Howard’s studio for editorial design, book design, and print-ready files.",
    });
    clearMissions();
  });

  wipe();
  return true;
}

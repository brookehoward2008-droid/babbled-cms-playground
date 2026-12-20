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
    alt: "Black book cover titled Margins and Measure.",
    caption: "Margins and Measure cover study.",
  },
  {
    file: "harbor-review.svg",
    alt: "Two-page Harbor Review spread with the title on the left and image blocks on the right.",
    caption: "Harbor Review, Issue 14 spread.",
  },
  {
    file: "press-sheet.svg",
    alt: "Press sheet with crop marks and a dashed bleed line.",
    caption: "Press sheet for an 8.5 by 11 trim.",
  },
  {
    file: "type-specimen.svg",
    alt: "Typography specimen with Aa Bb Cc and marked type sizes.",
    caption: "Type specimen used for book text sizes.",
  },
  {
    file: "studio-mark.svg",
    alt: "Square studio mark reading BaBBled LLC.",
    caption: "Studio mark for BaBBled LLC.",
  },
  {
    file: "packaging-folio.svg",
    alt: "Folded stationery folio labeled Folio No. 3.",
    caption: "Folio No. 3 stationery suite.",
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
      seo_title: "BaBBled LLC | Book design and print preflight",
      seo_description: "Brooke Howard’s studio for book interiors and print-ready files.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Book design for the press" },
        {
          type: "paragraph",
          text: "BaBBled LLC is Brooke Howard’s graphic design studio. The work is book interiors and magazine spreads, prepared so the file can run at the printer.",
        },
        { type: "image", mediaId: spreadId, caption: "Harbor Review, Issue 14. Title page on the left and image blocks on the right." },
        { type: "heading", level: 2, text: "Studio services" },
        {
          type: "paragraph",
          text: "Book interiors and cover files. Each job is set for paper, with bleed and a safe area marked before export.",
        },
      ]),
    });

    insertPage.run({
      title: "Portfolio",
      slug: "portfolio",
      status: "published",
      seo_title: "Portfolio | BaBBled LLC",
      seo_description: "Book covers and magazine spreads from Brooke Howard’s BaBBled LLC studio.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Selected work" },
        {
          type: "paragraph",
          text: "Recent studio pieces include a book cover and a magazine spread.",
        },
      ]),
    });

    insertPage.run({
      title: "About",
      slug: "about",
      status: "published",
      seo_title: "About Brooke Howard | BaBBled LLC",
      seo_description: "Brooke Howard designs book interiors and print-ready files at BaBBled LLC.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "A studio for printed pages" },
        { type: "image", mediaId: markId, caption: "BaBBled LLC studio mark, set in black on white." },
        {
          type: "paragraph",
          text: "Brooke Howard is the founder and creative director of BaBBled LLC. She sets the type and exports the print file.",
        },
        {
          type: "paragraph",
          text: "A screen proof is not finished until the trim and the reading order still hold on paper.",
        },
      ]),
    });

    insertPage.run({
      title: "Contact",
      slug: "contact",
      status: "published",
      seo_title: "Contact BaBBled LLC",
      seo_description: "Start a book interior or print preflight project with Brooke Howard at BaBBled LLC.",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 1, text: "Start a project" },
        {
          type: "paragraph",
          text: "Tell the studio what you are making and when it needs to print. Brooke replies with the next production step.",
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
      excerpt: "Missing bleed leaves a white line after the sheet is trimmed.",
      status: "published",
      published_at: "2026-11-12T16:00:00.000Z",
      seo_title: "Why print-ready files fail at the press | BaBBled LLC",
      seo_description: "How missing bleed and a tight safe area can stop a print file at the press.",
      featured_media_id: pressId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "The screen is not the sheet" },
        {
          type: "paragraph",
          text: "A file can look finished on a laptop and still arrive at the printer without bleed. When the blade trims the sheet, that missing edge becomes a thin white line.",
        },
        { type: "image", mediaId: pressId, caption: "Press sheet with crop marks outside the trim and a dashed bleed line." },
        {
          type: "paragraph",
          text: "Print-ready means the file already knows the trim size and carries 0.125 inch of bleed. Type and logos stay inside the safe area.",
        },
        {
          type: "quote",
          text: "When the blade trims the sheet, that missing edge becomes a thin white line.",
        },
      ]),
    }).lastInsertRowid;
    linkCat.run(post1, printId);
    linkTag.run(post1, bleedTag);
    linkTag.run(post1, proofTag);

    const post2 = insertPost.run({
      title: "Choosing type for a long book",
      slug: "choosing-type-for-a-book",
      excerpt: "Text type has to stay readable across many pages.",
      status: "published",
      published_at: "2026-11-28T16:00:00.000Z",
      seo_title: "Choosing type for a long book | BaBBled LLC",
      seo_description: "How text size and leading help a reader stay with a book.",
      featured_media_id: typeId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "Text type carries the chapter" },
        {
          type: "paragraph",
          text: "A cover can use a large display face. A chapter needs a size a reader can hold, with leading that keeps each line separate.",
        },
        { type: "image", mediaId: typeId, caption: "Type specimen with body and display sizes marked." },
        { type: "list", items: ["Set body type for long reading.", "Check leading before changing the typeface."] },
        {
          type: "paragraph",
          text: "If a paragraph feels dense, check leading or line length first. The reader should be able to stay with the chapter.",
        },
      ]),
    }).lastInsertRowid;
    linkCat.run(post2, typeCatId);
    linkTag.run(post2, leadingTag);

    const post3 = insertPost.run({
      title: "How wide a book margin should be",
      slug: "well-set-margin",
      excerpt: "The inner margin has to clear the binding. The outer margin has to clear a thumb.",
      status: "published",
      published_at: "2026-12-08T16:00:00.000Z",
      seo_title: "How wide a book margin should be | BaBBled LLC",
      seo_description: "Why the inner margin and the outer margin matter in book design.",
      featured_media_id: coverId,
      author_name: "Brooke Howard",
      created_at: stamp,
      updated_at: stamp,
      blocks: blocks([
        { type: "heading", level: 2, text: "A margin is a place for the hand" },
        {
          type: "paragraph",
          text: "On a printed page, the inner margin has to survive the binding. The outer margin has to survive a thumb. If type runs too close to either edge, the line is hard to read.",
        },
        { type: "image", mediaId: coverId, caption: "Margins and Measure cover study, black field with a white title." },
        {
          type: "paragraph",
          text: "A caption can sit in the margin. A wide gutter keeps the two pages of a spread from colliding.",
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
      "Inquiry Form",
      "Adds a project inquiry form to the Contact page.",
      1,
      "{}"
    );
    insertPlugin.run(
      "portfolio-filter",
      "Portfolio Filter",
      "Adds category tabs so visitors can filter the portfolio grid.",
      1,
      "{}"
    );
    insertPlugin.run(
      "social-share",
      "Share Links",
      "Adds share links at the end of each journal post.",
      1,
      "{}"
    );
    insertPlugin.run(
      "reading-time",
      "Reading Time",
      "Shows a reading-time label on journal posts.",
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
        body: "BaBBled LLC is Brooke Howard’s studio for book interiors and print preflight.",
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
      "A cloth-bound field guide with a black cover and a white title.",
      coverId,
      "2026"
    );
    insertProject.run(
      "Harbor Review, Issue 14",
      "Editorial",
      "A winter spread with the title on the left page and image blocks on the right.",
      spreadId,
      "2026"
    );
    insertProject.run(
      "Press Sheet Study",
      "Print",
      "A production sheet with trim and bleed marked before press.",
      pressId,
      "2025"
    );
    insertProject.run(
      "Folio No. 3",
      "Print",
      "An uncoated stationery suite built around the fold.",
      folioId,
      "2025"
    );

    setMeta("learning_guides", "0");
    setMeta("role", "admin");
    setMeta("child_css", "/* Child theme CSS lives here. It sits on top of the active theme. */\n");
    setJson("appearance", {
      theme: "editorial-print",
      studioName: "BaBBled LLC",
      tagline: "Book design and print preflight",
      accent: "#1f3a5f",
      logoMediaId: markId,
      showHeader: true,
      showFooter: true,
      showSidebar: true,
      footerText: "BaBBled LLC. Book design and print preflight by Brooke Howard.",
    });
    setJson("seo", {
      siteTitle: "BaBBled LLC",
      titleSeparator: "|",
      defaultDescription: "Brooke Howard’s studio for book interiors and print-ready files.",
    });
    clearMissions();
  });

  wipe();
  return true;
}

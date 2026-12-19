import { db } from "./db.js";

export const MISSIONS = [
  {
    id: "pages-posts",
    title: "Edit a Page, then publish a new Blog Post",
    why: "Pages stay put, like Home or About. Posts are dated journal entries that show up newest first.",
    flags: ["page_edited", "post_published"],
  },
  {
    id: "media-alt",
    title: "Add an image and give it Alt Text",
    why: "Alt text is a short sentence that describes the picture for people who cannot see it, and for search engines.",
    flags: ["media_with_alt"],
  },
  {
    id: "menu",
    title: "Rearrange or add a link in the Navigation Menu",
    why: "The menu is the map of the site. Changing it changes how visitors move around, not the words on the pages.",
    flags: ["menu_changed"],
  },
  {
    id: "theme-css",
    title: "Switch Themes and add a Child Theme CSS override",
    why: "A theme is the outfit. A child theme is a sticky note of extra style on top, so the original outfit stays safe.",
    flags: ["theme_switched", "child_css_saved"],
  },
  {
    id: "plugins-widgets",
    title: "Turn a Plugin on or off and customize a Sidebar Widget",
    why: "Plugins add extras, like a contact form. Widgets are small cards that sit in the sidebar.",
    flags: ["plugin_toggled", "widget_changed"],
  },
  {
    id: "seo-roles",
    title: "Update SEO text, then try a different User Role",
    why: "SEO is the label Google reads. Roles decide who is allowed to change the studio.",
    flags: ["seo_updated", "role_switched"],
  },
];

export function setFlag(key, value = "1") {
  db.prepare(
    "INSERT INTO mission_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, String(value));
}

export function getFlags() {
  const rows = db.prepare("SELECT key, value FROM mission_flags").all();
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function missionStatus() {
  const flags = getFlags();
  return MISSIONS.map((mission) => {
    const steps = mission.flags.map((flag) => ({
      flag,
      done: Boolean(flags[flag]),
    }));
    return {
      ...mission,
      steps,
      done: steps.every((step) => step.done),
    };
  });
}

export function clearMissions() {
  db.prepare("DELETE FROM mission_flags").run();
}

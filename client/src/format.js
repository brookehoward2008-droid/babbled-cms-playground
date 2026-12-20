export function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}

export function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderInline(text) {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*|#[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

export function blockText(block) {
  if (!block) return "";
  if (block.type === "list") return (block.items || []).join(" ");
  return block.text || block.caption || "";
}

export function wordCount(blocks = []) {
  const words = blocks
    .map(blockText)
    .join(" ")
    .replace(/[*_#[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.length;
}

export function readingMinutes(blocks = []) {
  return Math.max(1, Math.round(wordCount(blocks) / 180));
}

export function themeLabel(id) {
  return { "editorial-print": "Editorial Print", "swiss-grid": "Swiss Grid", "warm-studio": "Warm Studio" }[id] || id;
}

export const THEME_DEFAULTS = {
  "editorial-print": { typePairing: "editorial", typeScale: "regular", radius: 0, density: "regular", accent: "#1f3a5f" },
  "swiss-grid": { typePairing: "swiss", typeScale: "regular", radius: 0, density: "compact", accent: "#e10600" },
  "warm-studio": { typePairing: "warm", typeScale: "regular", radius: 18, density: "roomy", accent: "#b4532a" },
};

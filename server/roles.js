export const ROLES = ["admin", "editor", "author", "visitor"];

const RULES = {
  admin: ["*"],
  editor: [
    "content:read",
    "pages:write",
    "posts:write",
    "media:write",
    "menus:write",
    "taxonomies:write",
    "seo:content",
  ],
  author: ["content:read", "posts:write", "media:write"],
  visitor: ["content:read"],
};

export function normalizeRole(role) {
  return ROLES.includes(role) ? role : "admin";
}

export function can(role, permission) {
  const allowed = RULES[normalizeRole(role)] || [];
  return allowed.includes("*") || allowed.includes(permission);
}

export function requirePermission(permission) {
  return (req, res, next) => {
    const role = normalizeRole(req.get("x-cms-role") || "admin");
    req.cmsRole = role;
    if (!can(role, permission)) {
      return res.status(403).json({
        error: "This role cannot change that part of the studio.",
        role,
        permission,
      });
    }
    next();
  };
}

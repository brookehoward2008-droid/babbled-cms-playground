import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import SiteApp from "./site/SiteApp.jsx";
import AdminApp from "./admin/AdminApp.jsx";
import "./styles/site.css";
import "./styles/cms.css";

function Root() {
  return (
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="/journal/:slug" element={<SiteApp />} />
      <Route path="/journal" element={<SiteApp />} />
      <Route path="/work/:slug" element={<SiteApp />} />
      <Route path="/:slug" element={<SiteApp />} />
      <Route path="/" element={<SiteApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HashRouter>
      <Root />
    </HashRouter>
  </React.StrictMode>
);

const routes = [
  ["dashboard", "Dashboard"],
  ["record", "Record waste"],
  ["history", "History"],
  ["admin", "Administration"],
];

export function renderNavigation(container, currentPage) {
  if (!container) return;
  const inner = document.createElement("div");
  inner.className = "nav-inner";
  const brand = document.createElement("a");
  brand.className = "brand";
  brand.href = "./index.html";
  brand.textContent = "Buffet Waste Tracker";
  const nav = document.createElement("nav");
  nav.className = "nav-links";
  nav.setAttribute("aria-label", "Main navigation");
  for (const [id, label] of routes) {
    const link = document.createElement("a");
    link.href = "./" + id + ".html";
    link.textContent = label;
    if (id === currentPage) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  const notice = document.createElement("span");
  notice.className = "preview-label";
  notice.textContent = "Prototype";
  inner.append(brand, nav, notice);
  container.replaceChildren(inner);
}

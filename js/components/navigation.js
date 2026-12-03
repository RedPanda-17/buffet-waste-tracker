import {canOpenPage,landingPage,hasManagerAccess} from "../utils/access.js?v=18";
const routes = [
  ["dashboard", "Dashboard"],
  ["record", "Record waste"],
  ["history", "History"],
  ["admin", "Administration"]
];

export function renderNavigation(container, currentPage, context = null, onSignOut = null) {
  if (!container) return;
  const inner = document.createElement("div");
  inner.className = "nav-inner";
  const brand = document.createElement("a");
  brand.className = "brand";
  brand.href = context?.access.allowed ? "./"+landingPage(context.access)+".html" : "./index.html";
  brand.textContent = "Buffet Waste Tracker";
  inner.append(brand);
  if (context?.access.allowed) {
    const nav = document.createElement("nav");
    nav.className = "nav-links";
    nav.setAttribute("aria-label", "Main navigation");
    for (const [id, label] of routes) {
      if (!canOpenPage(context.access,id)) continue;
      const link = document.createElement("a");
      link.href = "./" + id + ".html";
      link.textContent = label;
      if (id === currentPage) link.setAttribute("aria-current", "page");
      nav.append(link);
    }
    inner.append(nav);
    const account = document.createElement("div");
    account.className = "account-controls";
    const role = document.createElement("span");
    role.className = "preview-label";
    role.textContent = context.access.isAdmin ? "Study administrator" : hasManagerAccess(context.access) ? "Location manager" : "Recorder";
    const button = document.createElement("button");
    button.className = "button";
    button.type = "button";
    button.textContent = "Sign out";
    button.addEventListener("click", onSignOut);
    account.append(role, button);
    inner.append(account);
  }
  container.replaceChildren(inner);
}

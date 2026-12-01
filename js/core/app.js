import { renderNavigation } from "../components/navigation.js";

export function initializePage(page) {
  renderNavigation(document.querySelector("#app-navigation"), page);
}

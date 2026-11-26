/* ============================================================================
   DEVI BANGLES — CATALOG PAGE LOGIC
   Renders category filter chips + the full product grid, reading the
   ?category= query param so links from the homepage land pre-filtered.
============================================================================ */

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function renderCatalogToolbar(activeCategory) {
  const mount = document.getElementById("catalog-toolbar");
  if (!mount) return;
  const chips = [{ id: "all", name: "All" }, ...SITE_CONFIG.categories];
  mount.innerHTML = chips
    .map((c) => {
      const isActive = (activeCategory || "all") === c.id;
      return `<button class="filter-chip ${isActive ? "active" : ""}" data-filter="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`;
    })
    .join("");

  mount.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.getAttribute("data-filter");
      const url = new URL(window.location.href);
      if (cat === "all") {
        url.searchParams.delete("category");
      } else {
        url.searchParams.set("category", cat);
      }
      window.history.pushState({}, "", url);
      renderCatalogToolbar(cat);
      renderCatalogGrid(cat);
    });
  });
}

function renderCatalogGrid(activeCategory) {
  const mount = document.getElementById("catalog-grid");
  if (!mount) return;
  const products =
    !activeCategory || activeCategory === "all"
      ? SITE_CONFIG.products
      : SITE_CONFIG.products.filter((p) => p.category === activeCategory);

  if (products.length === 0) {
    mount.innerHTML = `<div class="catalog-empty"><p class="t-body-lg">No products in this category yet.</p></div>`;
    return;
  }

  mount.innerHTML = `<div class="product-grid">${products.map((p, i) => productCardHTML(p, i)).join("")}</div>`;
  bindAddToCartButtons(mount);
  observeReveals(mount);
}

window.onSiteReady(() => {
  const initialCategory = getQueryParam("category") || "all";
  renderCatalogToolbar(initialCategory);
  renderCatalogGrid(initialCategory);
});

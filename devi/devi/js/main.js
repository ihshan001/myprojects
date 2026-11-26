/* ============================================================================
   DEVI BANGLES — MAIN.JS
   ----------------------------------------------------------------------------
   Renders the shared header, mobile menu, cart drawer and footer from
   SITE_CONFIG on every page, plus the homepage-only sections. Because the
   header/footer are generated from config in one place, editing config.js
   updates every page at once — you never have to hunt through multiple
   HTML files.

   Each page sets `window.BASE_PATH` before this script loads:
     - index.html            -> BASE_PATH = ""
     - pages/whatever.html   -> BASE_PATH = "../"
============================================================================ */

const BASE_PATH = window.BASE_PATH || "";
window.CART_BASE_PATH = BASE_PATH; // used by cart.js when rendering product images

function fmtPrice(n) {
  return "Rs. " + Number(n).toLocaleString("en-LK");
}

// Accepts EITHER a local path (e.g. "images/products/foo.jpg") OR a full
// external image URL (e.g. "https://example.com/photo.jpg") — so products
// in config.js can use whichever is easier: upload to /images or paste a link.
function safeUrl(value, options = {}) {
  let raw = String(value || "").trim();
  // URL strings are later inserted into HTML attributes. Decode character
  // references before checking schemes, or `javascript&#58;...` would become
  // an executable javascript: URL when the HTML parser processes the markup.
  const decoder = document.createElement("textarea");
  decoder.innerHTML = raw;
  raw = decoder.value.trim();
  if (!raw || /[\u0000-\u001f\u007f]/.test(raw) || raw.startsWith("//") || raw.includes("\\")) return "#";
  const scheme = raw.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
  const allowed = options.externalOnly ? ["http", "https"] : ["http", "https", "mailto", "tel"];
  if (scheme && !allowed.includes(scheme)) return "#";
  return raw;
}
function resolveHref(path) {
  const safe = safeUrl(path);
  return /^(https?:|mailto:|tel:|#)/i.test(safe) ? safe : BASE_PATH + safe;
}
function resolveImage(path) {
  const safe = safeUrl(path, { externalOnly: true });
  if (safe === "#") return "";
  return /^https?:\/\//i.test(safe) ? safe : BASE_PATH + safe;
}
window.resolveImage = resolveImage;

/* ---------------------------------------------------------------------
   HEADER
--------------------------------------------------------------------- */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// One reusable search widget markup — used once inline in the desktop nav
// and once in its own row on mobile. Each instance wires up independently.
function searchWidgetHTML(idSuffix) {
  // Placeholder is config-driven (SITE_CONFIG.shop.searchPlaceholder) so each
  // shop can word it its own way; defaults to a generic phrase.
  const searchPh = (window.SITE_CONFIG && window.SITE_CONFIG.shop && window.SITE_CONFIG.shop.searchPlaceholder) || "Search products…";
  return `
    <div class="nav-search" data-search-widget="${idSuffix}">
      <span class="material-symbols-outlined search-icon">search</span>
      <input type="text" placeholder="${escapeHtml(searchPh)}" data-search-input autocomplete="off">
      <div class="search-dropdown" data-search-results></div>
    </div>`;
}

function initSearchWidgets(root) {
  const scope = root || document;
  scope.querySelectorAll("[data-search-widget]").forEach((widget) => {
    if (widget.hasAttribute("data-search-bound")) return;
    widget.setAttribute("data-search-bound", "true");
    const input = widget.querySelector("[data-search-input]");
    const results = widget.querySelector("[data-search-results]");

    function runSearch(q) {
      q = q.trim().toLowerCase();
      if (!q) {
        results.classList.remove("open");
        results.innerHTML = "";
        return;
      }
      const matches = SITE_CONFIG.products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.description || "").toLowerCase().includes(q)
        )
        .slice(0, 6);

      results.innerHTML =
        matches.length === 0
          ? `<p class="search-hint">No products found for "${escapeHtml(q)}".</p>`
          : matches
              .map(
                (p) => `
        <a class="search-result-item" href="${BASE_PATH}pages/product.html?id=${encodeURIComponent(p.id)}">
          <img src="${escapeHtml(resolveImage(p.image))}" alt="${escapeHtml(p.name)}">
          <div class="search-result-info">
            <p class="search-result-name">${escapeHtml(p.name)}</p>
            <p class="search-result-price">${fmtPrice(p.price)}</p>
          </div>
        </a>`
              )
              .join("");
      results.classList.add("open");
    }

    let debounceTimer;
    input.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => runSearch(input.value), 80);
    });
    input.addEventListener("focus", () => {
      if (input.value.trim()) results.classList.add("open");
    });
    document.addEventListener("click", (e) => {
      if (!widget.contains(e.target)) results.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        results.classList.remove("open");
        input.blur();
      }
    });
  });
}

function renderHeader() {
  const mount = document.getElementById("site-header");
  if (!mount) return;
  const { shop } = SITE_CONFIG;

  // Announcement bar text is built from your trust markers, so it stays
  // in sync automatically — edit SITE_CONFIG.trustMarkers and this updates.
  const announcementText = SITE_CONFIG.trustMarkers.map((t) => escapeHtml(t.title)).join(" &nbsp;·&nbsp; ");
  // Seamless moving marquee: the text is duplicated once (aria-hidden) and the
  // track slides -50%, looping forever. Controlled by CSS keyframes.
  const announcementMarquee = `
    <div class="announcement-track">
      <span class="announcement-item">${announcementText}</span>
      <span class="announcement-item" aria-hidden="true">${announcementText}</span>
    </div>`;

  // "Home", "Collection", your configured links (e.g. Story), and a
  // "Help & Support" dropdown — grouped together so nothing is left
  // looking stranded alone in the nav.
  const utilityLinks = [
    { label: "Home", href: "index.html" },
    { label: "Collection", href: "pages/catalog.html" },
    ...SITE_CONFIG.navLinksRight,
  ]
    .map((l) => `<a class="nav-link" href="${escapeHtml(resolveHref(l.href))}">${escapeHtml(l.label)}</a>`)
    .join("");

  // First 3 support links (Shipping & Returns, Contact Us, WhatsApp
  // Support) — edit SITE_CONFIG.footer.support and this dropdown updates.
  const helpSupportLinks = SITE_CONFIG.footer.support
    .slice(0, 3)
    .map((l) =>
      l.isWhatsApp
        ? `<a href="https://wa.me/${String(SITE_CONFIG.contact.whatsappNumber || "").replace(/\D/g, "")}" target="_blank" rel="noopener">${escapeHtml(l.label)}</a>`
        : `<a href="${escapeHtml(resolveHref(l.href))}">${escapeHtml(l.label)}</a>`
    )
    .join("");
  const helpDropdown = `
    <div class="nav-dropdown" data-dropdown>
      <button class="nav-link dropdown-toggle" data-dropdown-toggle aria-expanded="false">
        Help &amp; Support <span class="material-symbols-outlined caret">expand_more</span>
      </button>
      <div class="dropdown-panel" data-dropdown-panel>
        ${helpSupportLinks}
      </div>
    </div>`;

  // Category row shows EVERY category, always — add one in config.js
  // and it appears here automatically, no other file to touch.
  const categoryLinks = SITE_CONFIG.categories
    .map((c) => `<a href="${BASE_PATH}pages/catalog.html?category=${encodeURIComponent(c.id)}" data-category-link="${escapeHtml(c.id)}">${escapeHtml(c.name)}</a>`)
    .join("");

  const logoMarkup = shop.logoImage
    ? `<img src="${escapeHtml(resolveImage(shop.logoImage))}" alt="${escapeHtml(shop.name)}" style="height:36px;">`
    : `<span class="logo-circle">${escapeHtml(shop.name.charAt(0))}</span>
       <span class="logo-text">
         <span class="name">${escapeHtml(shop.name)}</span>
         <span class="sub">${escapeHtml(shop.regionTag || "Sri Lanka")}</span>
       </span>`;

  // Database status indicator (next to the cart icon): a small dot —
  // green + blinking = database connected (live data), red = not connected
  // (using built-in demo data). Hover shows the text.
  const dbConnected = !window.SITE_FALLBACK;
  const dbStatus = `
    <div class="db-status ${dbConnected ? "on" : "off"}" data-db-status
         data-label="${dbConnected ? "Database connected" : "Database not connected"}"
         title="${dbConnected ? "Database connected" : "Database not connected"}"
         role="status" aria-label="${dbConnected ? "Database connected" : "Database not connected"}">
      <span class="dot"></span>
    </div>`;

  mount.innerHTML = `
    <div class="site-header-wrapper" id="siteHeaderEl">
      <div class="announcement-bar">${announcementMarquee}</div>
      <nav class="nav">
        <div class="nav-left">
          <button class="hamburger material-symbols-outlined" data-open-menu aria-label="Open menu">menu</button>
          <a href="${BASE_PATH}index.html" class="logo logo-left">${logoMarkup}</a>
        </div>
        <div class="nav-search-desktop">${searchWidgetHTML("desktop")}</div>
        <div class="nav-links">${utilityLinks}${helpDropdown}</div>
        <div class="nav-actions">
          <button class="icon-btn" data-open-cart aria-label="Open cart">
            <span class="icon-glyph material-symbols-outlined">shopping_bag</span>
            <span class="cart-count" data-cart-count style="display:none;">0</span>
          </button>
          ${dbStatus}
        </div>
      </nav>
      <div class="search-row">${searchWidgetHTML("mobile")}</div>
      <div class="category-row">${categoryLinks}</div>
    </div>`;

  window.addEventListener("scroll", () => {
    document.getElementById("siteHeaderEl")?.classList.toggle("scrolled", window.scrollY > 10);
  });

  document.querySelector("[data-open-menu]")?.addEventListener("click", () => {
    document.querySelector(".mobile-menu")?.classList.add("open");
  });

  initSearchWidgets(mount);

  // Help & Support dropdown: click to open/close, close on outside click or Escape
  const dropdown = document.querySelector("[data-dropdown]");
  const dropdownToggle = document.querySelector("[data-dropdown-toggle]");
  if (dropdown && dropdownToggle) {
    dropdownToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = dropdown.classList.toggle("open");
      dropdownToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove("open");
        dropdownToggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        dropdown.classList.remove("open");
        dropdownToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Highlight whichever category matches the current page's ?category= param
  const activeCategory = new URLSearchParams(window.location.search).get("category");
  if (activeCategory) {
    Array.from(document.querySelectorAll("[data-category-link]")).find((el) => el.dataset.categoryLink === activeCategory)?.classList.add("active");
  }
}

/* ---------------------------------------------------------------------
   MOBILE MENU
--------------------------------------------------------------------- */
function renderMobileMenu() {
  const mount = document.getElementById("mobile-menu");
  if (!mount) return;

  // Categories now live in the always-visible category row under the
  // header, so this slide-out menu is just for Home + the extra links.
  const mainLinks = [{ label: "Home", href: "index.html" }, { label: "Collections", href: "pages/catalog.html" }, ...SITE_CONFIG.navLinksRight]
    .map((l) => `<a href="${escapeHtml(resolveHref(l.href))}">${escapeHtml(l.label)}</a>`)
    .join("");
  const supportLinks = SITE_CONFIG.footer.support
    .map((l) =>
      l.isWhatsApp
        ? `<a href="https://wa.me/${String(SITE_CONFIG.contact.whatsappNumber || "").replace(/\D/g, "")}" target="_blank" rel="noopener" class="mobile-submenu-link">${escapeHtml(l.label)}</a>`
        : `<a href="${escapeHtml(resolveHref(l.href))}" class="mobile-submenu-link">${escapeHtml(l.label)}</a>`
    )
    .join("");

  mount.innerHTML = `
    <div class="mobile-menu">
      <div class="mobile-menu-top">
        <button class="material-symbols-outlined" style="font-size:28px;" data-close-menu aria-label="Close menu">close</button>
      </div>
      ${mainLinks}
      <p class="mobile-menu-divider">Help &amp; Support</p>
      ${supportLinks}
    </div>`;

  document.querySelector("[data-close-menu]")?.addEventListener("click", () => {
    document.querySelector(".mobile-menu")?.classList.remove("open");
  });
}

/* ---------------------------------------------------------------------
   CART DRAWER
--------------------------------------------------------------------- */
function renderCartDrawer() {
  const mount = document.getElementById("cart-drawer");
  if (!mount) return;
  mount.innerHTML = `
    <div class="cart-overlay" data-close-cart></div>
    <aside class="cart-drawer">
      <div class="cart-header">
        <h3>Your Bag</h3>
        <button class="material-symbols-outlined" data-close-cart aria-label="Close cart">close</button>
      </div>
      <div class="cart-items" data-cart-items></div>
      <div class="cart-footer" data-cart-footer style="display:none;">
        <div class="checkout-fields">
          <input type="text" class="checkout-input" placeholder="Your Name" data-customer-name autocomplete="name">
          <input type="text" class="checkout-input" placeholder="Delivery Address" data-customer-address autocomplete="street-address">
          <!-- Honeypot: invisible field bots tend to fill; real users never see it -->
          <input type="text" name="hp" tabindex="-1" autocomplete="off" data-honeypot aria-hidden="true"
                 style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0;border:0;padding:0;">
        </div>
        <div class="cart-subtotal">
          <span>Subtotal</span>
          <strong data-cart-subtotal>Rs. 0</strong>
        </div>
        <button class="cart-checkout-btn" data-checkout-whatsapp>
          <span class="material-symbols-outlined" style="font-size:18px;">chat</span>
          Checkout on WhatsApp
        </button>
        <p class="cart-note">You'll review your order and confirm delivery details directly on WhatsApp.</p>
      </div>
    </aside>`;
}

/* ---------------------------------------------------------------------
   FOOTER
--------------------------------------------------------------------- */
function renderFooter() {
  const mount = document.getElementById("site-footer");
  if (!mount) return;
  const { footer, contact, shop } = SITE_CONFIG;

  const navCol = footer.navigation.map((l) => `<a href="${escapeHtml(resolveHref(l.href))}">${escapeHtml(l.label)}</a>`).join("");
  const supportCol = footer.support
    .map((l) =>
      l.isWhatsApp
        ? `<a href="https://wa.me/${String(contact.whatsappNumber || "").replace(/\D/g, "")}" target="_blank" rel="noopener">${escapeHtml(l.label)}</a>`
        : `<a href="${escapeHtml(resolveHref(l.href))}">${escapeHtml(l.label)}</a>`
    )
    .join("");

  mount.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-about">
          <h2 class="t-display-md">${escapeHtml(shop.name).toUpperCase()}</h2>
          <p class="t-body-lg">${escapeHtml(footer.about)}</p>
          <div class="footer-social">
            ${contact.social.facebook ? `<a href="${escapeHtml(safeUrl(contact.social.facebook, { externalOnly: true }))}" target="_blank" rel="noopener" aria-label="Facebook" class="material-symbols-outlined">facebook</a>` : ""}
            ${contact.social.instagram ? `<a href="${escapeHtml(safeUrl(contact.social.instagram, { externalOnly: true }))}" target="_blank" rel="noopener" aria-label="Instagram" class="material-symbols-outlined">photo_camera</a>` : ""}
            ${contact.social.tiktok ? `<a href="${escapeHtml(safeUrl(contact.social.tiktok, { externalOnly: true }))}" target="_blank" rel="noopener" aria-label="TikTok" class="material-symbols-outlined">music_note</a>` : ""}
          </div>
        </div>
        <div class="footer-cols">
          <div class="footer-col"><h4>Navigation</h4>${navCol}</div>
          <div class="footer-col"><h4>Support</h4>${supportCol}</div>
        </div>
        <div class="footer-col">
          <h4>Our Presence</h4>
          <div class="footer-presence-item">
            <span class="material-symbols-outlined">location_on</span>
            <p style="margin:0;">${escapeHtml(contact.address)}</p>
          </div>
          <div class="footer-presence-item">
            <span class="material-symbols-outlined">call</span>
            <p style="margin:0;">${escapeHtml(contact.phoneDisplay)}</p>
          </div>
          <div class="footer-presence-item">
            <span class="material-symbols-outlined">mail</span>
            <p style="margin:0;">${escapeHtml(contact.email)}</p>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <p>${escapeHtml(footer.copyright.replace("{year}", new Date().getFullYear()))}</p>
      </div>
    </footer>`;
}

/* ---------------------------------------------------------------------
   REVEAL-ON-SCROLL ANIMATION
   Elements fade/slide in every time they scroll into view, and reset
   (fade/slide back out) every time they scroll back out of view — so
   the animation replays each time you scroll past a section, rather
   than only once. Call observeReveals() again after any dynamic render
   (product grids, catalog results, etc.) to pick up newly-added
   .reveal / .reveal-left / .reveal-right / .reveal-scale elements —
   already-observed elements are skipped automatically.
--------------------------------------------------------------------- */
const _revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("in", entry.isIntersecting);
    });
  },
  { threshold: 0.15 }
);

function observeReveals(root) {
  const scope = root || document;
  scope.querySelectorAll(".reveal:not([data-observed]), .reveal-left:not([data-observed]), .reveal-right:not([data-observed]), .reveal-scale:not([data-observed])").forEach((el) => {
    el.setAttribute("data-observed", "true");
    _revealObserver.observe(el);
  });
}

function initRevealAnimations() {
  observeReveals(document);
}

/* ---------------------------------------------------------------------
   HOMEPAGE: HERO
--------------------------------------------------------------------- */
function renderHero() {
  const mount = document.getElementById("hero-section");
  if (!mount) return;
  const { hero, shop } = SITE_CONFIG;
  mount.innerHTML = `
    <section class="hero reveal">
      <div class="hero-bg"><img src="${escapeHtml(resolveImage(hero.image))}" alt="${escapeHtml(shop.name)} hero"></div>
      <div class="hero-inner container">
        <div class="hero-panel">
          <div class="hero-monogram">${escapeHtml(shop.monogram)}</div>
          <span class="eyebrow">${escapeHtml(hero.eyebrow)}</span>
          <h2 class="t-display-lg">${escapeHtml(hero.headline)}</h2>
          <p class="t-body-lg hero-sub">${escapeHtml(hero.subtext)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="${escapeHtml(resolveHref(hero.primaryButton.href))}">${escapeHtml(hero.primaryButton.label)}</a>
            <a class="btn btn-ghost" href="${escapeHtml(resolveHref(hero.secondaryButton.href))}">${escapeHtml(hero.secondaryButton.label)}</a>
          </div>
          <div class="hero-footer-line">
            <div class="rule"></div>
            <span>Est. ${escapeHtml(shop.established)} • ${escapeHtml(shop.establishedLocation)}</span>
          </div>
        </div>
      </div>
    </section>`;
}

/* ---------------------------------------------------------------------
   HOMEPAGE: TRUST MARKERS
--------------------------------------------------------------------- */
function renderTrustMarkers() {
  const mount = document.getElementById("trust-section");
  if (!mount) return;
  const items = SITE_CONFIG.trustMarkers
    .map(
      (t, i) => `
      <div class="trust-item reveal" style="transition-delay:${i * 80}ms">
        <span class="material-symbols-outlined">${escapeHtml(t.icon)}</span>
        <h4>${escapeHtml(t.title)}</h4>
        <p>${escapeHtml(t.text)}</p>
      </div>`
    )
    .join("");
  mount.innerHTML = `
    <section class="trust-section">
      <div class="container trust-grid">${items}</div>
    </section>`;
  observeReveals(mount);
}

/* ---------------------------------------------------------------------
   HOMEPAGE: SHOP BY CATEGORY (bento grid)
--------------------------------------------------------------------- */
function renderCategoryBento() {
  const mount = document.getElementById("category-section");
  if (!mount) return;
  const tiles = SITE_CONFIG.categories
    .filter((cat) => cat.showOnHomepage !== false)
    .map((cat, i) => {
      const sizeClass = cat.featured ? "featured" : cat.wide ? "wide" : "";
      return `
      <a class="bento-tile ${sizeClass} reveal-scale" style="transition-delay:${i * 90}ms" href="${BASE_PATH}pages/catalog.html?category=${encodeURIComponent(cat.id)}">
        <img src="${escapeHtml(resolveImage(cat.image))}" alt="${escapeHtml(cat.name)}">
        <div class="bento-overlay">
          <h3 class="${cat.featured ? "t-display-md" : "t-headline-md"}">${escapeHtml(cat.name)}</h3>
          ${cat.featured ? `<p class="t-body-md">${escapeHtml(cat.description)}</p><span class="explore">Explore Collection</span>` : ""}
        </div>
      </a>`;
    })
    .join("");

  mount.innerHTML = `
    <section class="section" id="collections">
      <div class="container">
        <div class="section-header reveal">
          <div>
            <span class="eyebrow">The Essentials</span>
            <h2 class="t-display-md">Shop by Category</h2>
          </div>
          <a class="view-all-link" href="${BASE_PATH}pages/catalog.html">View All Categories</a>
        </div>
        <div class="bento-grid">${tiles}</div>
      </div>
    </section>`;
  observeReveals(mount);
}

/* ---------------------------------------------------------------------
   HOMEPAGE: FEATURED / NEW ARRIVALS
--------------------------------------------------------------------- */
function truncate(str, n) {
  if (!str) return "";
  return str.length > n ? str.slice(0, n).trim() + "…" : str;
}

function productCardHTML(product, index) {
  const badgeClass = product.badge?.toLowerCase() === "bestseller" ? "bestseller" : "";
  const productUrl = `${BASE_PATH}pages/product.html?id=${encodeURIComponent(product.id)}`;
  const delay = typeof index === "number" ? ` style="transition-delay:${(index % 8) * 70}ms"` : "";
  return `
    <div class="product-card reveal-scale" data-product-id="${escapeHtml(product.id)}"${delay}>
      <div class="product-card-media" data-media-toggle data-product-url="${escapeHtml(productUrl)}" role="button" tabindex="0" aria-label="Preview ${escapeHtml(product.name)}">
        <img src="${escapeHtml(resolveImage(product.image))}" alt="${escapeHtml(product.name)}">
        ${product.badge ? `<span class="product-badge ${badgeClass}">${escapeHtml(product.badge)}</span>` : ""}
        <div class="product-card-overlay">
          <p class="product-card-overlay-desc">${escapeHtml(truncate(product.description, 110))}</p>
          <span class="product-card-overlay-cta">View Full Details →</span>
        </div>
      </div>
      <div class="product-card-body">
        <p class="product-card-category">${escapeHtml(categoryName(product.category))}</p>
        <a href="${productUrl}"><h4 class="product-card-name">${escapeHtml(product.name)}</h4></a>
        <div class="product-card-footer">
          <span class="product-card-price">${fmtPrice(product.price)}</span>
          <button class="add-cart-btn material-symbols-outlined" data-add-to-cart="${escapeHtml(product.id)}" aria-label="Add to cart">add_shopping_cart</button>
        </div>
      </div>
    </div>`;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Resolve a category slug to its display name ("combo-sets" -> "Combo Sets")
// using the live category list; falls back to the old capitalize() behaviour.
function categoryName(slug) {
  const cat = (window.SITE_CONFIG && window.SITE_CONFIG.categories || []).find((c) => c.id === slug);
  return cat ? cat.name : capitalize(slug);
}
window.categoryName = categoryName;

// Small reusable click-feedback animation, used on every
// order/checkout-related button so tapping always feels responsive.
function pulse(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  // force reflow so the animation restarts even on rapid repeat clicks
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener("animationend", () => el.classList.remove(cls), { once: true });
}
window.pulse = pulse;

function bindAddToCartButtons(container) {
  container.querySelectorAll("[data-add-to-cart]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      pulse(btn, "pulse");
      Cart.addItem(btn.getAttribute("data-add-to-cart"), 1);
    });
  });

  // Click-to-reveal: first click blurs the image and shows the
  // description; a second click on the (now revealed) card opens the
  // full product page. Works identically with tap on mobile.
  container.querySelectorAll("[data-media-toggle]").forEach((media) => {
    const activate = (e) => {
      const card = media.closest(".product-card");
      const url = media.getAttribute("data-product-url");
      if (card.classList.contains("revealed")) {
        window.location.href = url;
      } else {
        document.querySelectorAll(".product-card.revealed").forEach((c) => {
          if (c !== card) c.classList.remove("revealed");
        });
        card.classList.add("revealed");
      }
    };
    media.addEventListener("click", activate);
    media.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate(e);
      }
    });
  });
}

// Tapping/clicking anywhere outside an open product card collapses it
document.addEventListener("click", (e) => {
  if (!e.target.closest(".product-card")) {
    document.querySelectorAll(".product-card.revealed").forEach((c) => c.classList.remove("revealed"));
  }
});

function renderFeaturedProducts() {
  const mount = document.getElementById("new-arrivals-section");
  if (!mount) return;
  const featured = SITE_CONFIG.products.filter((p) => p.featured).slice(0, 8);
  mount.innerHTML = `
    <section class="section" style="background:var(--surface-container-low);">
      <div class="container">
        <div class="section-title-center reveal">
          <span class="eyebrow">Just In</span>
          <h2 class="t-display-md">Discover New Arrivals</h2>
          <div class="rule"></div>
        </div>
        <div class="product-grid">${featured.map((p, i) => productCardHTML(p, i)).join("")}</div>
        <div class="reveal" style="margin-top:64px; text-align:center;">
          <a class="btn btn-outline-block" href="${BASE_PATH}pages/catalog.html">Browse Full Catalog</a>
        </div>
      </div>
    </section>`;
  bindAddToCartButtons(mount);
  observeReveals(mount);
}

/* ---------------------------------------------------------------------
   HOMEPAGE: HERITAGE
--------------------------------------------------------------------- */
function renderHeritage() {
  const mount = document.getElementById("heritage-section");
  if (!mount) return;
  const h = SITE_CONFIG.heritage;
  mount.innerHTML = `
    <section class="section" id="heritage">
      <div class="container heritage-grid">
        <div class="heritage-media reveal-left">
          <img src="${escapeHtml(resolveImage(h.image))}" alt="Artisan crafting jewellery">
          <div class="heritage-quote"><p class="t-headline-md">"${escapeHtml(h.quote)}"</p></div>
        </div>
        <div class="heritage-content reveal-right">
          <span class="eyebrow" style="margin-bottom:20px;">${escapeHtml(h.eyebrow)}</span>
          <h2 class="t-display-md">${escapeHtml(h.heading)}</h2>
          <p class="t-body-lg">${escapeHtml(h.paragraph1)}</p>
          <p class="t-body-md">${escapeHtml(h.paragraph2)}</p>
          <div class="heritage-stats">
            ${h.stats.map((s) => `<div><h5>${escapeHtml(s.number)}</h5><p>${escapeHtml(s.label)}</p></div>`).join("")}
          </div>
        </div>
      </div>
    </section>`;
  observeReveals(mount);
}

/* ---------------------------------------------------------------------
   HOMEPAGE: CUSTOM ORDER / "SOMETHING ELSE?" WHATSAPP CTA
--------------------------------------------------------------------- */
function renderCustomCta() {
  const mount = document.getElementById("custom-cta-section");
  if (!mount) return;
  const c = SITE_CONFIG.customCta;
  const number = SITE_CONFIG.contact.whatsappNumber.replace(/\D/g, "");
  const waUrl = `https://wa.me/${number}?text=${encodeURIComponent(c.buttonMessage)}`;
  mount.innerHTML = `
    <section class="cta-section reveal-scale">
      <div class="container cta-inner">
        <span class="eyebrow" style="color:var(--inverse-primary);">${escapeHtml(c.eyebrow)}</span>
        <h2 class="t-display-md">${escapeHtml(c.heading)}</h2>
        <p class="t-body-lg">${escapeHtml(c.text)}</p>
        <a class="btn btn-primary cta-btn" href="${waUrl}" target="_blank" rel="noopener">
          <span class="material-symbols-outlined" style="font-size:18px;">chat</span>
          ${escapeHtml(c.buttonLabel)}
        </a>
      </div>
    </section>`;
  observeReveals(mount);
}

/* ---------------------------------------------------------------------
   SITE LOADER
   Shows once per browser tab session (tracked via sessionStorage). The
   markup and the immediate hide-check script live directly in each HTML
   file so repeat page visits within the same session never flash it —
   this function only handles the FIRST time: syncing the monogram/name
   with config.js, waiting a minimum display time so it doesn't just
   flicker, then fading out.
--------------------------------------------------------------------- */
function initLoader() {
  const loader = document.getElementById("site-loader");
  if (!loader) return;

  const monoEl = loader.querySelector(".loader-monogram");
  const textEl = loader.querySelector(".loader-text");
  // Null-guarded: the loader can run before the site config has loaded.
  if (monoEl) monoEl.textContent = (window.SITE_CONFIG && window.SITE_CONFIG.shop && window.SITE_CONFIG.shop.monogram) || "DB";
  if (textEl) textEl.textContent = ((window.SITE_CONFIG && window.SITE_CONFIG.shop && window.SITE_CONFIG.shop.name) || "Devi Bangles").toUpperCase();

  let alreadyShown = false;
  try {
    alreadyShown = !!sessionStorage.getItem("devi_bangles_loader_shown");
  } catch (e) {}
  if (alreadyShown) {
    loader.remove();
    return;
  }

  const minDisplayMs = 1100;
  const maxWaitMs = 3000; // safety cap in case 'load' is slow (large images etc.)
  const start = Date.now();
  let finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    const wait = Math.max(0, minDisplayMs - (Date.now() - start));
    setTimeout(() => {
      loader.classList.add("fade-out");
      try {
        sessionStorage.setItem("devi_bangles_loader_shown", "1");
      } catch (e) {}
      setTimeout(() => loader.remove(), 750);
    }, wait);
  }

  if (document.readyState === "complete") {
    finish();
  } else {
    window.addEventListener("load", finish);
  }
  setTimeout(finish, maxWaitMs);
}

/* ---------------------------------------------------------------------
   INIT — runs on every page, as soon as the site config is loaded
--------------------------------------------------------------------- */
function renderBackendNotice() {
  // Maintenance mode → full-page notice (backend IS up, just paused).
  if (window.SITE_MAINTENANCE) {
    const note = document.createElement("div");
    note.style.cssText = "position:fixed;inset:0;z-index:9998;background:var(--surface);display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;";
    note.innerHTML = `<div><span class="eyebrow">We'll be right back</span><h1 class="t-display-md" style="margin:16px 0 12px;">Store Under Maintenance</h1><p class="t-body-md" style="color:var(--on-surface-variant);">We're making a few improvements. Please check back shortly.</p></div>`;
    document.body.appendChild(note);
    return;
  }
  // Fallback mode (no backend / file:// / static host): the site keeps working
  // with the built-in demo data — a slim notice shows in the header instead of
  // blocking the page. (Rendered inside renderHeader via SITE_FALLBACK.)
}

/* ---------------------------------------------------------------------
   FIRST-SCREEN PERFECT FIT (mobile)
   After rendering, measure the ACTUAL header + trust-section heights and
   size the hero so that the first screen shows exactly: header →
   categories row → hero → all four trust markers (fully, with a small
   margin). This is far more reliable than viewport CSS on real phones,
   where URL bars, fonts and device scale make 100vh/svh unpredictable.
--------------------------------------------------------------------- */
function fitFirstScreen() {
  if (window.matchMedia && !window.matchMedia("(max-width: 899px)").matches) return;
  const hero = document.querySelector(".hero");
  const trust = document.querySelector(".trust-section");
  const header = document.getElementById("siteHeaderEl") || document.querySelector(".site-header-wrapper");
  if (!hero || !trust) return;
  const headerH = header ? header.getBoundingClientRect().height : 0;
  const trustH = trust.offsetHeight || trust.getBoundingClientRect().height;
  // Use the VISIBLE viewport height (mobile URL bar aware) when available.
  const vh = (window.visualViewport && window.visualViewport.height)
    ? window.visualViewport.height : window.innerHeight;
  let avail = vh - headerH - trustH - 10;
  const minHero = 200;
  if (avail < minHero) avail = minHero; // never shrink the hero below a readable size
  hero.style.minHeight = Math.round(avail) + "px";
}

function bindFitFirstScreen() {
  if (window.matchMedia && !window.matchMedia("(max-width: 899px)").matches) return;
  let t;
  const run = () => { clearTimeout(t); t = setTimeout(fitFirstScreen, 60); };
  window.addEventListener("resize", run);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", run);
  window.addEventListener("load", run);
}

window.onSiteReady(() => {
  renderBackendNotice();

  renderHeader();
  renderMobileMenu();
  renderCartDrawer();
  renderFooter();

  // Homepage-only sections (no-op if the container isn't on the page)
  renderHero();
  renderTrustMarkers();
  renderCategoryBento();
  renderFeaturedProducts();
  renderHeritage();
  renderCustomCta();

  // Re-run cart init now that the drawer markup exists
  if (typeof Cart !== "undefined") Cart.init();

  initRevealAnimations();

  // Size the hero to exactly fit the first screen (header + hero + trust).
  fitFirstScreen();
  bindFitFirstScreen();
});

// The site loader is a PAGE-LIFECYCLE element: it must dismiss on its own
// (on window load / hard 3s cap) no matter what the data layer does.
// Calling it here — and NOT inside onSiteReady — guarantees the loading
// screen can never get stuck waiting for the API.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initLoader);
} else {
  initLoader();
}

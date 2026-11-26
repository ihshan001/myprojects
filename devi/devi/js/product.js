/* ============================================================================
   DEVI BANGLES — PRODUCT DETAIL PAGE LOGIC
   Reads ?id= from the URL, finds the matching product in SITE_CONFIG,
   and renders the detail view. Also handles quantity selection,
   "Add to Cart" and the direct "Buy Now on WhatsApp" button.
============================================================================ */

let currentQty = 1;

function renderProductDetail() {
  const mount = document.getElementById("pdp-mount");
  if (!mount) return;

  const id = new URLSearchParams(window.location.search).get("id");
  const product = SITE_CONFIG.products.find((p) => p.id === id);

  if (!product) {
    mount.innerHTML = `
      <div class="container static-page">
        <h1 class="t-display-md">Product not found</h1>
        <p>This item may have been removed. <a href="${BASE_PATH}pages/catalog.html" style="color:var(--primary);">Browse the full catalog</a>.</p>
      </div>`;
    return;
  }

  document.title = `${product.name} — ${SITE_CONFIG.shop.name}`;

  const badgeClass = product.badge?.toLowerCase() === "bestseller" ? "bestseller" : "";

  mount.innerHTML = `
    <div class="container">
      <p class="breadcrumb">
        <a href="${BASE_PATH}index.html">Home</a> /
        <a href="${BASE_PATH}pages/catalog.html?category=${encodeURIComponent(product.category)}">${escapeHtml(categoryName(product.category))}</a> /
        ${escapeHtml(product.name)}
      </p>
      <div class="pdp-grid">
        <div class="pdp-media">
          <img src="${escapeHtml(resolveImage(product.image))}" alt="${escapeHtml(product.name)}">
        </div>
        <div class="pdp-info">
          <p class="pdp-category">${escapeHtml(categoryName(product.category))} ${product.badge ? `· <span style="color:var(--secondary);">${escapeHtml(product.badge)}</span>` : ""}</p>
          <h1 class="t-display-md pdp-name">${escapeHtml(product.name)}</h1>
          <p class="pdp-price">${fmtPrice(product.price)}</p>
          <p class="t-body-lg pdp-desc">${escapeHtml(product.description)}</p>

          <div class="pdp-qty">
            <span class="t-label-sm" style="text-transform:uppercase; letter-spacing:0.05em;">Quantity</span>
            <button id="qtyMinus" aria-label="Decrease quantity">−</button>
            <span id="qtyValue">1</span>
            <button id="qtyPlus" aria-label="Increase quantity">+</button>
          </div>

          <div class="checkout-fields">
            <input type="text" class="checkout-input" placeholder="Your Name" data-customer-name autocomplete="name">
            <input type="text" class="checkout-input" placeholder="Delivery Address" data-customer-address autocomplete="street-address">
          </div>

          <div class="pdp-actions">
            <button class="btn btn-primary" id="addToCartBtn">Add to Cart</button>
            <button class="btn btn-ghost" id="buyNowBtn">Buy Now on WhatsApp</button>
          </div>

          <div class="pdp-meta">
            <div class="pdp-meta-row"><span class="material-symbols-outlined">verified</span> 22kt Gold Plated · 1 Year Guarantee</div>
            <div class="pdp-meta-row"><span class="material-symbols-outlined">local_shipping</span> Island-wide delivery, free above Rs. 6,000</div>
            <div class="pdp-meta-row"><span class="material-symbols-outlined">payments</span> Cash on delivery available</div>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById("qtyPlus").addEventListener("click", () => {
    currentQty++;
    document.getElementById("qtyValue").textContent = currentQty;
  });
  document.getElementById("qtyMinus").addEventListener("click", () => {
    currentQty = Math.max(1, currentQty - 1);
    document.getElementById("qtyValue").textContent = currentQty;
  });
  document.getElementById("addToCartBtn").addEventListener("click", (e) => {
    if (typeof window.pulse === "function") window.pulse(e.currentTarget, "btn-pulse");
    Cart.addItem(product.id, currentQty);
  });
  document.getElementById("buyNowBtn").addEventListener("click", (e) => {
    if (typeof window.pulse === "function") window.pulse(e.currentTarget, "btn-pulse");
    Cart.buyNowOnWhatsApp(product.id, currentQty);
  });

  if (typeof Cart !== "undefined") Cart.bindCustomerFields();

  renderRelatedProducts(product);
}

function renderRelatedProducts(product) {
  const mount = document.getElementById("related-products");
  if (!mount) return;
  const related = SITE_CONFIG.products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);
  if (related.length === 0) {
    mount.innerHTML = "";
    return;
  }
  mount.innerHTML = `
    <section class="section" style="padding-top:0;">
      <div class="container">
        <div class="section-title-center">
          <span class="eyebrow">You May Also Like</span>
          <h2 class="t-display-md">More ${escapeHtml(categoryName(product.category))}</h2>
        </div>
        <div class="product-grid">${related.map((p, i) => productCardHTML(p, i)).join("")}</div>
      </div>
    </section>`;
  bindAddToCartButtons(mount);
  observeReveals(mount);
}

window.onSiteReady(renderProductDetail);

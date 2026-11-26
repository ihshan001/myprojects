/* ============================================================================
   DEVI BANGLES — CART + WHATSAPP CHECKOUT
   ----------------------------------------------------------------------------
   Cart contents live in localStorage so they persist between pages and
   visits on the same device. Nothing is ever sent to a server — the only
   "backend" is WhatsApp itself. When the customer taps "Checkout on
   WhatsApp", we build a plain-text order summary and open:
     https://wa.me/<number>?text=<encoded order summary>
   which opens WhatsApp (app or web) with that message pre-filled in a
   chat to your shop number. The customer just hits send.
============================================================================ */

const Cart = (() => {
  const STORAGE_KEY = "devi_bangles_cart_v1";
  const CUSTOMER_KEY = "devi_bangles_customer_v1";

  /* ---------------------------------------------------------------
     Basic client-side rate limiting.
     This is a UX/abuse-prevention safeguard (stops accidental double
     clicks and rapid-fire spam of the WhatsApp checkout), NOT a
     security boundary — a static site has no server to enforce real
     rate limits against a determined scripted attacker. If you need
     genuine abuse protection (e.g. against bots hammering wa.me links),
     that has to live server-side or at your hosting/CDN edge (Cloudflare
     rate limiting rules, Netlify Edge Functions, etc.), since there is
     no backend here to enforce it against.
  --------------------------------------------------------------- */
  const _rateLimitTimestamps = {};
  function isRateLimited(key, minIntervalMs) {
    const now = Date.now();
    const last = _rateLimitTimestamps[key] || 0;
    if (now - last < minIntervalMs) return true;
    _rateLimitTimestamps[key] = now;
    return false;
  }

  function getCustomerInfo() {
    return Persist.get(CUSTOMER_KEY, { name: "", address: "" });
  }

  function saveCustomerInfo(info) {
    Persist.set(CUSTOMER_KEY, info);
  }

  // Keeps every Name/Address field on the page (cart drawer + product
  // page can both be present) filled in and in sync with each other.
  function bindCustomerFields() {
    const info = getCustomerInfo();
    document.querySelectorAll("[data-customer-name]").forEach((el) => (el.value = info.name || ""));
    document.querySelectorAll("[data-customer-address]").forEach((el) => (el.value = info.address || ""));

    document.querySelectorAll("[data-customer-name]").forEach((el) => {
      el.addEventListener("input", () => {
        const current = getCustomerInfo();
        current.name = el.value;
        saveCustomerInfo(current);
        document.querySelectorAll("[data-customer-name]").forEach((other) => {
          if (other !== el) other.value = el.value;
        });
      });
    });
    document.querySelectorAll("[data-customer-address]").forEach((el) => {
      el.addEventListener("input", () => {
        const current = getCustomerInfo();
        current.address = el.value;
        saveCustomerInfo(current);
        document.querySelectorAll("[data-customer-address]").forEach((other) => {
          if (other !== el) other.value = el.value;
        });
      });
    });
  }

  function getItems() {
    return Persist.get(STORAGE_KEY, []);
  }

  function saveItems(items) {
    Persist.set(STORAGE_KEY, items);
    updateCartBadge();
  }

  function findProduct(productId) {
    return SITE_CONFIG.products.find((p) => p.id === productId);
  }

  function addItem(productId, qty = 1) {
    if (isRateLimited("add-to-cart", 350)) return;
    const items = getItems();
    const existing = items.find((i) => i.id === productId);
    if (existing) {
      existing.qty += qty;
    } else {
      items.push({ id: productId, qty });
    }
    saveItems(items);
    showToast("Added to cart");
  }

  function updateQty(productId, qty) {
    let items = getItems();
    if (qty <= 0) {
      items = items.filter((i) => i.id !== productId);
    } else {
      const existing = items.find((i) => i.id === productId);
      if (existing) existing.qty = qty;
    }
    saveItems(items);
    renderCart();
  }

  function removeItem(productId) {
    const items = getItems().filter((i) => i.id !== productId);
    saveItems(items);
    renderCart();
  }

  function clearCart() {
    saveItems([]);
    renderCart();
  }

  function getEnrichedItems() {
    return getItems()
      .map((i) => {
        const product = findProduct(i.id);
        if (!product) return null;
        return { ...product, qty: i.qty };
      })
      .filter(Boolean);
  }

  function getSubtotal() {
    return getEnrichedItems().reduce((sum, i) => sum + i.price * i.qty, 0);
  }

  function getCount() {
    return getItems().reduce((sum, i) => sum + i.qty, 0);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatPrice(n) {
    return "Rs. " + Number(n).toLocaleString("en-LK");
  }

  function updateCartBadge() {
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      const count = getCount();
      el.textContent = count;
      el.style.display = count > 0 ? "flex" : "none";
      if (count > 0) {
        const iconBtn = el.closest(".icon-btn");
        if (iconBtn && typeof window.pulse === "function") window.pulse(iconBtn, "bump");
      }
    });
  }

  /* ---------------------------------------------------------------
     Build the WhatsApp order message and open wa.me with it filled in
     ---------------------------------------------------------------
     Anti-abuse: the message is NO LONGER built purely in the browser.
     The browser asks the server for a one-time order token
     (api/order-token.php). The server rate-limits per IP + device,
     enforces a minimum interval between orders, caps orders per hour,
     validates the customer info and recomputes the total from database
     prices — then returns the wa.me URL. Pranksters can no longer
     script hundreds of wa.me links to flood the shop owner's WhatsApp.
  --------------------------------------------------------------- */
  function requestOrderToken(items, qtyFor) {
    const payload = {
      name: getCustomerInfo().name,
      address: getCustomerInfo().address,
      items: items.map((it) => ({ id: it.id, qty: qtyFor ? qtyFor(it) : it.qty })),
      hp: (document.querySelector("[data-honeypot]") || {}).value || "",
    };
    const base = window.BASE_PATH || "";
    return fetch(base + "api/order-token.php", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    }).then(async (res) => {
      let data = null;
      try { data = await res.json(); } catch (e) { /* ignore */ }
      if (!res.ok || !data || !data.ok) {
        const err = new Error((data && data.error) || "Order could not be processed right now.");
        err.status = res.status;
        err.retryAfter = data && data.retryAfter;
        throw err;
      }
      return data;
    });
  }

  /* Demo-mode WhatsApp checkout: when the backend is unreachable (file://,
     GitHub Pages, DB down — window.SITE_FALLBACK is true), there is no
     order-token server to validate against. We build the order message
     client-side from the loaded config (the built-in sample data) and open
     wa.me directly — exactly like the original static site — so a client
     demo can still place orders. With a live backend the secure server flow
     is always used instead. */
  function buildDemoWhatsAppMessage(items) {
    const info = getCustomerInfo();
    const shopName = (window.SITE_CONFIG && window.SITE_CONFIG.shop && window.SITE_CONFIG.shop.name) || "Shop";
    const number = String((window.SITE_CONFIG && window.SITE_CONFIG.contact && window.SITE_CONFIG.contact.whatsappNumber) || "").replace(/\D/g, "");
    let msg = "Hello " + shopName + "! I'd like to place an order:\n\n";
    msg += "Name: " + info.name + "\n";
    msg += "Delivery Address: " + info.address + "\n\n";
    items.forEach((item, idx) => {
      msg += (idx + 1) + ". " + item.name + "\n";
      msg += "   Qty: " + item.qty + " x " + formatPrice(item.price) + " = " + formatPrice(item.price * item.qty) + "\n";
    });
    msg += "\nTotal: " + formatPrice(getSubtotal()) + "\n\n";
    msg += "Please confirm availability and delivery details. Thank you!";
    return "https://wa.me/" + number + "?text=" + encodeURIComponent(msg);
  }

  function openWhatsAppWithToken() {
    if (isRateLimited("whatsapp-checkout", 4000)) {
      showToast("Please wait a moment before trying again");
      return Promise.resolve(false);
    }
    const items = getEnrichedItems();
    if (items.length === 0) return Promise.resolve(false);
    // Demo mode: no backend → build the message locally.
    if (window.SITE_FALLBACK) {
      const url = buildDemoWhatsAppMessage(items);
      if (url.indexOf("wa.me/") === -1) {
        showToast("No WhatsApp number is set in the demo data.");
        return Promise.resolve(false);
      }
      window.open(url, "_blank");
      return Promise.resolve(true);
    }
    return requestOrderToken(items)
      .then((data) => {
        window.open(data.url, "_blank");
        return true;
      })
      .catch((err) => {
        showToast(err.retryAfter ? "Please wait " + err.retryAfter + "s before ordering again" : (err.message || "Order failed"));
        return false;
      });
  }

  function hasValidCustomerInfo() {
    const info = getCustomerInfo();
    if (!info.name || !info.name.trim() || !info.address || !info.address.trim()) {
      showToast("Please enter your name and delivery address");
      document.querySelector("[data-customer-name]")?.focus();
      return false;
    }
    return true;
  }

  function checkoutOnWhatsApp() {
    if (getItems().length === 0) return;
    if (!hasValidCustomerInfo()) return;
    openWhatsAppWithToken();
  }

  /* Buy a single product directly (used on the product detail page) */
  function buyNowOnWhatsApp(productId, qty = 1) {
    const product = findProduct(productId);
    if (!product) return;
    if (!hasValidCustomerInfo()) return;
    const fakeItem = { id: product.id, qty };
    // Demo mode: open wa.me directly with the single item.
    if (window.SITE_FALLBACK) {
      const url = buildDemoWhatsAppMessage([{ ...product, qty }]);
      if (url.indexOf("wa.me/") === -1) {
        showToast("No WhatsApp number is set in the demo data.");
        return;
      }
      window.open(url, "_blank");
      return;
    }
    requestOrderToken([fakeItem])
      .then((data) => {
        window.open(data.url, "_blank");
      })
      .catch((err) => {
        showToast(err.retryAfter ? "Please wait " + err.retryAfter + "s before ordering again" : (err.message || "Order failed"));
      });
  }

  function showToast(text) {
    let toast = document.querySelector(".toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.innerHTML = `<span class="material-symbols-outlined">check_circle</span><span data-toast-text></span>`;
      document.body.appendChild(toast);
    }
    toast.querySelector("[data-toast-text]").textContent = text;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  /* ---------------------------------------------------------------
     Render the cart drawer markup (called on every page that has it)
  --------------------------------------------------------------- */
  function renderCart() {
    const container = document.querySelector("[data-cart-items]");
    const footer = document.querySelector("[data-cart-footer]");
    if (!container) return;

    const items = getEnrichedItems();
    const basePath = window.CART_BASE_PATH || "";
    const cartImg = (path) => (/^https?:\/\//i.test(path) ? path : basePath + path);

    if (items.length === 0) {
      container.innerHTML = `
        <div class="cart-empty">
          <span class="material-symbols-outlined">shopping_bag</span>
          <p>Your cart is empty.</p>
        </div>`;
      if (footer) footer.style.display = "none";
      return;
    }

    if (footer) footer.style.display = "block";

    container.innerHTML = items
      .map(
        (item) => `
      <div class="cart-item">
        <img src="${escapeHtml(typeof window.resolveImage === "function" ? window.resolveImage(item.image) : cartImg(item.image))}" alt="${escapeHtml(item.name)}">
        <div class="cart-item-info">
          <span class="cart-item-name">${escapeHtml(item.name)}</span>
          <span class="cart-item-price">${formatPrice(item.price)} each</span>
          <div class="cart-qty">
            <button aria-label="Decrease quantity" data-qty-minus="${escapeHtml(item.id)}">−</button>
            <span>${escapeHtml(item.qty)}</span>
            <button aria-label="Increase quantity" data-qty-plus="${escapeHtml(item.id)}">+</button>
          </div>
        </div>
        <button class="cart-item-remove material-symbols-outlined" aria-label="Remove item" data-remove="${escapeHtml(item.id)}">close</button>
      </div>`
      )
      .join("");

    const subtotalEl = document.querySelector("[data-cart-subtotal]");
    if (subtotalEl) subtotalEl.textContent = formatPrice(getSubtotal());

    container.querySelectorAll("[data-qty-plus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-plus");
        const current = getItems().find((i) => i.id === id);
        updateQty(id, (current?.qty || 0) + 1);
      });
    });
    container.querySelectorAll("[data-qty-minus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-minus");
        const current = getItems().find((i) => i.id === id);
        updateQty(id, (current?.qty || 1) - 1);
      });
    });
    container.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => removeItem(btn.getAttribute("data-remove")));
    });
  }

  function openDrawer() {
    document.querySelector(".cart-drawer")?.classList.add("open");
    document.querySelector(".cart-overlay")?.classList.add("open");
    document.body.style.overflow = "hidden";
    renderCart();
  }

  function closeDrawer() {
    document.querySelector(".cart-drawer")?.classList.remove("open");
    document.querySelector(".cart-overlay")?.classList.remove("open");
    document.body.style.overflow = "";
  }

  function init() {
    updateCartBadge();
    renderCart();
    bindCustomerFields();

    document.querySelectorAll("[data-open-cart]").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        openDrawer();
      })
    );
    document.querySelectorAll("[data-close-cart]").forEach((btn) =>
      btn.addEventListener("click", closeDrawer)
    );
    document.querySelector(".cart-overlay")?.addEventListener("click", closeDrawer);
    document.querySelector("[data-checkout-whatsapp]")?.addEventListener("click", (e) => {
      if (typeof window.pulse === "function") window.pulse(e.currentTarget, "btn-pulse");
      checkoutOnWhatsApp();
    });
  }

  return {
    addItem,
    updateQty,
    removeItem,
    clearCart,
    getItems,
    getEnrichedItems,
    getSubtotal,
    getCount,
    formatPrice,
    checkoutOnWhatsApp,
    buyNowOnWhatsApp,
    getCustomerInfo,
    saveCustomerInfo,
    bindCustomerFields,
    renderCart,
    openDrawer,
    closeDrawer,
    showToast,
    init,
  };
})();

window.onSiteReady(() => Cart.init());

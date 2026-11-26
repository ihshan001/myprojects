/* ============================================================================
   DEVI BANGLES — CMS APPLICATION
   Renders every section of the admin portal from the JSON API (api.php).
   Role-aware: admins get full control; clients get limited editing of existing
   products and approved content/pages, plus product availability toggles.
============================================================================ */
(function () {
  "use strict";

  const API = window.CMS.base;
  const ROLE = window.CMS.role;
  let CSRF = window.CMS.csrf;

  /* ---------------- helpers ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  async function api(action, params, opts) {
    opts = opts || {};
    let url = API + "?action=" + encodeURIComponent(action);
    const cfg = { headers: {} };
    if (opts.method === "POST") {
      cfg.method = "POST";
      cfg.headers["X-CSRF-Token"] = CSRF;
      if (opts.formData) {
        cfg.body = opts.formData;
      } else {
        cfg.headers["Content-Type"] = "application/json";
        cfg.body = JSON.stringify(params || {});
      }
    } else {
      const q = new URLSearchParams(params || {}).toString();
      if (q) url += "&" + q;
    }
    const res = await fetch(url, cfg);
    let data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok || !data || !data.ok) {
      const err = new Error((data && data.error) || "Request failed (" + res.status + ")");
      err.status = res.status;
      throw err;
    }
    if (data.csrf) CSRF = data.csrf;
    return data;
  }

  function toast(msg, type) {
    const stack = $("#toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = "toast " + (type || "ok");
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 300); }, 2800);
  }

  function openModal(html, wide) {
    const backdrop = $("#modalBackdrop");
    const box = $("#modalBox");
    box.className = "modal" + (wide ? " wide" : "");
    box.innerHTML = html;
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    // Bind EVERY close control inside the modal — the X at the top AND the
    // Cancel button in the footer (previously only the first [data-close]
    // got a handler, so Cancel did nothing).
    $$("[data-close]", box).forEach((el) => { el.onclick = closeModal; });
  }
  function closeModal() {
    $("#modalBackdrop").hidden = true;
    document.body.style.overflow = "";
  }
  $("#modalBackdrop").addEventListener("click", (e) => { if (e.target.id === "modalBackdrop") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modalBackdrop").hidden) closeModal(); });

  function confirmDialog(message, onYes) {
    openModal(`
      <div class="modal-head"><h3>Please confirm</h3><button class="modal-close" data-close>×</button></div>
      <p class="hint" style="font-size:14px;color:var(--ink);">${esc(message)}</p>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-danger" data-yes>Yes, continue</button>
      </div>`);
    $("[data-close]", $("#modalBox")).onclick = closeModal;
    $("[data-yes]", $("#modalBox")).onclick = () => { closeModal(); onYes(); };
  }

  function setViewTitle(t) { $("#view-title").textContent = t; }

  /* For every .tbl table, copy the <thead> column names onto each <td> as a
     data-label attribute. On mobile the CSS turns rows into stacked cards
     that show these labels (desktop ignores them). */
  function applyTableLabels(root) {
    const scope = root || document;
    $$("table.tbl", scope).forEach((tbl) => {
      const ths = Array.from(tbl.querySelectorAll("thead th"));
      const labels = ths.map((th) => th.textContent.trim());
      tbl.querySelectorAll("tbody tr").forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => {
          td.setAttribute("data-label", labels[i] || "");
        });
      });
    });
  }
  // Re-apply whenever the view content changes (renders, pagination, filters).
  const _viewMount = document.getElementById("view-mount");
  if (_viewMount) {
    const _viewObserver = new MutationObserver((muts) => {
      if (muts.some((m) => m.addedNodes.length)) {
        clearTimeout(_viewObserver._t);
        _viewObserver._t = setTimeout(() => applyTableLabels(document), 60);
      }
    });
    _viewObserver.observe(_viewMount, { childList: true, subtree: true });
  }
  applyTableLabels(document);

  /* ---------------- view router ---------------- */
  const views = {};

  function showView(name) {
    const mount = $("#view-mount");
    $$("#sidebar-nav .nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
    setViewTitle(({ overview: "Overview", products: "Products", categories: "Categories",
                    content: "Content & Pages", orders: "Orders / Abuse Log", users: "Users", settings: "Settings" })[name] || "Overview");
    if (!views[name]) { mount.innerHTML = '<div class="loading">Loading…</div>'; return; }
    views[name](mount);
  }

  /* ================= OVERVIEW ================= */
  views.overview = async function (mount) {
    mount.innerHTML = '<div class="loading">Loading…</div>';
    try {
      const d = await api("overview");
      const s = d.stats;
      const tiles = [];
      if (ROLE === "admin") {
        tiles.push(["Products", s.products, "total in catalog"],
                   ["Active products", s.activeProducts, "visible on the store"],
                   ["Categories", s.categories, "collections"],
                   ["Users", s.users, "CMS accounts"],
                   ["Orders today", s.ordersToday, "WhatsApp order intents"],
                   ["Orders total", s.ordersTotal, "since launch"],
                   ["Blocked IPs", s.blockedIps, "abusive visitors"],
                   ["Site cache", s.cacheState, "public API cache"]);
      } else {
        tiles.push(["Products", s.products, "total in catalog"],
                   ["Active", s.activeProducts, "visible on the store"],
                   ["Inactive", s.inactiveProducts, "hidden — you can toggle these"]);
      }
      mount.innerHTML = `
        <div class="stats-grid">
          ${tiles.map(([label, num, sub]) => `
            <div class="stat"><div class="stat-num">${esc(num)}</div>
            <div class="stat-label">${esc(label)}</div><div class="stat-sub">${esc(sub)}</div></div>`).join("")}
        </div>
        ${ROLE === "client" ? `
        <div class="card" style="margin-top:18px;">
          <h3>Your role: Client</h3>
          <p class="hint">You can edit existing products and approved store content/pages, and mark products <strong>active</strong> (visible) or <strong>inactive</strong> (hidden). Creating or deleting records and managing users or system settings remains admin-only.</p>
        </div>` : `
        <div class="card" style="margin-top:18px;">
          <h3>Quick tips</h3>
          <ul style="padding-left:18px;color:var(--muted);line-height:1.8;">
            <li>Products &rarr; upload a photo and it is <strong>automatically converted to WebP</strong>.</li>
            <li>Anything you save <strong>purges the site cache</strong> — the store updates instantly.</li>
            <li>Check <strong>Orders / Abuse</strong> regularly and block suspicious IPs.</li>
            <li>Rate limits, cache TTL and the blocked-IP list live in <strong>Settings</strong>.</li>
          </ul>
        </div>`}`;
    } catch (e) {
      mount.innerHTML = `<div class="alert alert-error">${esc(e.message)}</div>`;
    }
  };

  /* ================= PRODUCTS ================= */
  let prodState = { page: 1, search: "", category: "", status: "" };

  views.products = async function (mount) {
    mount.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h3>Products</h3>
          ${ROLE === "admin" ? '<button class="btn btn-primary" data-add>+ Add product</button>' : ""}
        </div>
        <div class="toolbar">
          <input type="text" placeholder="Search name…" data-search value="${esc(prodState.search)}">
          <select data-cat>
            <option value="">All categories</option>
          </select>
          <select data-status>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div class="table-wrap"><table class="tbl">
          <thead><tr>
            <th></th><th>Name</th><th>Category</th><th>Price</th><th>Badge</th><th>Status</th>
            ${ROLE === "admin" ? "<th>Featured</th>" : ""}<th>Active on store</th>${ROLE === "admin" ? "<th></th>" : ""}
          </tr></thead>
          <tbody data-rows><tr><td colspan="9" class="empty">Loading…</td></tr></tbody>
        </table></div>
        <div class="pagination" data-pagination></div>
      </div>`;

    if (ROLE === "admin") {
      $("[data-add]", mount).onclick = () => productForm();
    }

    // category filter options
    try {
      const cats = await api("categories");
      $("[data-cat]", mount).innerHTML = `<option value="">All categories</option>` +
        cats.items.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join("");
      $("[data-cat]", mount).value = prodState.category;
      $("[data-status]", mount).value = prodState.status;
    } catch (e) { /* client role: categories endpoint is admin-only, ignore */ }

    let debounce;
    $("[data-search]", mount).addEventListener("input", (e) => {
      clearTimeout(debounce);
      debounce = setTimeout(() => { prodState.search = e.target.value.trim(); prodState.page = 1; loadProducts(mount); }, 300);
    });
    $("[data-cat]", mount).addEventListener("change", (e) => { prodState.category = e.target.value; prodState.page = 1; loadProducts(mount); });
    $("[data-status]", mount).addEventListener("change", (e) => { prodState.status = e.target.value; prodState.page = 1; loadProducts(mount); });

    loadProducts(mount);
  };

  async function loadProducts(mount) {
    const rows = $("[data-rows]", mount);
    try {
      const d = await api("products", { page: prodState.page, search: prodState.search, category: prodState.category, status: prodState.status });
      if (!d.items.length) {
        rows.innerHTML = '<tr><td colspan="9" class="empty">No products found.</td></tr>';
      } else {
        rows.innerHTML = d.items.map((p) => `
          <tr data-id="${p.id}">
            <td>${p.image ? `<img class="thumb" src="${"../" + esc(p.image)}" alt="">` : '<span class="empty">—</span>'}</td>
            <td><strong>${esc(p.name)}</strong><br><span class="mono hint">${esc(p.slug)}</span></td>
            <td>${esc(p.category_name)}</td>
            <td class="num">Rs. ${Number(p.price).toLocaleString()}</td>
            <td>${p.badge ? `<span class="badge ${p.badge.toLowerCase() === "bestseller" ? "best" : "new"}">${esc(p.badge)}</span>` : "—"}</td>
            <td><span class="badge ${p.is_active ? "on" : "off"}" data-status-badge>${p.is_active ? "active" : "inactive"}</span></td>
            ${ROLE === "admin" ? `<td>${p.featured ? "★" : "—"}</td>` : ""}
            <td>
              <label class="switch" title="Toggle active/inactive">
                <input type="checkbox" data-toggle ${p.is_active ? "checked" : ""}>
                <span class="slider"></span>
              </label>
            </td>
            <td>
              <button class="icon-btn" data-edit title="Edit">✎</button>
              ${ROLE === "admin" ? '<button class="icon-btn danger" data-del title="Delete">🗑</button>' : ""}
            </td>
          </tr>`).join("");
      }

      $$("[data-toggle]", rows).forEach((cb) => {
        cb.addEventListener("change", async () => {
          const tr = cb.closest("tr");
          const id = tr.dataset.id;
          cb.disabled = true;
          try {
            const d = await api("product_toggle", { id, active: cb.checked ? 1 : 0 }, { method: "POST" });
            toast(d.message);
            // Reflect the new status in the row immediately (no reload needed)
            const badge = tr.querySelector("[data-status-badge]");
            if (badge) {
              badge.textContent = cb.checked ? "active" : "inactive";
              badge.className = "badge " + (cb.checked ? "on" : "off");
            }
          } catch (e) { toast(e.message, "err"); cb.checked = !cb.checked; }
          cb.disabled = false;
        });
      });
      // Edit is available to BOTH roles (clients can edit products); delete is admin-only.
      $$("[data-edit]", rows).forEach((b) => b.addEventListener("click", () => productForm(Number(b.closest("tr").dataset.id))));
      if (ROLE === "admin") {
        $$("[data-del]", rows).forEach((b) => b.addEventListener("click", () => {
          const id = Number(b.closest("tr").dataset.id);
          const name = b.closest("tr").querySelector("strong").textContent;
          confirmDialog(`Delete "${name}"? This cannot be undone.`, async () => {
            try { const r = await api("product_delete", { id }, { method: "POST" }); toast(r.message); loadProducts(mount); }
            catch (e) { toast(e.message, "err"); }
          });
        }));
      }

      const totalPages = Math.max(1, Math.ceil(d.total / d.per));
      const pg = $("[data-pagination]", mount);
      let pageBtns = "";
      const shown = [];
      for (let p = 1; p <= totalPages; p++) {
        if (totalPages > 9 && p > 2 && p < totalPages - 1 && Math.abs(p - d.page) > 1) continue;
        shown.push(p);
      }
      pageBtns = shown.map((p) => `<button class="${p === d.page ? "active" : ""}" data-pg="${p}">${p}</button>`).join("");
      pg.innerHTML = `
        <button data-pg="${d.page - 1}" ${d.page <= 1 ? "disabled" : ""}>← Prev</button>
        ${pageBtns}
        <button data-pg="${d.page + 1}" ${d.page >= totalPages ? "disabled" : ""}>Next →</button>
        <span class="page-info">${d.total} products · page ${d.page} of ${totalPages}</span>`;
      $$("[data-pg]", pg).forEach((b) => b.addEventListener("click", () => {
        const p = Number(b.dataset.pg);
        if (p >= 1 && p <= totalPages) { prodState.page = p; loadProducts(mount); }
      }));
    } catch (e) {
      rows.innerHTML = `<tr><td colspan="9" class="empty">${esc(e.message)}</td></tr>`;
    }
  }

  async function productForm(id) {
    let p = { name: "", slug: "", category_id: "", price: "", image: "", badge: "", description: "", featured: 0, is_active: 1, sort_order: 0 };
    if (id) {
      try { p = (await api("product", { id })).item; } catch (e) { toast(e.message, "err"); return; }
    }
    let cats = [];
    try { cats = (await api("categories")).items; } catch (e) { /* ignore */ }

    openModal(`
      <div class="modal-head"><h3>${id ? "Edit product" : "Add product"}</h3><button class="modal-close" data-close>×</button></div>
      <div class="modal-body">
        <div class="row2">
          <label class="field"><span>Product name *</span><input type="text" data-f="name" value="${esc(p.name)}"></label>
          <label class="field"><span>Slug (URL id, no spaces) *</span><input type="text" data-f="slug" value="${esc(p.slug)}" placeholder="bangle-009"></label>
        </div>
        <div class="row3">
          <label class="field"><span>Category *</span>
            <select data-f="category_id">
              <option value="">— choose —</option>
              ${cats.map((c) => `<option value="${c.id}" ${String(c.id) === String(p.category_id) ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
            </select></label>
          <label class="field"><span>Price (Rs.) *</span><input type="number" min="1" step="0.01" data-f="price" value="${esc(p.price)}"></label>
          <label class="field"><span>Badge</span>
            <select data-f="badge">
              ${["", "New", "Bestseller", "Bridal"].map((b) => `<option value="${b}" ${p.badge === b ? "selected" : ""}>${b || "— none —"}</option>`).join("")}
            </select></label>
        </div>
        <label class="field"><span>Description</span><textarea data-f="description" rows="3">${esc(p.description)}</textarea></label>
        <div class="row3">
          <label class="field"><span>Sort order</span><input type="number" data-f="sort_order" value="${esc(p.sort_order)}"></label>
          <label class="field"><span>Featured (homepage)</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="featured" ${p.featured ? "checked" : ""}><span class="slider"></span></label></label>
          <label class="field"><span>Active on store</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="is_active" ${p.is_active ? "checked" : ""}><span class="slider"></span></label></label>
        </div>
        <div class="field">
          <span>Product photo (auto-converts to WebP)</span>
          <div class="upload-box">
            <img class="preview" src="${p.image ? "../" + esc(p.image) : ""}" alt="preview" style="${p.image ? "" : "display:none;"}">
            <button class="btn btn-ghost btn-sm" data-pick>Choose image…</button>
            <button class="btn btn-ghost btn-sm" data-libpick>📚 Library…</button>
            <input type="file" accept="image/*" data-file>
            <input type="hidden" data-f="image" value="${esc(p.image)}">
            <div class="current">${p.image ? esc(p.image) : "No image yet"}</div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-save>${id ? "Save changes" : "Create product"}</button>
      </div>`, true);

    const box = $("#modalBox");
    $("[data-close]", box).onclick = closeModal;

    wireUploadBox(box, "products", "image", "[data-f='slug']");

    $("[data-save]", box).onclick = async () => {
      const payload = { id: id || 0 };
      ["name", "slug", "category_id", "price", "badge", "description", "sort_order", "image"].forEach((k) => {
        const el = $("[data-f='" + k + "']", box);
        if (el) payload[k] = el.value;
      });
      payload.featured = $("[data-f='featured']", box).checked ? 1 : 0;
      payload.is_active = $("[data-f='is_active']", box).checked ? 1 : 0;
      const btn = $("[data-save]", box);
      btn.disabled = true;
      try {
        const r = await api("product_save", payload, { method: "POST" });
        toast(r.message);
        closeModal();
        views.products($("#view-mount"));
      } catch (e) { toast(e.message, "err"); }
      btn.disabled = false;
    };
  }

  /* ================= CATEGORIES (admin) ================= */
  views.categories = async function (mount) {
    mount.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>Categories</h3><button class="btn btn-primary" data-add>+ Add category</button></div>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th></th><th>Name</th><th>Slug</th><th>Products</th><th>Homepage</th><th>Featured</th><th>Active</th><th>Sort</th><th></th></tr></thead>
          <tbody data-rows><tr><td colspan="9" class="empty">Loading…</td></tr></tbody>
        </table></div>
      </div>`;
    $("[data-add]", mount).onclick = () => categoryForm();
    try {
      const d = await api("categories");
      const rows = $("[data-rows]", mount);
      if (!d.items.length) { rows.innerHTML = '<tr><td colspan="9" class="empty">No categories yet.</td></tr>'; return; }
      rows.innerHTML = d.items.map((c) => `
        <tr data-id="${c.id}">
          <td>${c.image ? `<img class="thumb" src="${"../" + esc(c.image)}" alt="">` : "—"}</td>
          <td><strong>${esc(c.name)}</strong></td>
          <td class="mono">${esc(c.slug)}</td>
          <td class="num">${c.product_count}</td>
          <td>${c.show_on_homepage ? "✓" : "—"}</td>
          <td>${c.featured ? "★" : "—"}</td>
          <td><span class="badge ${c.is_active ? "on" : "off"}">${c.is_active ? "active" : "inactive"}</span></td>
          <td class="num">${c.sort_order}</td>
          <td>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </td>
        </tr>`).join("");
      $$("[data-edit]", rows).forEach((b) => b.addEventListener("click", () => categoryForm(Number(b.closest("tr").dataset.id))));
      $$("[data-del]", rows).forEach((b) => b.addEventListener("click", () => {
        const id = Number(b.closest("tr").dataset.id);
        const name = b.closest("tr").querySelector("strong").textContent;
        confirmDialog(`Delete category "${name}"? Categories with products cannot be deleted.`, async () => {
          try { const r = await api("category_delete", { id }, { method: "POST" }); toast(r.message); views.categories(mount); }
          catch (e) { toast(e.message, "err"); }
        });
      }));
    } catch (e) { $("[data-rows]", mount).innerHTML = `<tr><td colspan="9" class="empty">${esc(e.message)}</td></tr>`; }
  };

  async function categoryForm(id) {
    let c = { name: "", slug: "", description: "", image: "", featured: 0, wide: 0, show_on_homepage: 1, is_active: 1, sort_order: 0 };
    if (id) {
      try {
        const all = (await api("categories")).items;
        const found = all.find((x) => x.id === id);
        if (found) c = found;
      } catch (e) { toast(e.message, "err"); return; }
    }
    openModal(`
      <div class="modal-head"><h3>${id ? "Edit category" : "Add category"}</h3><button class="modal-close" data-close>×</button></div>
      <div class="modal-body">
        <div class="row2">
          <label class="field"><span>Name *</span><input type="text" data-f="name" value="${esc(c.name)}"></label>
          <label class="field"><span>Slug *</span><input type="text" data-f="slug" value="${esc(c.slug)}" placeholder="bangles"></label>
        </div>
        <label class="field"><span>Description</span><textarea data-f="description" rows="2">${esc(c.description)}</textarea></label>
        <div class="row3">
          <label class="field"><span>Sort order</span><input type="number" data-f="sort_order" value="${esc(c.sort_order)}"></label>
          <label class="field"><span>Featured (big tile)</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="featured" ${c.featured ? "checked" : ""}><span class="slider"></span></label></label>
          <label class="field"><span>Wide tile</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="wide" ${c.wide ? "checked" : ""}><span class="slider"></span></label></label>
        </div>
        <div class="row2">
          <label class="field"><span>Show on homepage</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="show_on_homepage" ${c.show_on_homepage ? "checked" : ""}><span class="slider"></span></label></label>
          <label class="field"><span>Active (visible)</span>
            <label class="switch" style="margin-top:6px;"><input type="checkbox" data-f="is_active" ${c.is_active ? "checked" : ""}><span class="slider"></span></label></label>
        </div>
        <div class="field">
          <span>Category image (auto-converts to WebP)</span>
          <div class="upload-box">
            <img class="preview" src="${c.image ? "../" + esc(c.image) : ""}" alt="preview" style="${c.image ? "" : "display:none;"}">
            <button class="btn btn-ghost btn-sm" data-pick>Choose image…</button>
            <button class="btn btn-ghost btn-sm" data-libpick>📚 Library…</button>
            <input type="file" accept="image/*" data-file>
            <input type="hidden" data-f="image" value="${esc(c.image)}">
            <div class="current">${c.image ? esc(c.image) : "No image yet"}</div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-save>${id ? "Save changes" : "Create category"}</button>
      </div>`);

    const box = $("#modalBox");
    $("[data-close]", box).onclick = closeModal;
    wireUploadBox(box, "categories", "image", "[data-f='slug']");

    $("[data-save]", box).onclick = async () => {
      const payload = { id: id || 0 };
      ["name", "slug", "description", "sort_order", "image"].forEach((k) => {
        const el = $("[data-f='" + k + "']", box);
        if (el) payload[k] = el.value;
      });
      payload.featured = $("[data-f='featured']", box).checked ? 1 : 0;
      payload.wide = $("[data-f='wide']", box).checked ? 1 : 0;
      payload.show_on_homepage = $("[data-f='show_on_homepage']", box).checked ? 1 : 0;
      payload.is_active = $("[data-f='is_active']", box).checked ? 1 : 0;
      const btn = $("[data-save]", box);
      btn.disabled = true;
      try {
        const r = await api("category_save", payload, { method: "POST" });
        toast(r.message);
        closeModal();
        views.categories($("#view-mount"));
      } catch (e) { toast(e.message, "err"); }
      btn.disabled = false;
    };
  }

  /* ================= CONTENT & PAGES (admin) ================= */
  views.content = async function (mount) {
    // Admin sees every tab; client sees only the groups they may edit
    // (contact, hero, trust markers, heritage, custom CTA, pages).
    const allTabs = ["shop", "contact", "navLinksRight", "hero", "trustMarkers", "heritage", "customCta", "footer", "pages"];
    const clientTabs = ["contact", "hero", "trustMarkers", "heritage", "customCta", "pages"];
    const tabs = ROLE === "admin" ? allTabs : clientTabs;
    const tabLabel = (t) => (t === "navLinksRight" ? "Nav Links" : t[0].toUpperCase() + t.slice(1));
    mount.innerHTML = `
      <div class="card">
        <div class="tabs" data-tabs>
          ${tabs.map((t) => `<button data-tab="${t}" class="${t === tabs[0] ? "active" : ""}">${tabLabel(t)}</button>`).join("")}
        </div>
        ${ROLE !== "admin" ? '<p class="hint" style="margin-bottom:12px;">You can edit existing content here. Adding or removing items (rows, pages) is for administrators.</p>' : ""}
        <div data-panel></div>
      </div>`;
    const panels = { shop: contentShop, contact: contentContact, navLinksRight: contentNavLinks, hero: contentHero,
                     trustMarkers: contentTrust, heritage: contentHeritage, customCta: contentCta, footer: contentFooter, pages: contentPages };
    const loadTab = (name) => {
      $$("[data-tab]", mount).forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
      $("[data-panel]", mount).innerHTML = '<div class="loading">Loading…</div>';
      panels[name]($("[data-panel]", mount));
    };
    $$("[data-tab]", mount).forEach((b) => b.addEventListener("click", () => loadTab(b.dataset.tab)));
    loadTab(tabs[0]);
  };

  async function contentGet(group) {
    const d = await api("settings_get", { group });
    return d.value || {};
  }

  function contentFormShell(title, onSave) {
    return `
      <div class="card-head"><h3>${title}</h3></div>
      <div class="modal-body" style="padding:0;" data-fields></div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-save>Save changes</button>
      </div>`;
  }

  async function contentShop(mount) {
    const v = await contentGet("shop");
    mount.innerHTML = contentFormShell("Shop identity") + "";
    mount.innerHTML = `
      <div class="card-head"><h3>Shop identity</h3><button class="btn btn-primary" data-save>Save</button></div>
      <div class="row2">
        <label class="field"><span>Shop name</span><input type="text" data-f="name" value="${esc(v.name)}"></label>
        <label class="field"><span>Tagline</span><input type="text" data-f="tagline" value="${esc(v.tagline)}"></label>
        <label class="field"><span>Logo text (shown when no logo image)</span><input type="text" data-f="logoText" value="${esc(v.logoText)}"></label>
        <label class="field"><span>Logo image path (optional, overrides logo text)</span><input type="text" data-f="logoImage" value="${esc(v.logoImage)}"></label>
        <label class="field"><span>Monogram (loader watermark)</span><input type="text" data-f="monogram" value="${esc(v.monogram)}"></label>
        <label class="field"><span>Established</span><input type="text" data-f="established" value="${esc(v.established)}"></label>
        <label class="field"><span>Established location</span><input type="text" data-f="establishedLocation" value="${esc(v.establishedLocation)}"></label>
        <label class="field"><span>Region tag (under logo)</span><input type="text" data-f="regionTag" value="${esc(v.regionTag)}"></label>
        <label class="field"><span>Favicon path</span><input type="text" data-f="favicon" value="${esc(v.favicon)}"></label>
      </div>
      <label class="field" style="margin-top:12px;"><span>Meta description</span><textarea data-f="metaDescription" rows="2">${esc(v.metaDescription)}</textarea></label>
      <div class="field" style="margin-top:12px;">
        <span>Logo image (optional — auto-converts to WebP)</span>
        ${uploadBoxHTML(v.logoImage, "No logo image — the text logo is used", "logoImage")}
      </div>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    $("[data-save]", mount).onclick = () => saveGroup("shop", collectFields(mount));
    // Shop identity logo belongs in images/logo (was "misc" — wrong folder).
    wireUploadBox(mount, "logo", "logoImage", "[data-f='name']");
  }

  async function contentContact(mount) {
    const v = await contentGet("contact");
    mount.innerHTML = `
      <div class="card-head"><h3>Contact & WhatsApp</h3><button class="btn btn-primary" data-save>Save</button></div>
      <div class="row2">
        <label class="field"><span>WhatsApp number (digits only, intl format)</span><input type="text" data-f="whatsappNumber" value="${esc(v.whatsappNumber)}"></label>
        <label class="field"><span>Phone display</span><input type="text" data-f="phoneDisplay" value="${esc(v.phoneDisplay)}"></label>
        <label class="field"><span>Email</span><input type="text" data-f="email" value="${esc(v.email)}"></label>
        <label class="field"><span>Address</span><input type="text" data-f="address" value="${esc(v.address)}"></label>
        <label class="field"><span>Facebook URL</span><input type="text" data-f="social.facebook" value="${esc((v.social || {}).facebook || "")}"></label>
        <label class="field"><span>Instagram URL</span><input type="text" data-f="social.instagram" value="${esc((v.social || {}).instagram || "")}"></label>
        <label class="field"><span>TikTok URL</span><input type="text" data-f="social.tiktok" value="${esc((v.social || {}).tiktok || "")}"></label>
      </div>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    $("[data-save]", mount).onclick = () => {
      const out = { social: {} };
      $$("[data-f]", mount).forEach((el) => {
        const key = el.dataset.f;
        if (key.startsWith("social.")) out.social[key.split(".")[1]] = el.value;
        else out[key] = el.value;
      });
      saveGroup("contact", out);
    };
  }

  async function contentNavLinks(mount) {
    const v = await contentGet("navLinksRight");
    const rows = (v || []).map((l, i) => `
      <div class="repeater-row">
        <input type="text" placeholder="Label (e.g. Story)" data-l="${i}" value="${esc(l.label)}">
        <input type="text" placeholder="Href (e.g. index.html#heritage)" data-h="${i}" value="${esc(l.href)}" class="wide">
        <button class="icon-btn danger" data-del="${i}">✕</button>
      </div>`).join("");
    mount.innerHTML = `
      <div class="card-head"><h3>Nav links (right side of main nav)</h3><button class="btn btn-primary" data-save>Save</button></div>
      <p class="hint" style="margin-bottom:10px;">Extra links shown in the desktop nav and mobile menu.</p>
      <div class="repeater" data-repeater>${rows || '<div class="empty">No links yet.</div>'}</div>
      <button class="btn btn-ghost btn-sm" data-add style="margin-top:10px;">+ Add link</button>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    const rep = $("[data-repeater]", mount);
    let counter = (v || []).length;
    $("[data-add]", mount).onclick = () => {
      const row = document.createElement("div");
      row.className = "repeater-row";
      row.innerHTML = `<input type="text" placeholder="Label" data-l="${counter}">
                       <input type="text" placeholder="Href" data-h="${counter}" class="wide">
                       <button class="icon-btn danger" data-del="${counter}">✕</button>`;
      rep.appendChild(row); counter++;
      rep.querySelector(".empty")?.remove();
      bindRepeaterRemove(rep);
    };
    bindRepeaterRemove(rep);
    $("[data-save]", mount).onclick = () => {
      const out = $$(".repeater-row", rep).map((r) => ({
        label: $("[data-l]", r).value.trim(),
        href: $("[data-h]", r).value.trim(),
      })).filter((x) => x.label || x.href);
      saveGroup("navLinksRight", out);
    };
  }

  function bindRepeaterRemove(rep) {
    $$("[data-del]", rep).forEach((b) => b.onclick = () => { b.closest(".repeater-row").remove(); });
  }

  /* Reusable image-upload box wiring (used by Shop logo, Hero, Heritage,
     Products, Categories). Expects inside the given root: [data-pick] button,
     [data-libpick] button, [data-file] input, .preview img, an input named
     [data-f="<field>"], and a .current label. */
  function wireUploadBox(box, folder, field, nameFrom) {
    field = field || "image";
    const fileInput = $("[data-file]", box);
    const pick = $("[data-pick]", box);
    if (!fileInput || !pick) return;
    pick.onclick = () => fileInput.click();
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files[0];
      if (!f) return;
      const fd = new FormData();
      fd.append("file", f);
      fd.append("folder", folder);
      const nameEl = nameFrom ? $(nameFrom, box) : null;
      fd.append("basename", (nameEl && nameEl.value.trim()) || "image");
      pick.disabled = true;
      pick.textContent = "Converting to WebP…";
      try {
        const r = await api("upload", null, { method: "POST", formData: fd });
        const target = $("[data-f='" + field + "']", box);
        if (target) target.value = r.path;
        const img = $(".preview", box);
        if (img) { img.src = "../" + r.path; img.style.display = ""; }
        const cur = $(".current", box);
        if (cur) cur.textContent = r.path;
        toast(r.message);
      } catch (e) { toast(e.message, "err"); }
      pick.disabled = false;
      pick.textContent = "Choose image…";
    });
    // "Library…" button → open the image library picker
    const libPick = $("[data-libpick]", box);
    if (libPick) {
      libPick.onclick = () => openLibraryPicker((path) => {
        const target = $("[data-f='" + field + "']", box);
        if (target) target.value = path;
        const img = $(".preview", box);
        if (img) { img.src = "../" + path; img.style.display = ""; }
        const cur = $(".current", box);
        if (cur) cur.textContent = path;
        toast("Image applied: " + path);
      }, ($("[data-f='" + field + "']", box) || {}).value || "");
    }
  }

  function uploadBoxHTML(value, label, field) {
    field = field || "image";
    return `
      <div class="upload-box">
        <img class="preview" src="${value ? "../" + esc(value) : ""}" alt="preview" style="${value ? "" : "display:none;"}">
        <button class="btn btn-ghost btn-sm" data-pick>Choose image…</button>
        <button class="btn btn-ghost btn-sm" data-libpick>📚 Library…</button>
        <input type="file" accept="image/*" data-file>
        <input type="hidden" data-f="${field}" value="${esc(value)}">
        <div class="current">${value ? esc(value) : (label || "No image yet")}</div>
      </div>`;
  }

  /* ---------------- Image Library ---------------- */
  async function fetchLibrary() {
    const d = await api("library");
    return d;
  }

  function libChipsHTML(counts, active) {
    const folders = ["products", "categories", "hero", "heritage", "misc", "logo"].filter((f) => (counts[f] || 0) > 0);
    const chips = ['<button class="chip ' + (active === "all" ? "active" : "") + '" data-folder="all">All <small>' + (counts.total || 0) + '</small></button>'];
    folders.forEach((f) => {
      chips.push('<button class="chip ' + (active === f ? "active" : "") + '" data-folder="' + f + '">' + esc(f) + ' <small>' + counts[f] + '</small></button>');
    });
    return chips.join("");
  }

  function libItemHTML(item, selectedPath, pickable) {
    const sizeKb = item.size > 1024 ? Math.round(item.size / 1024) + " KB" : item.size + " B";
    const dims = item.width ? item.width + "×" + item.height : "";
    return `
      <div class="lib-item ${item.path === selectedPath ? "selected" : ""}" data-path="${esc(item.path)}">
        <img src="../${esc(item.path)}" alt="${esc(item.name)}" loading="lazy">
        <div class="lib-meta">
          <span class="lib-name">${esc(item.name)}</span>
          <span class="lib-dims">${sizeKb} · ${dims} · ${esc(item.folder)}</span>
        </div>
        <div class="lib-actions">
          <button class="btn btn-ghost btn-sm" data-copy>Copy path</button>
          ${pickable ? '<button class="btn btn-primary btn-sm" data-use>Use</button>' : ""}
        </div>
      </div>`;
  }

  function copyText(text) {
    const done = () => toast("Path copied: " + text);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      done();
    } catch (e) { toast("Could not copy path", "err"); }
  }

  /* Renders the library grid into a container. When pickable + onPick are
     given, each item gets a "Use" button. */
  async function renderLibraryGrid(container, filtersEl, state, opts) {
    const pickable = opts && opts.onPick;
    try {
      const d = await fetchLibrary();
      if (filtersEl) {
        filtersEl.innerHTML = libChipsHTML(d.counts, state.folder);
        filtersEl.querySelectorAll("[data-folder]").forEach((b) =>
          b.addEventListener("click", () => {
            state.folder = b.dataset.folder;
            renderLibraryGrid(container, filtersEl, state, opts);
          })
        );
      }
      const items = state.folder === "all" ? d.items : d.items.filter((i) => i.folder === state.folder);
      if (!items.length) {
        container.innerHTML = '<div class="empty">No images in this folder yet.</div>';
        return d.counts;
      }
      container.innerHTML = '<div class="lib-grid">' + items.map((i) => libItemHTML(i, opts && opts.selectedPath, pickable)).join("") + "</div>";
      container.querySelectorAll("[data-copy]").forEach((b) =>
        b.addEventListener("click", () => copyText(b.closest(".lib-item").dataset.path))
      );
      if (pickable) {
        container.querySelectorAll("[data-use]").forEach((b) =>
          b.addEventListener("click", () => {
            const path = b.closest(".lib-item").dataset.path;
            opts.onPick(path);
          })
        );
      }
      return d.counts;
    } catch (e) {
      container.innerHTML = '<div class="empty">' + esc(e.message) + "</div>";
      return null;
    }
  }

  /* Picker overlay — used by "Library…" buttons in product/category/content
     forms. Renders into its own overlay (z-index above the form modal) so the
     underlying form is untouched; picking an image just closes the picker. */
  function openLibraryPicker(onPick, currentPath) {
    const backdrop = $("#libPickerBackdrop");
    const box = $("#libPickerBox");
    if (!backdrop || !box) return;
    box.innerHTML = `
      <div class="modal-head"><h3>Image Library — choose an image</h3><button class="modal-close" data-close>×</button></div>
      <div class="toolbar" data-filters></div>
      <div data-grid><div class="loading">Loading…</div></div>
      <div class="modal-foot"><button class="btn btn-ghost" data-close>Cancel</button></div>`;
    backdrop.hidden = false;
    const close = () => { backdrop.hidden = true; };
    $$("[data-close]", box).forEach((el) => (el.onclick = close));
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(); });
    const grid = $("[data-grid]", box);
    const filters = $("[data-filters]", box);
    const state = { folder: "all" };
    renderLibraryGrid(grid, filters, state, { onPick: (path) => { close(); onPick(path); }, selectedPath: currentPath || "" });
  }

  /* Upload modal for the Library view (admin only). */
  function openLibraryUpload(mount) {
    openModal(`
      <div class="modal-head"><h3>Upload to library</h3><button class="modal-close" data-close>×</button></div>
      <div class="modal-body">
        <label class="field"><span>Destination folder</span>
          <select data-folder>
            <option value="products">products</option>
            <option value="categories">categories</option>
            <option value="hero">hero</option>
            <option value="heritage">heritage</option>
            <option value="logo">logo</option>
            <option value="misc">misc</option>
          </select></label>
        <div class="upload-box">
          <button class="btn btn-ghost btn-sm" data-pick>Choose image…</button>
          <input type="file" accept="image/*" data-file>
          <div class="current lib-upload-hint">JPG / PNG / GIF / WebP — auto-converted to WebP</div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-upload>Upload</button>
      </div>`);
    const box = $("#modalBox");
    $$("[data-close]", box).forEach((el) => (el.onclick = closeModal));
    const fileInput = $("[data-file]", box);
    $("[data-pick]", box).onclick = () => fileInput.click();
    $("[data-upload]", box).onclick = async () => {
      const f = fileInput.files[0];
      if (!f) { toast("Choose a file first", "err"); return; }
      const btn = $("[data-upload]", box);
      btn.disabled = true; btn.textContent = "Uploading…";
      const fd = new FormData();
      fd.append("file", f);
      fd.append("folder", $("[data-folder]", box).value);
      fd.append("basename", f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "image");
      try {
        const r = await api("upload", null, { method: "POST", formData: fd });
        toast(r.message);
        closeModal();
        views.library(mount);
      } catch (e) { toast(e.message, "err"); }
      btn.disabled = false; btn.textContent = "Upload";
    };
  }

  views.library = async function (mount) {
    mount.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h3>Image Library <span class="hint" data-total></span></h3>
          ${ROLE === "admin" ? '<button class="btn btn-primary" data-upload>+ Upload image</button>' : ""}
        </div>
        <p class="hint" style="margin-bottom:12px;">All images uploaded through the CMS live here. Click an image to copy its path, or use it in a product / category / content form via the "📚 Library…" button. ${ROLE !== "admin" ? "Only admins can upload." : ""}</p>
        <div class="toolbar" data-filters></div>
        <div data-grid><div class="loading">Loading…</div></div>
      </div>`;
    if (ROLE === "admin") {
      $("[data-upload]", mount).onclick = () => openLibraryUpload(mount);
    }
    const grid = $("[data-grid]", mount);
    const filters = $("[data-filters]", mount);
    const state = { folder: "all" };
    const counts = await renderLibraryGrid(grid, filters, state, {});
    if (counts) $("[data-total]", mount).textContent = "(" + counts.total + " images)";
  };

  async function contentHero(mount) {
    const v = await contentGet("hero");
    mount.innerHTML = `
      <div class="card-head"><h3>Homepage hero banner</h3><button class="btn btn-primary" data-save>Save</button></div>
      <div class="row2">
        <label class="field"><span>Eyebrow</span><input type="text" data-f="eyebrow" value="${esc(v.eyebrow)}"></label>
        <label class="field"><span>Headline</span><input type="text" data-f="headline" value="${esc(v.headline)}"></label>
      </div>
      <label class="field"><span>Subtext</span><textarea data-f="subtext" rows="2">${esc(v.subtext)}</textarea></label>
      <div class="row2">
        <label class="field"><span>Primary button label</span><input type="text" data-f="primaryButton.label" value="${esc(v.primaryButton.label)}"></label>
        <label class="field"><span>Primary button href</span><input type="text" data-f="primaryButton.href" value="${esc(v.primaryButton.href)}"></label>
        <label class="field"><span>Secondary button label</span><input type="text" data-f="secondaryButton.label" value="${esc(v.secondaryButton.label)}"></label>
        <label class="field"><span>Secondary button href</span><input type="text" data-f="secondaryButton.href" value="${esc(v.secondaryButton.href)}"></label>
        <label class="field"><span>Hero image path</span><input type="text" data-f="image" value="${esc(v.image)}"></label>
      </div>
      <div class="field" style="margin-top:12px;">
        <span>Hero image (auto-converts to WebP)</span>
        ${uploadBoxHTML(v.image, "No hero image yet")}
      </div>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    $("[data-save]", mount).onclick = () => saveGroup("hero", collectNested(mount));
    // Homepage hero image belongs in images/hero (was "misc" — wrong folder).
    wireUploadBox(mount, "hero", "image");
  }

  async function contentTrust(mount) {
    const v = await contentGet("trustMarkers");
    const rows = (v || []).map((t, i) => `
      <div class="repeater-row">
        <input type="text" placeholder="Icon (material name, e.g. verified)" data-i="${i}" value="${esc(t.icon)}">
        <input type="text" placeholder="Title" data-t="${i}" value="${esc(t.title)}">
        <input type="text" placeholder="Text" data-x="${i}" value="${esc(t.text)}">
        ${ROLE === "admin" ? `<button class="icon-btn danger" data-del="${i}">✕</button>` : ""}
      </div>`).join("");
    mount.innerHTML = `
      <div class="card-head"><h3>Trust markers (badges under the hero)</h3><button class="btn btn-primary" data-save>Save</button></div>
      <p class="hint" style="margin-bottom:10px;">Titles are also joined into the announcement bar at the top.</p>
      <div class="repeater" data-repeater>${rows || '<div class="empty">No items.</div>'}</div>
      ${ROLE === "admin" ? '<button class="btn btn-ghost btn-sm" data-add style="margin-top:10px;">+ Add marker</button>' : ""}
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    const rep = $("[data-repeater]", mount);
    let counter = (v || []).length;
    const addBtn = $("[data-add]", mount);
    if (addBtn) addBtn.onclick = () => {
      const row = document.createElement("div");
      row.className = "repeater-row";
      row.innerHTML = `<input type="text" placeholder="Icon" data-i="${counter}"><input type="text" placeholder="Title" data-t="${counter}"><input type="text" placeholder="Text" data-x="${counter}"><button class="icon-btn danger" data-del="${counter}">✕</button>`;
      rep.appendChild(row); counter++;
      rep.querySelector(".empty")?.remove();
      bindRepeaterRemove(rep);
    };
    bindRepeaterRemove(rep);
    $("[data-save]", mount).onclick = () => {
      const out = $$(".repeater-row", rep).map((r) => ({
        icon: $("[data-i]", r).value.trim(),
        title: $("[data-t]", r).value.trim(),
        text: $("[data-x]", r).value.trim(),
      })).filter((x) => x.title || x.text);
      saveGroup("trustMarkers", out);
    };
  }

  async function contentHeritage(mount) {
    const v = await contentGet("heritage");
    const rows = (v.stats || []).map((s, i) => `
      <div class="repeater-row">
        <input type="text" placeholder="Number (e.g. 40+)" data-n="${i}" value="${esc(s.number)}">
        <input type="text" placeholder="Label (e.g. Years of Heritage)" data-l="${i}" value="${esc(s.label)}" class="wide">
        ${ROLE === "admin" ? `<button class="icon-btn danger" data-del="${i}">✕</button>` : ""}
      </div>`).join("");
    mount.innerHTML = `
      <div class="card-head"><h3>Heritage / About section</h3><button class="btn btn-primary" data-save>Save</button></div>
      <div class="row2">
        <label class="field"><span>Eyebrow</span><input type="text" data-f="eyebrow" value="${esc(v.eyebrow)}"></label>
        <label class="field"><span>Heading</span><input type="text" data-f="heading" value="${esc(v.heading)}"></label>
      </div>
      <label class="field"><span>Paragraph 1</span><textarea data-f="paragraph1" rows="3">${esc(v.paragraph1)}</textarea></label>
      <label class="field"><span>Paragraph 2</span><textarea data-f="paragraph2" rows="3">${esc(v.paragraph2)}</textarea></label>
      <label class="field"><span>Quote</span><textarea data-f="quote" rows="2">${esc(v.quote)}</textarea></label>
      <label class="field"><span>Image path</span><input type="text" data-f="image" value="${esc(v.image)}"></label>
      <div class="field" style="margin-top:12px;">
        <span>Heritage image (auto-converts to WebP)</span>
        ${uploadBoxHTML(v.image, "No heritage image yet")}
      </div>
      <h3 style="margin:18px 0 10px;">Stats</h3>
      <div class="repeater" data-repeater>${rows || '<div class="empty">No stats.</div>'}</div>
      ${ROLE === "admin" ? '<button class="btn btn-ghost btn-sm" data-add style="margin-top:10px;">+ Add stat</button>' : ""}
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    const rep = $("[data-repeater]", mount);
    let counter = (v.stats || []).length;
    const addBtn = $("[data-add]", mount);
    if (addBtn) addBtn.onclick = () => {
      const row = document.createElement("div");
      row.className = "repeater-row";
      row.innerHTML = `<input type="text" placeholder="Number" data-n="${counter}"><input type="text" placeholder="Label" data-l="${counter}" class="wide"><button class="icon-btn danger" data-del="${counter}">✕</button>`;
      rep.appendChild(row); counter++;
      rep.querySelector(".empty")?.remove();
      bindRepeaterRemove(rep);
    };
    bindRepeaterRemove(rep);
    $("[data-save]", mount).onclick = () => {
      const out = collectNested(mount);
      out.stats = $$(".repeater-row", rep).map((r) => ({
        number: $("[data-n]", r).value.trim(),
        label: $("[data-l]", r).value.trim(),
      })).filter((x) => x.number || x.label);
      saveGroup("heritage", out);
    };
    // Heritage photo belongs in images/heritage (was "misc" — wrong folder).
    wireUploadBox(mount, "heritage", "image");
  }

  async function contentCta(mount) {
    const v = await contentGet("customCta");
    mount.innerHTML = `
      <div class="card-head"><h3>Custom order CTA (above footer)</h3><button class="btn btn-primary" data-save>Save</button></div>
      <label class="field"><span>Eyebrow</span><input type="text" data-f="eyebrow" value="${esc(v.eyebrow)}"></label>
      <label class="field"><span>Heading</span><input type="text" data-f="heading" value="${esc(v.heading)}"></label>
      <label class="field"><span>Text</span><textarea data-f="text" rows="3">${esc(v.text)}</textarea></label>
      <label class="field"><span>Button label</span><input type="text" data-f="buttonLabel" value="${esc(v.buttonLabel)}"></label>
      <label class="field"><span>Button starter message</span><textarea data-f="buttonMessage" rows="2">${esc(v.buttonMessage)}</textarea></label>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    $("[data-save]", mount).onclick = () => saveGroup("customCta", collectFields(mount));
  }

  async function contentFooter(mount) {
    const v = await contentGet("footer");
    const navRows = (v.navigation || []).map((l, i) => `
      <div class="repeater-row">
        <input type="text" placeholder="Label" data-nl="${i}" value="${esc(l.label)}">
        <input type="text" placeholder="Href" data-nh="${i}" value="${esc(l.href)}" class="wide">
        <button class="icon-btn danger" data-del="${i}">✕</button>
      </div>`).join("");
    const supRows = (v.support || []).map((l, i) => `
      <div class="repeater-row">
        <input type="text" placeholder="Label" data-sl="${i}" value="${esc(l.label)}">
        <input type="text" placeholder="Href (or #)" data-sh="${i}" value="${esc(l.href)}">
        <label class="switch" title="WhatsApp link"><input type="checkbox" data-sw="${i}" ${l.isWhatsApp ? "checked" : ""}><span class="slider"></span></label>
        <button class="icon-btn danger" data-del="${i}">✕</button>
      </div>`).join("");
    mount.innerHTML = `
      <div class="card-head"><h3>Footer</h3><button class="btn btn-primary" data-save>Save</button></div>
      <label class="field"><span>About text</span><textarea data-f="about" rows="2">${esc(v.about)}</textarea></label>
      <label class="field"><span>Copyright (use {year} for the current year)</span><input type="text" data-f="copyright" value="${esc(v.copyright)}"></label>
      <h3 style="margin:18px 0 10px;">Navigation column</h3>
      <div class="repeater" data-navrep>${navRows || '<div class="empty">No links.</div>'}</div>
      <button class="btn btn-ghost btn-sm" data-addnav style="margin-top:10px;">+ Add link</button>
      <h3 style="margin:22px 0 10px;">Support column <span class="hint">(tick = opens WhatsApp)</span></h3>
      <div class="repeater" data-suprep>${supRows || '<div class="empty">No links.</div>'}</div>
      <button class="btn btn-ghost btn-sm" data-addsup style="margin-top:10px;">+ Add link</button>
      <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save</button></div>`;
    const navRep = $("[data-navrep]", mount);
    const supRep = $("[data-suprep]", mount);
    let nc = (v.navigation || []).length, sc = (v.support || []).length;
    $("[data-addnav]", mount).onclick = () => {
      const row = document.createElement("div");
      row.className = "repeater-row";
      row.innerHTML = `<input type="text" placeholder="Label" data-nl="${nc}"><input type="text" placeholder="Href" data-nh="${nc}" class="wide"><button class="icon-btn danger" data-del="${nc}">✕</button>`;
      navRep.appendChild(row); nc++; navRep.querySelector(".empty")?.remove(); bindRepeaterRemove(navRep);
    };
    $("[data-addsup]", mount).onclick = () => {
      const row = document.createElement("div");
      row.className = "repeater-row";
      row.innerHTML = `<input type="text" placeholder="Label" data-sl="${sc}"><input type="text" placeholder="Href (or #)" data-sh="${sc}"><label class="switch"><input type="checkbox" data-sw="${sc}"><span class="slider"></span></label><button class="icon-btn danger" data-del="${sc}">✕</button>`;
      supRep.appendChild(row); sc++; supRep.querySelector(".empty")?.remove(); bindRepeaterRemove(supRep);
    };
    bindRepeaterRemove(navRep);
    bindRepeaterRemove(supRep);
    $("[data-save]", mount).onclick = () => {
      const out = collectFields(mount);
      out.navigation = $$(".repeater-row", navRep).map((r) => ({
        label: $("[data-nl]", r).value.trim(),
        href: $("[data-nh]", r).value.trim(),
      })).filter((x) => x.label || x.href);
      out.support = $$(".repeater-row", supRep).map((r) => ({
        label: $("[data-sl]", r).value.trim(),
        href: $("[data-sh]", r).value.trim(),
        isWhatsApp: !!$("[data-sw]", r)?.checked,
      })).filter((x) => x.label || x.href);
      saveGroup("footer", out);
    };
  }

  async function contentPages(mount) {
    const d = await api("pages");
    mount.innerHTML = `
      <div class="card-head"><h3>Static pages (Care Guide, Shipping & Returns, Contact)</h3></div>
      <p class="hint" style="margin-bottom:14px;">Edit the HTML body of each page. Simple markup: &lt;h3&gt;, &lt;p&gt;, &lt;ul&gt;/&lt;li&gt;.</p>
      <div class="tabs" data-tabs>
        ${d.items.map((p, i) => `<button data-tab="${p.id}" class="${i === 0 ? "active" : ""}">${esc(p.title)}</button>`).join("")}
      </div>
      <div data-panel></div>`;
    const load = (id) => {
      const p = d.items.find((x) => x.id === id);
      $("[data-panel]", mount).innerHTML = `
        <div class="row2" style="margin-top:14px;">
          <label class="field"><span>Title</span><input type="text" data-f="title" value="${esc(p.title)}"></label>
          <label class="field"><span>Slug</span><input type="text" data-f="slug" value="${esc(p.slug)}"></label>
        </div>
        <label class="field"><span>Eyebrow</span><input type="text" data-f="eyebrow" value="${esc(p.eyebrow)}"></label>
        <label class="field"><span>Body (HTML)</span><textarea data-f="body" rows="12" style="font-family:ui-monospace,monospace;font-size:12.5px;">${esc(p.body)}</textarea></label>
        <div class="modal-foot" style="margin-top:16px;"><button class="btn btn-primary" data-save>Save page</button></div>`;
      $("[data-save]", $("[data-panel]", mount)).onclick = async () => {
        const box = $("[data-panel]", mount);
        const payload = {
          id: p.id,
          title: $("[data-f='title']", box).value,
          slug: $("[data-f='slug']", box).value,
          eyebrow: $("[data-f='eyebrow']", box).value,
          body: $("[data-f='body']", box).value,
        };
        const btn = $("[data-save]", box);
        btn.disabled = true;
        try { const r = await api("page_save", payload, { method: "POST" }); toast(r.message); contentPages(mount); }
        catch (e) { toast(e.message, "err"); }
        btn.disabled = false;
      };
    };
    $$("[data-tab]", mount).forEach((b) => b.addEventListener("click", () => {
      $$("[data-tab]", mount).forEach((x) => x.classList.toggle("active", x === b));
      load(Number(b.dataset.tab));
    }));
    if (d.items.length) load(d.items[0].id);
  }

  /* ---- shared form collectors ---- */
  function collectFields(root) {
    const out = {};
    $$("[data-f]", root).forEach((el) => { out[el.dataset.f] = el.value; });
    return out;
  }
  function collectNested(root) {
    const out = {};
    $$("[data-f]", root).forEach((el) => {
      const key = el.dataset.f;
      if (key.includes(".")) {
        const [a, b] = key.split(".");
        out[a] = out[a] || {};
        out[a][b] = el.value;
      } else {
        out[key] = el.value;
      }
    });
    return out;
  }
  async function saveGroup(group, value) {
    try {
      const r = await api("settings_save", { group, value }, { method: "POST" });
      toast(r.message);
    } catch (e) { toast(e.message, "err"); }
  }

  /* ================= ORDERS / ABUSE LOG (admin) ================= */
  let ordState = { page: 1 };
  views.orders = async function (mount) {
    mount.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>WhatsApp order intents</h3></div>
        <p class="hint" style="margin-bottom:14px;">Every time a visitor successfully requested a WhatsApp checkout, it is logged here.
        If pranksters spam orders, find their IP and block it (Settings → Blocked IPs) — they are then rejected site-wide.</p>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>#</th><th>Ref</th><th>Time</th><th>IP</th><th>Name</th><th>Address</th><th>Items</th><th>Total</th><th>User agent</th><th></th></tr></thead>
          <tbody data-rows><tr><td colspan="10" class="empty">Loading…</td></tr></tbody>
        </table></div>
        <div class="pagination" data-pagination></div>
      </div>`;
    loadOrders(mount);
  };

  async function loadOrders(mount) {
    try {
      const d = await api("orders", { page: ordState.page });
      const rows = $("[data-rows]", mount);
      if (!d.items.length) { rows.innerHTML = '<tr><td colspan="10" class="empty">No orders yet.</td></tr>'; }
      else {
        rows.innerHTML = d.items.map((o) => `
          <tr>
            <td class="num">${o.id}</td>
            <td class="mono">${esc(o.ref)}</td>
            <td class="num">${esc(o.created_at)}</td>
            <td class="mono">${esc(o.ip)}</td>
            <td>${esc(o.customer_name)}</td>
            <td class="hint">${esc((o.customer_address || "").slice(0, 40))}${(o.customer_address || "").length > 40 ? "…" : ""}</td>
            <td class="num">${o.item_count}</td>
            <td class="num">Rs. ${Number(o.total).toLocaleString()}</td>
            <td class="hint" title="${esc(o.user_agent)}">${esc((o.user_agent || "").slice(0, 30))}</td>
            <td><button class="icon-btn danger" data-block="${esc(o.ip)}" title="Block this IP">⊘</button></td>
          </tr>`).join("");
        $$("[data-block]", rows).forEach((b) => b.addEventListener("click", () => {
          const ip = b.dataset.block;
          confirmDialog(`Block IP ${ip}? They will be rejected from the store AND the CMS.`, async () => {
            try { const r = await api("block_ip", { ip }, { method: "POST" }); toast(r.message); }
            catch (e) { toast(e.message, "err"); }
          });
        }));
      }
      const totalPages = Math.max(1, Math.ceil(d.total / d.per));
      $("[data-pagination]", mount).innerHTML = `
        <button data-pg="${d.page - 1}" ${d.page <= 1 ? "disabled" : ""}>← Prev</button>
        <span class="page-info">${d.total} intents · page ${d.page} of ${totalPages}</span>
        <button data-pg="${d.page + 1}" ${d.page >= totalPages ? "disabled" : ""}>Next →</button>`;
      $$("[data-pg]", $("[data-pagination]", mount)).forEach((b) => b.addEventListener("click", () => {
        const p = Number(b.dataset.pg);
        if (p >= 1 && p <= totalPages) { ordState.page = p; loadOrders(mount); }
      }));
    } catch (e) {
      $("[data-rows]", mount).innerHTML = `<tr><td colspan="10" class="empty">${esc(e.message)}</td></tr>`;
    }
  }

  /* ================= USERS (admin) ================= */
  views.users = async function (mount) {
    mount.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>CMS users</h3><button class="btn btn-primary" data-add>+ Add user</button></div>
        <p class="hint" style="margin-bottom:14px;">
          <strong>admin</strong> — full authority (everything). &nbsp;
          <strong>client</strong> — can edit existing products and approved content/pages, and toggle availability; cannot manage users or system settings.
        </p>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th>Last login</th><th>Created</th><th></th></tr></thead>
          <tbody data-rows><tr><td colspan="7" class="empty">Loading…</td></tr></tbody>
        </table></div>
      </div>`;
    $("[data-add]", mount).onclick = () => userForm();
    try {
      const d = await api("users");
      const rows = $("[data-rows]", mount);
      if (!d.items.length) { rows.innerHTML = '<tr><td colspan="7" class="empty">No users.</td></tr>'; return; }
      rows.innerHTML = d.items.map((u) => `
        <tr data-id="${u.id}">
          <td><strong>${esc(u.username)}</strong></td>
          <td>${esc(u.full_name || "—")}</td>
          <td><span class="badge role-${esc(u.role)}">${esc(u.role)}</span></td>
          <td><span class="badge ${u.is_active ? "on" : "off"}">${u.is_active ? "active" : "disabled"}</span></td>
          <td class="hint">${esc(u.last_login || "never")}</td>
          <td class="hint">${esc(u.created_at)}</td>
          <td>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            ${u.id !== (window.__me || {}).id ? '<button class="icon-btn danger" data-del title="Delete">🗑</button>' : ""}
          </td>
        </tr>`).join("");
      $$("[data-edit]", rows).forEach((b) => b.addEventListener("click", () => userForm(Number(b.closest("tr").dataset.id))));
      $$("[data-del]", rows).forEach((b) => b.addEventListener("click", () => {
        const id = Number(b.closest("tr").dataset.id);
        const name = b.closest("tr").querySelector("strong").textContent;
        confirmDialog(`Delete user "${name}"?`, async () => {
          try { const r = await api("user_delete", { id }, { method: "POST" }); toast(r.message); views.users(mount); }
          catch (e) { toast(e.message, "err"); }
        });
      }));
    } catch (e) { $("[data-rows]", mount).innerHTML = `<tr><td colspan="7" class="empty">${esc(e.message)}</td></tr>`; }
  };

  async function userForm(id) {
    let u = { username: "", full_name: "", email: "", role: "client", is_active: 1 };
    if (id) {
      try { u = (await api("users")).items.find((x) => x.id === id) || u; }
      catch (e) { toast(e.message, "err"); return; }
    }
    openModal(`
      <div class="modal-head"><h3>${id ? "Edit user" : "Add user"}</h3><button class="modal-close" data-close>×</button></div>
      <div class="modal-body">
        <div class="row2">
          <label class="field"><span>Username *</span><input type="text" data-f="username" value="${esc(u.username)}"></label>
          <label class="field"><span>Full name</span><input type="text" data-f="full_name" value="${esc(u.full_name)}"></label>
        </div>
        <div class="row2">
          <label class="field"><span>Email (Gmail) — used by the allowed-accounts whitelist</span><input type="email" data-f="email" value="${esc(u.email || "")}" placeholder="user@gmail.com"></label>
          <label class="field"><span>Role</span>
            <select data-f="role"><option value="admin" ${u.role === "admin" ? "selected" : ""}>admin (full authority)</option>
            <option value="client" ${u.role === "client" ? "selected" : ""}>client (edit products &amp; content)</option></select></label>
        </div>
        <div class="row2">
          <label class="field"><span>Active</span>
            <label class="switch" style="margin-top:8px;"><input type="checkbox" data-f="is_active" ${u.is_active ? "checked" : ""}><span class="slider"></span></label></label>
          <label class="field"><span>${id ? "New password (leave blank to keep current)" : "Password *"}</span>
            <input type="password" data-f="password" autocomplete="new-password"></label>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-save>Save user</button>
      </div>`);
    const box = $("#modalBox");
    $("[data-close]", box).onclick = closeModal;
    $("[data-save]", box).onclick = async () => {
      const payload = {
        id: id || 0,
        username: $("[data-f='username']", box).value.trim(),
        full_name: $("[data-f='full_name']", box).value.trim(),
        email: $("[data-f='email']", box).value.trim(),
        role: $("[data-f='role']", box).value,
        is_active: $("[data-f='is_active']", box).checked ? 1 : 0,
        password: $("[data-f='password']", box).value,
      };
      const btn = $("[data-save]", box);
      btn.disabled = true;
      try { const r = await api("user_save", payload, { method: "POST" }); toast(r.message); closeModal(); views.users($("#view-mount")); }
      catch (e) { toast(e.message, "err"); }
      btn.disabled = false;
    };
  }

  /* ================= SETTINGS (admin) ================= */
  views.settings = async function (mount) {
    let blocked = [];
    let rate = {};
    let cache = {};
    let maint = false;
    let allowedIps = [];
    let allowedEmails = [];
    try { blocked = (await api("settings_get", { group: "blockedIps" })).value || []; } catch (e) {}
    try { rate = (await api("settings_get", { group: "rateLimit" })).value || {}; } catch (e) {}
    try { cache = (await api("settings_get", { group: "cache" })).value || {}; } catch (e) {}
    try { maint = !!((await api("settings_get", { group: "maintenance" })).value); } catch (e) {}
    try { allowedIps = (await api("settings_get", { group: "allowedCmsIps" })).value || []; } catch (e) {}
    try { allowedEmails = (await api("settings_get", { group: "allowedCmsEmails" })).value || []; } catch (e) {}

    const r = rate;
    const c = cache;

    mount.innerHTML = `
      <div class="card">
        <div class="card-head"><h3>Rate limiting (token bucket)</h3></div>
        <p class="hint" style="margin-bottom:12px;">Every request consumes one token. Buckets never reset instantly —
        they refill gradually at <strong>1 token per N seconds</strong> (default 1.67s ≈ 36 tokens/min).</p>
        <div class="row3">
          <label class="field"><span>General API — capacity</span><input type="number" min="1" data-rl="general.capacity" value="${esc(r.general?.capacity ?? 100)}"></label>
          <label class="field"><span>General API — seconds / token</span><input type="number" min="0.1" step="0.01" data-rl="general.refillSecondsPerToken" value="${esc(r.general?.refillSecondsPerToken ?? 1.67)}"></label>
          <div></div>
          <label class="field"><span>Strict (writes/checkout) — capacity</span><input type="number" min="1" data-rl="strict.capacity" value="${esc(r.strict?.capacity ?? 50)}"></label>
          <label class="field"><span>Strict — seconds / token</span><input type="number" min="0.1" step="0.01" data-rl="strict.refillSecondsPerToken" value="${esc(r.strict?.refillSecondsPerToken ?? 1.67)}"></label>
          <div></div>
          <label class="field"><span>WhatsApp order — capacity</span><input type="number" min="1" data-rl="order.capacity" value="${esc(r.order?.capacity ?? 5)}"></label>
          <label class="field"><span>Order — seconds / token</span><input type="number" min="0.1" step="0.01" data-rl="order.refillSecondsPerToken" value="${esc(r.order?.refillSecondsPerToken ?? 12)}"></label>
          <div></div>
          <label class="field"><span>Min interval between orders (s)</span><input type="number" min="1" data-rl="order.minIntervalSeconds" value="${esc(r.order?.minIntervalSeconds ?? 60)}"></label>
          <label class="field"><span>Max orders / hour / IP</span><input type="number" min="1" data-rl="order.maxPerHour" value="${esc(r.order?.maxPerHour ?? 5)}"></label>
          <div></div>
          <label class="field"><span>Login — capacity</span><input type="number" min="1" data-rl="login.capacity" value="${esc(r.login?.capacity ?? 10)}"></label>
          <label class="field"><span>Login — seconds / token</span><input type="number" min="0.1" step="0.01" data-rl="login.refillSecondsPerToken" value="${esc(r.login?.refillSecondsPerToken ?? 6)}"></label>
          <div></div>
        </div>
        <button class="btn btn-primary" data-save-rl style="margin-top:14px;">Save rate limits</button>
      </div>

      <div class="card">
        <div class="card-head"><h3>Cache</h3></div>
        <div class="row2">
          <label class="field"><span>Cache TTL (seconds)</span><input type="number" min="0" data-cache="ttl" value="${esc(c.ttl ?? 60)}"></label>
          <label class="field"><span>Enable cache</span>
            <label class="switch" style="margin-top:8px;"><input type="checkbox" data-cache="enabled" ${c.enabled === false ? "" : "checked"}><span class="slider"></span></label></label>
        </div>
        <button class="btn btn-primary" data-save-cache style="margin-top:14px;">Save cache settings</button>
      </div>

      <div class="card">
      <div class="card">
        <div class="card-head"><h3>CMS access whitelist</h3></div>
        <p class="hint" style="margin-bottom:12px;">Leave both empty to allow everyone. If set, ONLY these IPs can open the CMS, and ONLY users with one of these email addresses can log in. (Values can also come from the <code>.env</code> file.)</p>
        <p class="hint" style="color:var(--warn);margin-bottom:12px;">⚠ Be careful with the IP list — make sure <strong>your own current IP is included</strong>, or you will be locked out of the CMS.</p>
        <div class="field" style="margin-bottom:14px;">
          <span>Allowed Gmail addresses (comma-separated)</span>
          <input type="text" data-wl-emails value="${esc((allowedEmails || []).join(", "))}" placeholder="admin@gmail.com, staff@gmail.com">
        </div>
        <div class="field" style="margin-bottom:14px;">
          <span>Allowed IPs (comma-separated, e.g. 203.0.113.7, 198.51.100.9)</span>
          <input type="text" data-wl-ips value="${esc((allowedIps || []).join(", "))}" placeholder="leave empty to allow everyone">
        </div>
        <button class="btn btn-primary btn-sm" data-save-wl>Save whitelist</button>
      </div>

        <div class="card-head"><h3>Blocked IPs</h3><button class="btn btn-ghost btn-sm" data-clear-blocked>Clear all</button></div>
        <p class="hint" style="margin-bottom:12px;">Blocked visitors are rejected from both the store and the CMS with HTTP 403.</p>
        <div class="toolbar">
          <input type="text" placeholder="IP address, e.g. 203.0.113.7" data-new-ip>
          <button class="btn btn-primary btn-sm" data-add-ip>Block IP</button>
        </div>
        <div data-ip-list>${esc(blocked.join(", ")) || '<span class="hint">No blocked IPs.</span>'}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Maintenance mode</h3></div>
        <p class="hint" style="margin-bottom:10px;">When enabled, the storefront shows a "Store Under Maintenance" notice and the site API stops serving content.</p>
        <label class="switch"><input type="checkbox" data-maint ${maint ? "checked" : ""}><span class="slider"></span></label>
        <button class="btn btn-primary btn-sm" data-save-maint style="margin-left:12px;">Save</button>
      </div>`;

    $("[data-save-wl]", mount).onclick = async () => {
      const ips = ($("[data-wl-ips]", mount).value || "").split(",").map((s) => s.trim()).filter(Boolean);
      const emails = ($("[data-wl-emails]", mount).value || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      // Save emails FIRST, IPs LAST — if the IP change locks you out, the
      // email list is already saved.
      try {
        await api("settings_save", { group: "allowedCmsEmails", value: emails }, { method: "POST" });
        await api("settings_save", { group: "allowedCmsIps", value: ips }, { method: "POST" });
        toast("CMS whitelist saved.");
      } catch (e) { toast(e.message, "err"); }
    };
    $("[data-save-rl]", mount).onclick = async () => {
      const out = {};
      $$("[data-rl]", mount).forEach((el) => {
        const [a, b] = el.dataset.rl.split(".");
        out[a] = out[a] || {};
        out[a][b] = parseFloat(el.value);
      });
      try { const res = await api("settings_save", { group: "rateLimit", value: out }, { method: "POST" }); toast(res.message); }
      catch (e) { toast(e.message, "err"); }
    };
    $("[data-save-cache]", mount).onclick = async () => {
      const out = { ttl: parseInt($("[data-cache='ttl']", mount).value, 10) || 0, enabled: $("[data-cache='enabled']", mount).checked };
      try { const res = await api("settings_save", { group: "cache", value: out }, { method: "POST" }); toast(res.message); }
      catch (e) { toast(e.message, "err"); }
    };
    $("[data-add-ip]", mount).onclick = async () => {
      const ip = $("[data-new-ip]", mount).value.trim();
      if (!ip) return;
      try {
        const res = await api("block_ip", { ip }, { method: "POST" });
        toast(res.message);
        $("[data-new-ip]", mount).value = "";
        views.settings(mount);
      } catch (e) { toast(e.message, "err"); }
    };
    $("[data-clear-blocked]", mount).onclick = () => {
      confirmDialog("Unblock ALL IPs?", async () => {
        try {
          for (const ip of blocked) await api("unblock_ip", { ip }, { method: "POST" });
          toast("All IPs unblocked.");
          views.settings(mount);
        } catch (e) { toast(e.message, "err"); }
      });
    };
    $("[data-save-maint]", mount).onclick = async () => {
      const on = $("[data-maint]", mount).checked;
      try { const res = await api("settings_save", { group: "maintenance", value: on }, { method: "POST" }); toast(res.message); }
      catch (e) { toast(e.message, "err"); }
    };
  };

  /* ================= sidebar =================
     The nav is an ALWAYS-VISIBLE sticky rail: it never slides off-screen and
     never needs to be "opened". It toggles only between icon-only mode
     (.collapsed, 68px) and expanded mode (248px). Picking a section does NOT
     hide it. */
  $$("#sidebar-nav .nav-item").forEach((b) =>
    b.addEventListener("click", () => showView(b.dataset.view))
  );
  // Hamburger + ✕ (legacy controls): they now expand/collapse the rail
  // instead of hiding it. Null-safe so a missing element can't break others.
  $("#menuToggle")?.addEventListener("click", () => {
    $("#sidebar")?.classList.remove("collapsed");
    try { localStorage.setItem("db_cms_sidebar_collapsed", "0"); } catch (e) {}
    syncCollapseLabels();
  });
  $("#sidebarClose")?.addEventListener("click", () => {
    $("#sidebar")?.classList.add("collapsed");
    try { localStorage.setItem("db_cms_sidebar_collapsed", "1"); } catch (e) {}
    syncCollapseLabels();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("#sidebar")?.classList.add("collapsed"); syncCollapseLabels(); } });

  // Minimize / Expand toggle — icons-only vs full labels.
  function syncCollapseLabels() {
    const sb = $("#sidebar");
    const btn = $("#sidebarCollapse");
    if (!sb || !btn) return;
    const collapsed = sb.classList.contains("collapsed");
    const icon = btn.querySelector("[data-collapse-icon]");
    const label = btn.querySelector("[data-collapse-label]");
    if (icon) icon.textContent = collapsed ? "»" : "«";
    if (label) label.textContent = collapsed ? "Expand" : "Minimize";
  }
  (function initSidebarCollapse() {
    const sb = $("#sidebar");
    const btn = $("#sidebarCollapse");
    if (!sb || !btn) return;
    let storedCollapsed = null;
    try { storedCollapsed = localStorage.getItem("db_cms_sidebar_collapsed"); } catch (e) { /* ignore */ }
    // Default to icon-only mode so the nav stays compact on screen.
    if (storedCollapsed === null || storedCollapsed === "1") sb.classList.add("collapsed");
    syncCollapseLabels();
    btn.addEventListener("click", () => {
      sb.classList.toggle("collapsed");
      try {
        localStorage.setItem("db_cms_sidebar_collapsed", sb.classList.contains("collapsed") ? "1" : "0");
      } catch (e) { /* ignore */ }
      syncCollapseLabels();
    });
  })();

  document.addEventListener("click", (e) => {
    const act = e.target.closest("[data-action]");
    if (!act) return;
    const action = act.dataset.action;
    if (action === "logout") {
      confirmDialog("Log out of the CMS?", async () => {
        try { await api("logout", {}, { method: "POST" }); } catch (err) { /* ignore */ }
        window.location.href = "index.php";
      });
    }
    if (action === "clear-cache") {
      confirmDialog("Purge the site cache? The storefront will rebuild from the database on the next visit.", async () => {
        try { const r = await api("cache_clear", {}, { method: "POST" }); toast(r.message); }
        catch (err) { toast(err.message, "err"); }
      });
    }
  });

  /* boot */
  showView("overview");
})();

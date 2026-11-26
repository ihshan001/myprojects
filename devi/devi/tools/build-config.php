<?php
/**
 * Assembles js/config.js for a shop:
 *   1. Reads the generated fallback block (js/config.fallback.js)
 *   2. Wraps it with the loader that tries api/site.php and falls back to the
 *      hardcoded FALLBACK_CONFIG when the backend is unreachable (file://,
 *      GitHub Pages, DB down, etc.), flagging window.SITE_FALLBACK so the
 *      header can show a "demo mode" notice.
 *
 * Usage: php tools/build-config.php <shopdir>
 */
$shop = $argv[1] ?? '/home/user/devibangles';

$fallbackSrc = file_get_contents("$shop/js/config.fallback.js");
// keep just the `const FALLBACK_CONFIG = {...};` statement (drop the header)
$fallbackBlock = preg_replace('/^\/\*.*?\*\/\s*/s', '', $fallbackSrc, 1);

$loader = <<<'JS'

/* ============================================================================
   SITE CONFIG LOADER
   ----------------------------------------------------------------------------
   1. Tries the live API (api/site.php) — when PHP + MySQL are running, all
      content comes from the database (editable in the CMS).
   2. If the API is unreachable (opened from disk, static host like GitHub
      Pages, DB down, PHP missing), it FALLS BACK to the hardcoded
      FALLBACK_CONFIG above so the site always works and can be demoed.
      window.SITE_FALLBACK = true is set, and the header shows a small
      "demo mode" notice.
============================================================================ */

window.SITE_CONFIG = null;
window.SITE_FALLBACK = false;

/* onSiteReady(fn): run fn as soon as SITE_CONFIG is available.
   If it's already loaded, runs immediately. Each callback is isolated with
   try/catch so one failure can never block the rest. */
window.onSiteReady = (function () {
  let ready = false;
  const queue = [];
  window.addEventListener("site:config-ready", () => {
    ready = true;
    while (queue.length) {
      try { queue.shift()(); } catch (err) { console.error("[Site] render callback error:", err); }
    }
  });
  return function onSiteReady(fn) {
    if (ready || (window.SITE_CONFIG && window.SITE_CONFIG.products)) {
      try { fn(); } catch (err) { console.error("[Site] render callback error:", err); }
    } else {
      queue.push(fn);
    }
  };
})();

(function loadSiteConfig() {
  // Local base path (main.js declares BASE_PATH later; we must not depend on it).
  const CFG_BASE = window.BASE_PATH || "";
  const useFallback = (why) => {
    window.SITE_CONFIG = FALLBACK_CONFIG;
    window.SITE_FALLBACK = true;
    console.info("[Site] Using built-in demo data (" + why + ").");
    document.dispatchEvent(new Event("site:config-ready", { bubbles: true }));
  };

  // Hard timeout: the config promise must ALWAYS settle so the page renders.
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  fetch(CFG_BASE + "api/site.php", {
    headers: { Accept: "application/json" },
    signal: controller.signal,
  })
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      if (!data || !data.ok || !data.config) throw new Error("bad payload");
      if (data.maintenance) {
        window.SITE_CONFIG = FALLBACK_CONFIG;
        window.SITE_MAINTENANCE = true;
        document.dispatchEvent(new Event("site:config-ready", { bubbles: true }));
        return;
      }
      window.SITE_CONFIG = data.config;
      window.SITE_CONFIG.generatedAt = data.generatedAt || null;
      document.dispatchEvent(new Event("site:config-ready", { bubbles: true }));
    })
    .catch((err) => {
      const why = err && err.name === "AbortError" ? "timed out" : "no backend / " + (err && err.message);
      useFallback(why);
    })
    .finally(() => clearTimeout(timeoutId));
})();
JS;

$out = "/* ============================================================================\n"
     . "   SITE CONFIG — with hardcoded demo fallback\n"
     . "   ----------------------------------------------------------------------------\n"
     . "   Contains FALLBACK_CONFIG (generated from the seed data) + the loader below.\n"
     . "   Regenerate the fallback block with: php tools/gen-fallback.php <shop-dir>\n"
     . "   Rebuild this file with:             php tools/build-config.php <shop-dir>\n"
     . "============================================================================ */\n\n"
     . $fallbackBlock
     . "\n"
     . $loader;

file_put_contents("$shop/js/config.js", $out);
echo "wrote $shop/js/config.js (" . round(filesize("$shop/js/config.js") / 1024) . " KB)\n";

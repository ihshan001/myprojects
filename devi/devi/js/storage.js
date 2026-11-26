/* ============================================================================
   DEVI BANGLES — PERSISTENT STORAGE HELPER
   ----------------------------------------------------------------------------
   Small wrapper used to remember the cart and the customer's name/address
   between visits. It writes to BOTH localStorage and a cookie:
     - localStorage is the primary store (larger, simpler for JSON data).
     - a cookie is kept in sync as a backup, so the data survives even in
       browser setups where localStorage is cleared or disabled (some
       private-browsing modes, some in-app browsers), as long as cookies
       are allowed.
   Reading prefers localStorage and falls back to the cookie automatically.
   Nothing here is ever sent to a server — it all stays on the customer's
   own device, exactly like before.
============================================================================ */

const Persist = (() => {
  const COOKIE_DAYS = 180;

  function setCookie(name, value, days) {
    try {
      const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
      document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
    } catch (e) {
      /* cookies disabled — silently ignore, localStorage still works */
    }
  }

  function getCookie(name) {
    try {
      const match = document.cookie.match(new RegExp("(^|; )" + name + "=([^;]*)"));
      return match ? decodeURIComponent(match[2]) : null;
    } catch (e) {
      return null;
    }
  }

  function set(key, value) {
    const raw = JSON.stringify(value);
    try {
      localStorage.setItem(key, raw);
    } catch (e) {
      /* localStorage unavailable — cookie below still keeps it working */
    }
    setCookie(key, raw, COOKIE_DAYS);
  }

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch (e) {
      /* fall through to cookie */
    }
    const cookieRaw = getCookie(key);
    if (cookieRaw !== null) {
      try {
        return JSON.parse(cookieRaw);
      } catch (e) {
        return fallback;
      }
    }
    return fallback;
  }

  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
    setCookie(key, "", -1);
  }

  return { set, get, remove };
})();

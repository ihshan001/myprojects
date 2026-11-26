/* ============================================================================
   SITE CONFIG — with hardcoded demo fallback
   ----------------------------------------------------------------------------
   Contains FALLBACK_CONFIG (generated from the seed data) + the loader below.
   Regenerate the fallback block with: php tools/gen-fallback.php <shop-dir>
   Rebuild this file with:             php tools/build-config.php <shop-dir>
============================================================================ */

const FALLBACK_CONFIG = {
    "shop": {
        "name": "Devi Bangles",
        "tagline": "Crafted for Eternity",
        "logoText": "DEVI BANGLES",
        "logoImage": "",
        "monogram": "DB",
        "established": "1984",
        "establishedLocation": "Colombo",
        "regionTag": "Sri Lanka",
        "searchPlaceholder": "Search for bangles, necklaces, earringsâ€¦",
        "favicon": "images/logo/favicon.svg",
        "metaDescription": "Curated 22kt gold plated South Indian jewellery, handcrafted for the modern woman who honours her heritage."
    },
    "contact": {
        "whatsappNumber": "94770000000",
        "phoneDisplay": "+94 77 000 0000",
        "email": "concierge@devibangles.lk",
        "address": "123 Heritage Lane, Colombo 03, Sri Lanka",
        "social": {
            "facebook": "https://facebook.com/devibangles",
            "instagram": "https://instagram.com/devibangles",
            "tiktok": "https://tiktok.com/@devibangles"
        }
    },
    "navLinksRight": [
        {
            "label": "Story",
            "href": "index.html#heritage"
        }
    ],
    "hero": {
        "eyebrow": "Legacy of Craft",
        "headline": "Timeless South Indian Craftsmanship",
        "subtext": "Curated 22kt gold plated masterpieces, handcrafted for the modern woman who honors her heritage with grace and status.",
        "image": "images/hero/hero-main.webp",
        "primaryButton": {
            "label": "Shop Collections",
            "href": "pages/catalog.html"
        },
        "secondaryButton": {
            "label": "Our Story",
            "href": "index.html#heritage"
        }
    },
    "trustMarkers": [
        {
            "icon": "verified",
            "title": "22kt Gold Plated",
            "text": "Premium finish & lasting shine"
        },
        {
            "icon": "workspace_premium",
            "title": "1 Year Guarantee",
            "text": "Manufacturer assured quality"
        },
        {
            "icon": "local_shipping",
            "title": "Island-wide Delivery",
            "text": "Free shipping above Rs. 6,000"
        },
        {
            "icon": "payments",
            "title": "Cash on Delivery",
            "text": "Pay only when you receive"
        }
    ],
    "categories": [
        {
            "id": "bangles",
            "name": "Bangles",
            "description": "Traditional Kada to delicate daily-wear wrist adornments.",
            "image": "images/categories/bangles.webp",
            "featured": true,
            "wide": false,
            "showOnHomepage": true
        },
        {
            "id": "necklaces",
            "name": "Necklaces",
            "description": "Statement pieces for bridal and festive wear.",
            "image": "images/categories/necklaces.webp",
            "featured": false,
            "wide": true,
            "showOnHomepage": true
        },
        {
            "id": "earrings",
            "name": "Earrings",
            "description": "Jhumkas, studs and drops in classic gold.",
            "image": "images/categories/earrings.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": true
        },
        {
            "id": "accessories",
            "name": "Accessories",
            "description": "Hair jewellery, belts and finishing touches.",
            "image": "images/categories/accessories.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": true
        },
        {
            "id": "harams",
            "name": "Harams",
            "description": "Long layered bridal necklaces worn as statement pieces.",
            "image": "images/categories/harams.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        },
        {
            "id": "chains",
            "name": "Chains",
            "description": "Everyday and temple-style gold plated chains.",
            "image": "images/categories/chains.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        },
        {
            "id": "anklets",
            "name": "Anklets",
            "description": "Delicate payal and anklet designs.",
            "image": "images/categories/anklets.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        },
        {
            "id": "bracelets",
            "name": "Bracelets",
            "description": "Slim bracelets and cuffs for everyday wear.",
            "image": "images/categories/bracelets.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        },
        {
            "id": "rings",
            "name": "Rings",
            "description": "Statement and everyday rings in antique gold finishes.",
            "image": "images/categories/rings.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        },
        {
            "id": "combo-sets",
            "name": "Combo Sets",
            "description": "Matching necklace, earring and bangle sets.",
            "image": "images/categories/combo-sets.webp",
            "featured": false,
            "wide": false,
            "showOnHomepage": false
        }
    ],
    "products": [
        {
            "id": "bangle-001",
            "name": "Antique Ruby Stone Bangle",
            "category": "bangles",
            "price": 4850,
            "image": "images/products/bangle-001.webp",
            "badge": "New",
            "description": "A pair of antique-finish 22kt gold plated bangles encrusted with hand-set synthetic ruby stones. Finished with traditional South Indian filigree detailing, these bangles are equally suited to daily wear and festive occasions.",
            "featured": true
        },
        {
            "id": "bangle-002",
            "name": "Classic Screw Kada",
            "category": "bangles",
            "price": 3950,
            "image": "images/products/bangle-002.webp",
            "badge": "",
            "description": "A classic screw-open Kada in polished 22kt gold plating, designed for everyday elegance with a secure, adjustable fit.",
            "featured": false
        },
        {
            "id": "pendant-001",
            "name": "Lakshmi Temple Chain",
            "category": "necklaces",
            "price": 3200,
            "image": "images/products/pendant-001.webp",
            "badge": "Bestseller",
            "description": "A delicate temple-style pendant featuring the goddess Lakshmi in fine relief, suspended on a lightweight gold plated chain. A timeless piece rooted in South Indian devotional jewellery traditions.",
            "featured": true
        },
        {
            "id": "necklace-002",
            "name": "Kemp Peacock Choker",
            "category": "necklaces",
            "price": 6800,
            "image": "images/products/necklace-002.webp",
            "badge": "",
            "description": "A short choker-length necklace featuring peacock motifs picked out in kemp stones, ideal for pairing with sarees and festive wear.",
            "featured": false
        },
        {
            "id": "necklace-003",
            "name": "Lakshmi Kasu Mala",
            "category": "necklaces",
            "price": 5400,
            "image": "images/products/necklace-003.webp",
            "badge": "New",
            "description": "A traditional kasu mala with antique gold coin charms and a Lakshmi centrepiece â€” a graceful everyday devotional necklace.",
            "featured": false
        },
        {
            "id": "earring-001",
            "name": "Kemp Stone Jhumkas",
            "category": "earrings",
            "price": 2650,
            "image": "images/products/earring-001.webp",
            "badge": "",
            "description": "Traditional bell-shaped Jhumka earrings set with kemp stones in red and green, finished with a subtle gold antique wash. Lightweight enough for all-day wear, statement enough for celebration.",
            "featured": true
        },
        {
            "id": "earring-002",
            "name": "Pearl Drop Studs",
            "category": "earrings",
            "price": 1850,
            "image": "images/products/earring-002.webp",
            "badge": "New",
            "description": "Understated gold plated studs finished with a single hanging pearl drop â€” a versatile everyday piece.",
            "featured": false
        },
        {
            "id": "accessory-001",
            "name": "Temple Hair Vanki",
            "category": "accessories",
            "price": 4200,
            "image": "images/products/accessory-001.webp",
            "badge": "",
            "description": "A traditional hair accessory in temple-style gold work, designed to sit elegantly along a plaited braid for bridal and festive occasions.",
            "featured": false
        },
        {
            "id": "accessory-002",
            "name": "Antique Hair Pin Set",
            "category": "accessories",
            "price": 1650,
            "image": "images/products/accessory-002.webp",
            "badge": "",
            "description": "A set of three antique gold plated hair pins with tiny temple bells â€” a finishing touch for braids and updos.",
            "featured": false
        },
        {
            "id": "haram-001",
            "name": "Bridal Antique Haram Set",
            "category": "harams",
            "price": 12500,
            "image": "images/products/haram-001.webp",
            "badge": "Bridal",
            "description": "An elaborate bridal Haram with layered strands, temple motifs and pearl accents, designed to be the centrepiece of a bridal ensemble. Comes complete with matching earrings.",
            "featured": true
        },
        {
            "id": "haram-002",
            "name": "Pearl Layered Haram",
            "category": "harams",
            "price": 9800,
            "image": "images/products/haram-002.webp",
            "badge": "New",
            "description": "A long layered haram strung with gold plated beads and freshwater pearls, finishing in a carved Lakshmi pendant.",
            "featured": false
        },
        {
            "id": "chain-001",
            "name": "Antique Gold Rope Chain",
            "category": "chains",
            "price": 2750,
            "image": "images/products/chain-001.webp",
            "badge": "",
            "description": "A finely woven 22kt gold plated rope chain with a secure box clasp â€” perfect alone or with a pendant.",
            "featured": false
        },
        {
            "id": "anklet-001",
            "name": "Temple Payal Anklet",
            "category": "anklets",
            "price": 2150,
            "image": "images/products/anklet-001.webp",
            "badge": "",
            "description": "A delicate gold plated payal with tiny temple bells and a secure hook clasp, made for daily wear.",
            "featured": false
        },
        {
            "id": "bracelet-001",
            "name": "Slim Gold Cuff Bracelet",
            "category": "bracelets",
            "price": 3450,
            "image": "images/products/bracelet-001.webp",
            "badge": "",
            "description": "A slim polished cuff with subtle etched filigree â€” an understated everyday accent.",
            "featured": false
        },
        {
            "id": "ring-001",
            "name": "Antique Floral Ring",
            "category": "rings",
            "price": 1250,
            "image": "images/products/ring-001.webp",
            "badge": "",
            "description": "An antique gold plated ring with a hand-set synthetic ruby at the centre of a floral motif.",
            "featured": false
        },
        {
            "id": "combo-001",
            "name": "Bridal Combo Set â€” Haram, Jhumka & Bangle",
            "category": "combo-sets",
            "price": 18900,
            "image": "images/products/combo-001.webp",
            "badge": "Bridal",
            "description": "A complete bridal ensemble: antique haram, matching kemp jhumkas and a ruby bangle â€” everything needed for the wedding day, in one set.",
            "featured": true
        }
    ],
    "heritage": {
        "eyebrow": "Our Heritage",
        "heading": "Devi Bangles: A Legacy of Perfection",
        "paragraph1": "For over four decades, Devi Bangles has been the custodian of South Indian jewelry traditions in Sri Lanka. We specialize in 22kt gold-plated imitation jewelry that is indistinguishable from solid gold, ensuring every woman can radiate grace and status.",
        "paragraph2": "Each piece is meticulously crafted using ancient techniquesâ€”from intricate hand-carving to the careful setting of stonesâ€”balancing historical grandeur with contemporary wearability.",
        "quote": "Craftsmanship is the heartbeat of our heritage, passed down through generations of master jewelers.",
        "image": "images/heritage/artisan.webp",
        "stats": [
            {
                "number": "40+",
                "label": "Years of Heritage"
            },
            {
                "number": "10k+",
                "label": "Happy Clients"
            }
        ]
    },
    "customCta": {
        "eyebrow": "Don't See What You're Looking For?",
        "heading": "Let's Build Something Custom",
        "text": "Have a design in mind, need help matching a piece for an occasion, or want a custom bridal set? Message us on WhatsApp and tell us what you're picturing â€” we're happy to help source or custom-make it.",
        "buttonLabel": "Chat With Us on WhatsApp",
        "buttonMessage": "Hi Devi Bangles! I'm looking for something specific and couldn't find it in your catalog. Here's what I have in mind: "
    },
    "footer": {
        "about": "Crafting eternity through the lens of South Indian tradition. Premium 22kt gold plated jewelry for the discerning collector.",
        "navigation": [
            {
                "label": "Bangles",
                "href": "pages/catalog.html?category=bangles"
            },
            {
                "label": "Necklaces",
                "href": "pages/catalog.html?category=necklaces"
            },
            {
                "label": "Our Heritage",
                "href": "index.html#heritage"
            },
            {
                "label": "Care Guide",
                "href": "pages/care-guide.html"
            }
        ],
        "support": [
            {
                "label": "Shipping & Returns",
                "href": "pages/shipping-returns.html"
            },
            {
                "label": "Contact Us",
                "href": "pages/contact.html"
            },
            {
                "label": "WhatsApp Support",
                "href": "#",
                "isWhatsApp": true
            },
            {
                "label": "Track Order",
                "href": "#",
                "isWhatsApp": true
            }
        ],
        "copyright": "Â© {year} DEVI BANGLES. CRAFTED FOR ETERNITY. ALL RIGHTS RESERVED."
    },
    "pages": {
        "care-guide": {
            "title": "Jewellery Care Guide",
            "eyebrow": "Keep It Radiant",
            "body": "<p class=\"t-body-lg\">Our 22kt gold plated pieces are made to last with the right care. A few simple habits keep the finish looking new for years.<\/p>\n\n<h3>Everyday Wear<\/h3>\n<ul>\n  <li>Put jewellery on last, after perfume, lotion and hairspray have dried.<\/li>\n  <li>Remove pieces before swimming, bathing or exercising.<\/li>\n  <li>Avoid direct contact with sweat for long periods.<\/li>\n<\/ul>\n\n<h3>Storage<\/h3>\n<ul>\n  <li>Store each piece separately in a soft pouch or lined box to prevent scratching.<\/li>\n  <li>Keep away from direct sunlight and humidity.<\/li>\n<\/ul>\n\n<h3>Cleaning<\/h3>\n<ul>\n  <li>Wipe gently with a soft, dry cloth after each wear.<\/li>\n  <li>Avoid harsh chemicals, chlorine and ultrasonic cleaners.<\/li>\n<\/ul>"
        },
        "shipping-returns": {
            "title": "Shipping & Returns",
            "eyebrow": "Good to Know",
            "body": "<h3>Delivery<\/h3>\n<p>We deliver island-wide across Sri Lanka. Delivery is free on orders above Rs. 6,000; a flat courier fee applies below that, confirmed with you on WhatsApp before dispatch.<\/p>\n<ul>\n  <li>Colombo &amp; suburbs: 1â€“2 working days<\/li>\n  <li>Rest of the island: 2â€“4 working days<\/li>\n<\/ul>\n\n<h3>Cash on Delivery<\/h3>\n<p>Pay in cash when your order arrives â€” no advance payment needed for most orders. For bridal or high-value orders, a partial advance may be requested and will always be confirmed with you directly on WhatsApp first.<\/p>\n\n<h3>Returns &amp; Exchanges<\/h3>\n<p>If a piece arrives damaged or isn't as described, message us on WhatsApp within 3 days of delivery with a photo, and we'll arrange a replacement or refund. Due to hygiene reasons, earrings cannot be returned unless faulty.<\/p>"
        },
        "contact": {
            "title": "Contact Us",
            "eyebrow": "Get in Touch",
            "body": "<p class=\"t-body-lg\">Have a question about a piece, an existing order, or a custom request? Reach us any of the ways below â€” WhatsApp is usually fastest.<\/p>\n\n<h3>WhatsApp<\/h3>\n<p><a href=\"https://wa.me/94770000000\" target=\"_blank\" rel=\"noopener\" style=\"color:var(--primary); font-weight:600;\">Chat with us on WhatsApp<\/a><\/p>\n\n<h3>Phone<\/h3>\n<p data-contact-phone>+94 77 000 0000<\/p>\n\n<h3>Email<\/h3>\n<p data-contact-email>concierge@devibangles.lk<\/p>\n\n<h3>Visit Us<\/h3>\n<p data-contact-address>123 Heritage Lane, Colombo 03, Sri Lanka<\/p>"
        }
    }
};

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
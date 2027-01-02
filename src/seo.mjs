import { localeRecord, translate } from "../public/language.js";

const origin = "https://printxpackaging.com";
const descriptions = {
  "/": "Custom shopping bags, boxes and printed packaging in Bangladesh. Choose your size, material and finish, and get an estimate.",
  "/shop": "Browse custom packaging and ready-to-order boxes from Print X Packaging.",
  "/catalog": "Explore custom shopping bags, mailers, apparel boxes and gift packaging. Choose your options in the Design Studio.",
  "/ready-to-order": "Shop ready-to-order packaging with clear per-piece prices and optional finishes.",
  "/studio": "Design your packaging, preview it in 3D and check your estimate.",
  "/about": "Meet Print X Packaging, a maker of custom shopping bags and printed boxes in Dhaka.",
  "/contact": "Contact Print X Packaging in Dhaka for help with materials, sizes, finishes and orders.",
  "/faq": "Find answers about ordering, pricing and previewing your custom packaging.",
  "/portfolio": "See shopping bags, cartons and presentation boxes made by Print X Packaging.",
  "/blog": "Read practical packaging guides from Print X Packaging."
};

export function seoHead({path, language, title, product, article, image, indexable, escape}) {
  const t = value => translate(value, language);
  const productCopy = product && localeRecord(product, language, ["name", "description"]);
  const heading = productCopy?.name || title;
  const pageTitle = heading ? `${heading} | Print X Packaging` : "Print X Packaging";
  const description = productCopy?.description || article?.description || t(descriptions[path] || "");
  const pageUrl = origin + path;
  const bilingual = !article?.englishOnly;
  const canonical = pageUrl + (bilingual && language === "bn" ? "?lang=bn" : "");
  const meta = (attribute, key, value) => value
    ? `<meta ${attribute}="${key}" content="${escape(value)}">`
    : "";
  const alternate = (lang, href) => `<link rel="alternate" hreflang="${lang}" href="${escape(href)}">`;
  const socialImage = image?.startsWith("/") && !image.startsWith("//") ? origin + image : "";
  const productData = productCopy && indexable ? {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productCopy.name,
    description: productCopy.description,
    url: canonical,
    ...(socialImage ? { image: socialImage } : {})
  } : null;
  return [
    `<title>${escape(pageTitle)}</title>`,
    meta("name", "description", description),
    ...(indexable ? [
      `<link rel="canonical" href="${escape(canonical)}">`,
      ...(bilingual ? [alternate("en", pageUrl), alternate("bn", pageUrl + "?lang=bn"),
        alternate("x-default", pageUrl)] : [])
    ] : [meta("name", "robots", "noindex, follow")]),
    meta("property", "og:type", "website"),
    meta("property", "og:site_name", "Print X Packaging"),
    meta("property", "og:title", pageTitle),
    meta("property", "og:description", description),
    meta("property", "og:url", indexable ? canonical : ""),
    meta("property", "og:image", socialImage),
    meta("property", "og:locale", language === "bn" ? "bn_BD" : "en_BD"),
    meta("name", "twitter:card", socialImage ? "summary_large_image" : "summary"),
    productData ? `<script type="application/ld+json">${JSON.stringify(productData).replaceAll("<","\\u003c")}</script>` : ""
  ].join("\n");
}

export const robots = `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`;

export function sitemap(products, articles, policies, escape) {
  const policySlugs = new Set(policies.map(item => item.href.slice(1)));
  const paths = [
    ...Object.keys(descriptions),
    ...products.filter(item=>!item.catalogHidden).map(item => "/products/" + encodeURIComponent(item.id))
  ];
  const urls = [
    ...paths.flatMap(path => [path, path + "?lang=bn"]),
    ...articles.filter(item => item.published).map(item =>
      (policySlugs.has(item.slug) ? "/" : "/blog/") + encodeURIComponent(item.slug))
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...new Set(urls)].map(path => `<url><loc>${escape(origin + path)}</loc></url>`).join("\n") +
    "</urlset>";
}

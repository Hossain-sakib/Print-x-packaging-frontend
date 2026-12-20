import { translate } from "./language.js?v=4";

export function footerMarkup(contact, language, logo){
  const escape=value=>String(value).replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
  const text=label=>escape(translate(label,language));
  const email=typeof contact?.email==="string" && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contact.email)?contact.email:"";
  const emailLink=email?`<a class="footer-email" href="mailto:${encodeURIComponent(email).replace("%40","@")}">${escape(email)}</a>`:"";
  const facebook=typeof contact?.facebook==="string"&&/^https:\/\/(www\.)?facebook\.com\//i.test(contact.facebook)?contact.facebook:"";
  const facebookLink=facebook?`<a class="footer-social" href="${escape(facebook)}" target="_blank" rel="noopener noreferrer">Facebook <span aria-hidden="true">↗</span></a>`:"";
  return `<footer class="catalog-footer site-footer"><div class="footer-grid">
    <div class="footer-brand"><a href="/"><img width="128" height="58" loading="lazy" src="${escape(logo||"/brand-logo-128.webp")}" alt="Print X Packaging"></a><p>${text("Custom bags, boxes, and printed packaging.")}</p></div>
    <nav aria-label="${text("Explore")}"><h2>${text("Explore")}</h2><a href="/shop">${text("Products")}</a><a href="/studio">${text("Design Studio")}</a></nav>
    <nav aria-label="${text("Ordering help")}"><h2>${text("Ordering help")}</h2><a href="/#how-to-order">${text("How to order")}</a><a href="/#before-you-order">${text("Before you order")}</a></nav>
    <address><h2>${text("Contact")}</h2>${emailLink}${facebookLink}<p>${text("For quotes and order enquiries.")}</p></address>
  </div><div class="footer-bottom"><small>© ${new Date().getFullYear()} Print X Packaging</small><button type="button" data-cookie-preferences>${text("Cookie preferences")}</button></div></footer>`;
}

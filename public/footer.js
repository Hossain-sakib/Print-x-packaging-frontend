import { icon } from "./icons.js?v=25";
import { translate } from "./language.js?v=25";

export function footerMarkup(contact, language, logo, policies=[]){
  const escape=value=>String(value).replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
  const text=label=>escape(translate(label,language));
  const email=typeof contact?.email==="string" && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contact.email)?contact.email:"";
  const emailLink=email?`<a class="footer-email" href="mailto:${encodeURIComponent(email).replace("%40","@")}">${icon("mail")}<span>${escape(email)}</span></a>`:"";
  const phone=/^\+[1-9]\d{6,14}$/.test(contact?.phone)?contact.phone:"";
  const whatsapp=/^\+[1-9]\d{6,14}$/.test(contact?.whatsapp)?contact.whatsapp:"";
  const phoneLink=phone?`<a class="footer-phone" href="tel:${phone}">${icon("phone")}${escape(phone.replace(/^(\+880)(\d{4})(\d{6})$/,"$1 $2-$3"))}</a>`:"";
  const social=[
    ["WhatsApp","message",whatsapp?`https://wa.me/${whatsapp.slice(1)}`:""],
    ["Facebook","facebook",/^https:\/\/(www\.)?facebook\.com\//i.test(contact?.facebook)?contact.facebook:""],
    ["Instagram","instagram",/^https:\/\/(www\.)?instagram\.com\//i.test(contact?.instagram)?contact.instagram:""]
  ].filter(([,,url])=>url);
  const socialLinks=social.map(([label,symbol,url])=>`<a class="footer-social" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${icon(symbol)}${text(label)}</a>`).join("");
  return `<footer class="catalog-footer site-footer footer-compact"><div class="footer-shell">
    <div class="footer-grid">
      <div class="footer-brand">
        <a href="/"><img width="128" height="58" loading="lazy" src="${escape(logo||"/brand-logo-128.webp")}" alt="Print X Packaging"></a>
        <p>${text("Custom bags, boxes, and printed packaging.")}</p>
        <nav aria-label="${text("Explore")}">
          <a href="/shop">${icon("box")}${text("Products")}</a>
          <a href="/cart" aria-label="${text("Cart")}" title="${text("Cart")}">${icon("cart")}</a>
          <a href="/order-tracking">${text("Track order")}</a>
          <a href="/categories">${text("Categories")}</a>
          <a href="/studio">${icon("sliders")}${text("Design Studio")}</a>
          <a href="/blog">${text("Blog")}</a>
          <a href="/portfolio">${text("Portfolio")}</a>
          <a href="/about">${text("About us")}</a>
          <a href="/contact">${text("Contact us")}</a>
          <a href="/faq">${text("FAQ")}</a>
        </nav>
      </div>
      <address class="footer-contact-card">
        <h2>${text("Contact")}</h2>
        <div class="footer-direct">${phoneLink}${emailLink}</div>
        ${contact?.address?`<p class="footer-location">${icon("pin")}<span>${escape(contact.address)}</span></p>`:""}
        ${socialLinks?`<div class="footer-socials">${socialLinks}</div>`:""}
      </address>
    </div>
    <div class="footer-bottom"><small>© ${new Date().getFullYear()} Print X Packaging</small>${policies.length?`<nav aria-label="Policies">${policies.map(({href,title})=>`<a href="${escape(href)}">${escape(title)}</a>`).join(" ")}</nav>`:""}<button type="button" data-cookie-preferences>${icon("sliders")}${text("Cookie preferences")}</button></div>
  </div></footer>`;
}

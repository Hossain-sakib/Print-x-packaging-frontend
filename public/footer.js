import { icon } from "./icons.js?v=1";
import { translate } from "./language.js?v=6";

export function footerMarkup(contact, language, logo){
  const escape=value=>String(value).replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
  const text=label=>escape(translate(label,language));
  const email=typeof contact?.email==="string" && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contact.email)?contact.email:"";
  const emailLink=email?`<a class="footer-email" href="mailto:${encodeURIComponent(email).replace("%40","@")}">${icon("mail")}<span>${escape(email)}</span></a>`:"";
  const phone=/^\+[1-9]\d{6,14}$/.test(contact?.phone)?contact.phone:"";
  const whatsapp=/^\+[1-9]\d{6,14}$/.test(contact?.whatsapp)?contact.whatsapp:"";
  const phoneLink=phone?`<a class="footer-social" href="tel:${phone}">${icon("phone")}${escape(phone.replace(/^(\+880)(\d{4})(\d{6})$/,"$1 $2-$3"))}</a>`:"";
  const social=[
    ["WhatsApp","message",whatsapp?`https://wa.me/${whatsapp.slice(1)}`:""],
    ["Facebook","facebook",/^https:\/\/(www\.)?facebook\.com\//i.test(contact?.facebook)?contact.facebook:""],
    ["Instagram","instagram",/^https:\/\/(www\.)?instagram\.com\//i.test(contact?.instagram)?contact.instagram:""]
  ].filter(([,,url])=>url);
  const socialLinks=social.map(([label,symbol,url])=>`<a class="footer-social" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${icon(symbol)}${text(label)}</a>`).join("");
  return `<footer class="catalog-footer site-footer"><div class="footer-grid">
    <div class="footer-brand"><a href="/"><img width="128" height="58" loading="lazy" src="${escape(logo||"/brand-logo-128.webp")}" alt="Print X Packaging"></a><p>${text("Custom bags, boxes, and printed packaging.")}</p></div>
    <nav aria-label="${text("Explore")}"><h2>${text("Explore")}</h2><a href="/shop">${text("Products")}</a><a href="/studio">${text("Design Studio")}</a></nav>
    <nav aria-label="${text("Ordering help")}"><h2>${text("Ordering help")}</h2><a href="/#how-to-order">${text("How to order")}</a><a href="/#before-you-order">${text("Before you order")}</a></nav>
    <address><h2>${text("Contact")}</h2>${contact?.address?`<p class="footer-location">${icon("pin")}<span>${escape(contact.address)}</span></p>`:""}${emailLink}${phoneLink}${socialLinks}<p>${text("For quotes and order enquiries.")}</p></address>
  </div><div class="footer-bottom"><small>© ${new Date().getFullYear()} Print X Packaging</small><button type="button" data-cookie-preferences>${icon("sliders")}${text("Cookie preferences")}</button></div></footer>`;
}

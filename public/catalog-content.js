import { icon } from "./icons.js?v=38";
import { localeRecord, translate } from "./language.js?v=29";

export const escapeMarkup=value=>String(value??"").replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
export const productFields=["name","description","details","material","dimensions","finishes","handles","artwork","useCases","leadTime"];

const categories={
  "Shopping Bags":"bags","Poly Packaging":"bags","Apparel Packaging":"hanger","Corrugated Packaging":"layers",
  "Food Packaging":"food","Perfume Packaging":"perfume","Magnetic Packaging":"magnet","Drawer Packaging":"drawer"
};
export const categoryIcon=category=>Object.hasOwn(categories,category)?categories[category]:"box";

export function catalogVisual(photo,name,classes="",attributes="",placeholder="box"){
  if(photo)return `<img class="${classes}" src="${escapeMarkup(photo)}" alt="${escapeMarkup(name)}" ${attributes}>`;
  return `<div class="catalog-image-placeholder ${classes}" aria-hidden="true">${icon(placeholder)}</div>`;
}

export function bannerVisual(photo){
  return photo?`<figure class="banner-media"><img class="banner-image-fill" src="${escapeMarkup(photo)}" alt="" aria-hidden="true" decoding="async"><img class="banner-image-main" src="${escapeMarkup(photo)}" alt="" fetchpriority="high"></figure>`:"";
}

export function productInformation(product,language){
  const local=localeRecord(product,language,productFields);
  const facts=[["Material",local.material],["Size options",local.dimensions],["Print and finishes",local.finishes],["Handles and closure",local.handles],["Artwork and preview",local.artwork],["Suggested uses",local.useCases],["Lead time",local.leadTime]].filter(([,value])=>value);
  const text=label=>escapeMarkup(translate(label,language));
  if(!local.details&&!facts.length)return "";
  return `<section class="product-information"><h2>${text("Product details")}</h2>
    ${local.details?`<p class="product-long-description">${escapeMarkup(local.details)}</p>`:""}
    ${facts.length?`<dl>${facts.map(([label,value])=>`<div><dt>${text(label)}</dt><dd>${escapeMarkup(value)}</dd></div>`).join("")}</dl>`:""}
  </section>`;
}


export function mobileNavigation(language){
  const label=key=>escapeMarkup(translate(key,language));
  return `<details class="mobile-header-menu">
    <summary>${icon("menu")}${icon("close")}<span>${label("Menu")}</span></summary>
    <nav aria-label="${label("Menu")}">
      <a href="/shop">${icon("box")}${label("Products")}</a>
      <a href="/studio">${icon("sliders")}${label("Design Studio")}</a>
      <div class="mobile-menu-tools">
        <form action="/search" method="get" role="search">
          <label>${label("Search packaging")}<input type="search" name="q" required></label>
          ${language==="bn"?'<input type="hidden" name="lang" value="bn">':""}
          <button type="submit" aria-label="${label("Search packaging")}">${icon("search")}</button>
        </form>
        <a href="/account">${icon("person")}${label("My Account")}</a>
        <a href="/cart">${icon("cart")}${label("Cart")}</a>
        <a href="/account/wishlist">${icon("heart")}${label("Wishlist")}</a>
      </div>
    </nav>
  </details>`;
}


export function headerTools(language){
  const label=key=>escapeMarkup(translate(key,language));
  return `<div class="header-tools">
    <form class="header-search" id="header-search" action="/search" method="get" role="search">
      <input type="search" name="q" aria-label="${label("Search packaging")}" placeholder="${label("Search packaging")}" required>
      ${language==="bn"?'<input type="hidden" name="lang" value="bn">':""}
      <button type="submit" aria-label="${label("Search packaging")}">${icon("search")}</button>
    </form>
    <a class="header-tool" href="/account" aria-label="${label("My Account")}" title="${label("My Account")}">${icon("person")}</a>
    <a class="header-tool" href="/cart" aria-label="${label("Cart")}" title="${label("Cart")}">${icon("cart")}</a>
    <a class="header-tool" href="/account/wishlist" aria-label="${label("Wishlist")}" title="${label("Wishlist")}">${icon("heart")}</a>
  </div>`;
}

import { icon } from "./icons.js?v=29";
import { localeRecord, translate } from "./language.js?v=29";

export const escapeMarkup=value=>String(value??"").replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
export const productFields=["name","description","details","material","dimensions","finishes","handles","artwork","useCases","leadTime"];

export function catalogVisual(photo,name,classes="",attributes=""){
  if(photo)return `<img class="${classes}" src="${escapeMarkup(photo)}" alt="${escapeMarkup(name)}" ${attributes}>`;
  return `<div class="catalog-image-placeholder ${classes}" aria-hidden="true">${icon("box")}</div>`;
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
    <summary>${icon("menu")} ${label("Menu")}</summary>
    <nav aria-label="${label("Menu")}">
      <a href="/shop">${icon("box")}${label("Products")}</a>
      <a href="/categories">${icon("box")}${label("Categories")}</a>
      <a href="/studio">${icon("sliders")}${label("Design Studio")}</a>
    </nav>
  </details>`;
}

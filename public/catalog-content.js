import { icon } from "./icons.js?v=1";
import { localeRecord, translate } from "./language.js?v=8";

export const escapeMarkup=value=>String(value??"").replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
export const productFields=["name","description","details","material","dimensions","useCases","leadTime"];

export function catalogVisual(photo,name,classes="",attributes=""){
  if(photo)return `<img class="${classes}" src="${escapeMarkup(photo)}" alt="${escapeMarkup(name)}" ${attributes}>`;
  return `<div class="catalog-image-placeholder ${classes}" aria-hidden="true">${icon("box")}</div>`;
}

export function bannerVisual(photo,logo){
  return photo
    ? `<img class="banner-media" src="${escapeMarkup(photo)}" alt="" fetchpriority="high">`
    : `<div class="banner-media banner-brand" aria-hidden="true"><div class="banner-brand-mark"><img src="${escapeMarkup(logo||"/apple-touch-icon.png")}" width="180" height="180" alt=""></div></div>`;
}

export function productInformation(product,language){
  const local=localeRecord(product,language,productFields);
  const facts=[["Material",local.material],["Size options",local.dimensions],["Suggested uses",local.useCases],["Lead time",local.leadTime]].filter(([,value])=>value);
  const text=label=>escapeMarkup(translate(label,language));
  if(!local.details&&!facts.length)return "";
  return `<section class="product-information"><h2>${text("Product details")}</h2>
    ${local.details?`<p class="product-long-description">${escapeMarkup(local.details)}</p>`:""}
    ${facts.length?`<dl>${facts.map(([label,value])=>`<div><dt>${text(label)}</dt><dd>${escapeMarkup(value)}</dd></div>`).join("")}</dl>`:""}
  </section>`;
}

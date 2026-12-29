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

export function groupPolyBags(products,t){
  const variants=products.filter(product=>product.polyPricing&&!product.fixedPurchase);
  if(!variants.length)return products;
  const first=variants[0];
  const remaining=products.filter(product=>!variants.includes(product));
  const paperBag=remaining.findIndex(product=>product.id==="shopping-bag");
  const slot=paperBag>=0?paperBag+1:products.indexOf(first);
  remaining.splice(slot,0,{...first,name:t("Poly Bag"),
    description:t("Choose a poly bag style in the Design Studio."),polyVariants:variants});
  return remaining;
}

export function catalogPurchaseSections(products,{photoFor,translate:t,currency,productHref,studioHref,mode="preview"}){
  const listed=products.filter(product=>!product.catalogHidden);
  const ready=listed.filter(product=>product.fixedPurchase);
  const custom=groupPolyBags(listed.filter(product=>!product.fixedPurchase),t);
  const card=(product,direct)=>{
    const variants=product.polyVariants;
    const photo=variants?variants.map(photoFor).find(Boolean):photoFor(product);
    const href=escapeMarkup(variants?studioHref(product.id):productHref(product.id));
    const name=escapeMarkup(product.name);
    const action=direct?href:escapeMarkup(studioHref(product.id));
    return `<article class="product-tile${photo?"":" product-tile-without-photo"}"${variants?` data-product-search="${escapeMarkup(variants.map(item=>item.name).join(" "))}"`:""}>
      <a class="product-image-link" href="${href}" aria-label="${t("View product")} · ${name}">${catalogVisual(photo,"","catalog-photo",'loading="lazy" decoding="async"',categoryIcon(product.category))}</a>
      <div class="product-copy"><h3><a href="${href}">${name}</a></h3><p>${escapeMarkup(product.description)}</p>
      ${direct?`<strong class="catalog-unit-price">${currency(product.fixedPurchase.unitPrice/100)} · ${t("Per unit")}</strong>`:""}
      <div class="actions"><a class="button btn btn-primary" href="${action}">${t(direct?"See purchase options":"Customize")}</a></div></div></article>`;
  };
  function section(items,{direct,title,description,empty,more}){
    const id=direct?"direct-products-title":"custom-products-title";
    return `<section class="catalog-purchase-group${mode==="preview"?" catalog-limited":""}" data-purchase-group aria-labelledby="${id}">
      <div class="catalog-purchase-heading"><div><h2 id="${id}"${mode==="custom"||mode==="ready"?' class="visually-hidden"':""}>${t(title)}</h2><p>${t(description)}</p></div></div>
      ${items.length?`<div class="product-grid catalog-purchase-grid">${items.map(product=>card(product,direct)).join("")}</div>`:
        `<p class="catalog-unavailable">${t(empty)}</p>`}
      ${mode==="preview"&&items.length?`<div class="actions catalog-see-more"><a class="button btn btn-outline-secondary" href="${more}" aria-label="${t("See more")} · ${t(title)}">${t("See more")}</a></div>`:""}
    </section>`;
  }
  return [
    mode!=="custom"?section(ready,{direct:true,title:"Ready to order",
      description:"Fixed prices with optional finishes on selected products.",
      empty:"Ready-to-order products will appear here when available.",more:"/ready-to-order"}):"",
    mode!=="ready"?section(custom,{direct:false,title:"Customizable packaging",
      description:"Choose your size, material and print options in the Design Studio.",
      empty:"Customizable products will appear here when available.",more:"/catalog"}):""
  ].join("");
}

export function bannerVisual(photo){
  return photo?`<figure class="banner-media"><img class="banner-image-main" src="${escapeMarkup(photo)}" alt="" fetchpriority="high"></figure>`:"";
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
  return `<div class="mobile-header-menu">
    <button type="button" class="mobile-menu-toggle" aria-label="${label("Menu")}" aria-haspopup="dialog" aria-expanded="false" aria-controls="mobile-menu-dialog">${icon("menu")}</button>
    <dialog class="mobile-menu-dialog" id="mobile-menu-dialog" aria-label="${label("Menu")}">
      <div class="mobile-menu-top">
        <form class="mobile-menu-search" action="/search" method="get" role="search">
          <input type="search" name="q" aria-label="${label("Search packaging")}" placeholder="${label("Search packaging")}" required>
          ${language==="bn"?'<input type="hidden" name="lang" value="bn">':""}
          <button type="submit" aria-label="${label("Search packaging")}">${icon("search")}</button>
        </form>
        <button type="button" class="mobile-menu-close" aria-label="${label("Close menu")}" autofocus>${icon("close")}</button>
      </div>
      <nav aria-label="${label("Menu")}">
        <a href="/shop">${icon("box")}${label("Products")}</a>
        <a href="/studio">${icon("sliders")}${label("Design Studio")}</a>
        <a href="/account">${icon("person")}${label("My Account")}</a>
        <a href="/cart">${icon("cart")}${label("Cart")}</a>
        <a href="/account/wishlist">${icon("heart")}${label("Wishlist")}</a>
      </nav>
    </dialog>
  </div>`;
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

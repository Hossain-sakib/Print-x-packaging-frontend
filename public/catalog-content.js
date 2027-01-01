import { icon } from "./icons.js?v=39";
import { localeRecord, translate } from "./language.js?v=46";

export const escapeMarkup=value=>String(value??"").replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
export const productFields=["name","description","details","material","dimensions","finishes","handles","artwork","useCases","leadTime"];

const categories={
  "Shopping Bags":"bags","Poly Packaging":"bags","Apparel Packaging":"hanger","Corrugated Packaging":"layers",
  "Food Packaging":"food","Perfume Packaging":"perfume","Magnetic Packaging":"magnet","Drawer Packaging":"drawer"
};
export const categoryIcon=category=>Object.hasOwn(categories,category)?categories[category]:"box";

export function portfolioPhotoPath(id,trims){
  return `/api/portfolio-media/${id}${trims?.[id]?"?trim-footer=1":""}`;
}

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

export function constructionChoices(variants){
  return variants.flatMap(variant=>{
    const base={...variant,value:variant.id};
    if(!variant.drawer)return [base];
    const name=/magnetic/i.test(variant.name)?variant.name.replace(/magnetic/i,"drawer"):`${variant.name} · Drawer`;
    return [base,{...variant,value:`${variant.id}:drawer`,name,style:"drawer",boxType:"drawer"}];
  });
}

function customOptions(product,t,bagOptions){
  const variants=constructionChoices(product.packaging||[]);
  const poly=product.polyVariants||[product].filter(item=>item.polyPricing);
  const papers=[...new Set(variants.flatMap(variant=>variant.papers||[]))];
  const ready=variants.filter(variant=>variant.priced);
  const priced=poly.length>0||product.studio||product.pricing?.enabled||ready.length>0;
  const paperNames={swedish:"Swedish board",duplex:"Duplex board",kraft:"Kraft board",rigid:"Rigid board"};
  const shopping=product.studio&&product.id==="shopping-bag";
  const laminations=[...new Set(variants.flatMap(variant=>variant.production?.materials.flatMap(material=>material.lamination)||[]))];
  const finishes=[
    product.finishes,
    laminations.length?t("Lamination")+": "+laminations.map(finish=>t(finish==="matte"?"Matte":"Glossy")).join(", "):null,
    variants.some(variant=>variant.finishes?.foil!==undefined)?t("Foil print"):null,
    variants.some(variant=>variant.finishes?.uv!==undefined)?t("Spot UV"):null
  ].filter(Boolean);
  const facts=[
    [t("Bag styles"),poly.length?poly.map(item=>item.name).join(", "):""],
    [t("Construction"),variants.map(variant=>variant.name).join(", ")],
    [t("Size options"),product.dimensions||(product.studio||poly.length||variants.some(variant=>!variant.priced||variant.production)?t("Custom dimensions"):"")],
    [t("Material"),shopping?bagOptions.papers?.map(paper=>paper.name).join(", ")||product.material:product.material||papers.map(paper=>t(paperNames[paper]||paper)).join(", ")],
    [t("Handle"),shopping?bagOptions.handles?.join(", "):""],
    [t("Poly thickness"),poly.length?[...new Set(poly.flatMap(item=>item.polyPricing.thicknesses||[]))].sort((a,b)=>a-b).join(", ")+" mm":""],
    [t("Print and finishes"),finishes.join(" · ")],
    [t("Optional features"),[
      poly.some(item=>item.polyPricing.receiptPocket)?t("Receipt pocket"):null,
      ...(shopping?(bagOptions.extras||[]).filter(extra=>extra.active).map(extra=>extra.name):[]),
      ...(product.customization?.groups||[]).map(group=>group.name)
    ].filter(Boolean).join(", ")],
    [t("Online estimates"),ready.length&&ready.length<variants.length?ready.map(variant=>variant.name).join(", "):""]
  ].filter(([,value])=>value);
  return {facts,priced};
}

export function storefrontQuickLinks(t){
  const destinations=[
    ["box","Ready to order","Compare prices and finishes","/ready-to-order"],
    ["sliders","Design Studio","Preview your branding and get an estimate","/studio"],
    ["truck","Track your order","Check your order and delivery status","/order-tracking"]
  ];
  return `<nav class="storefront-quick-links" aria-label="${t("Ways to order")}">${destinations.map(([glyph,title,description,href])=>
    `<a href="${href}">${icon(glyph)}<span><strong>${t(title)}</strong><small>${t(description)}</small></span></a>`).join("")}</nav>`;
}

function orderGuideCard(t){
  return `<aside class="storefront-order-card" aria-label="${t("Your order")}">
    <h2>${icon("cart")} ${t("Your order")}</h2>
    <p>${t("Add ready-to-order cartons or a design from the Studio, then review everything in your cart.")}</p>
    <div class="actions"><a class="button btn btn-primary" href="/cart">${t("View cart")}</a>
      <a class="button btn btn-outline-secondary secondary" href="/studio">${t("Start a design")}</a></div>
  </aside>`;
}

export function catalogPurchaseLinks(t){
  return `<nav class="catalog-purchase-links" aria-label="${t("Ways to order")}">
    <a href="#direct-products-title">${t("Ready to order")}</a>
    <a href="#custom-products-title">${t("Customizable packaging")}</a>
  </nav>`;
}

export function catalogEstimateMarkup(estimate,t,currency,language,showDetails=false){
  if(!estimate)return `<p class="catalog-estimate"><strong>${t("Quote required")}</strong></p>`;
  const quantity=estimate.quantity.toLocaleString(language==="bn"?"bn-BD":"en-BD");
  return `<div class="catalog-estimate">
    <strong>${t("Estimated price per piece")} · ${currency(estimate.unit)}</strong>
    <small>${t("Estimated total")} · ${currency(estimate.total)} / ${quantity} ${t("pcs")}</small>
    ${showDetails?`<small>${[t("Standard configuration"),estimate.construction,estimate.dimensions?.join(" × ")&&estimate.dimensions.join(" × ")+" "+t("in")].filter(Boolean).map(escapeMarkup).join(" · ")}</small>`:""}
  </div>`;
}
export function catalogPurchaseSections(products,{photoFor,translate:t,language,currency,productHref,studioHref,mode="preview",showcaseEnabled=true,bagOptions={},home=false}){
  const listed=products.filter(product=>!product.catalogHidden);
  const ready=listed.filter(product=>product.fixedPurchase);
  const custom=groupPolyBags(listed.filter(product=>!product.fixedPurchase),t);
  const card=(product,direct,browsable=false)=>{
    const variants=product.polyVariants;
    const photo=variants?variants.map(photoFor).find(Boolean):photoFor(product);
    const href=escapeMarkup(variants?studioHref(product.id):productHref(product.id));
    const name=escapeMarkup(product.name);
    const action=direct?href:escapeMarkup(studioHref(product.id));
    const keywords=[...(variants||[]).map(item=>item.name),...constructionChoices(product.packaging||[]).map(item=>item.name)].join(" ");
    return `<article class="product-tile${photo?"":" product-tile-without-photo"}"${browsable?` data-custom-card="${escapeMarkup(product.id)}"`:""}${keywords?` data-product-search="${escapeMarkup(keywords)}"`:""}>
      <a class="product-image-link" href="${href}" aria-label="${t("View product")} · ${name}">${catalogVisual(photo,"","catalog-photo",'loading="lazy" decoding="async"',categoryIcon(product.category))}</a>
      <div class="product-copy"><h3>${browsable?`<button type="button" data-custom-select aria-pressed="false">${name}</button>`:`<a href="${href}">${name}</a>`}</h3><p>${escapeMarkup(product.description)}</p>
      ${direct?`<div class="catalog-price-line">
        <strong class="catalog-unit-price">${currency(product.fixedPurchase.unitPrice/100)} · ${t("Per unit")}</strong>
        ${product.fixedPurchase.minimum>1?`<small class="catalog-order-minimum">${product.fixedPurchase.fixedQuantity?"":t("Min.")+" "}${product.fixedPurchase.minimum.toLocaleString()} ${t(product.fixedPurchase.fixedQuantity?"pcs per order":"pcs")}</small>`:""}
      </div>`:catalogEstimateMarkup(product.customEstimate,t,currency,language)}
      <div class="actions"><a class="button btn btn-primary" href="${action}">${icon(direct?"cartPlus":"sliders")} ${t(direct?"See purchase options":"Customize")}</a>${browsable?`<a class="button btn btn-primary" href="/contact" data-custom-contact="${escapeMarkup(product.id)}">${t("Contact us")}</a>`:""}</div></div></article>`;
  };
  function detail(product){
    const {priced}=customOptions(product,t,bagOptions);
    return `<div class="custom-banner-copy"><p class="custom-showcase-subtitle">${t("Custom packaging")}</p>
      <h3>${escapeMarkup(product.name)}</h3><p>${escapeMarkup(product.description)}</p></div>
      <div class="actions">
        <a class="button btn btn-primary" href="${escapeMarkup(studioHref(product.id))}">${t(priced?"Customize & estimate":"Customize")}</a>
        <a class="button btn btn-primary" href="/contact" data-custom-contact="${escapeMarkup(product.id)}">${t("Contact us")}</a>
      </div>`;
  }
  function showcase(items){
    return `<div class="custom-showcase" data-custom-showcase>
      <div class="custom-showcase-details-grid"><div class="custom-showcase-details" data-custom-details>${detail(items[0])}</div></div>
      <div class="custom-showcase-cards" role="group" aria-roledescription="carousel" aria-label="${t("Customizable packaging")}">
        <div class="custom-showcase-grid">${items.map(product=>card(product,false,true)).join("")}</div>
        <div class="custom-showcase-footer">
        <div class="custom-showcase-tools" hidden>
          <button type="button" class="secondary" data-custom-prev aria-label="${t("Previous products")}">${icon("left")}</button>
          <span data-custom-position></span>
          <button type="button" class="secondary" data-custom-next aria-label="${t("Next products")}">${icon("arrow")}</button>
          <button type="button" class="secondary" data-custom-pause></button>
        </div>
        <a class="button btn btn-outline-secondary secondary" href="/catalog">${t("See more")}</a>
        </div>
      </div>
      ${items.map(product=>`<template data-custom-details-for="${escapeMarkup(product.id)}">${detail(product)}</template>`).join("")}
    </div>`;
  }
  function section(items,{direct,title,description,empty,more}){
    const id=direct?"direct-products-title":"custom-products-title";
    const feature=!direct&&mode==="preview"&&showcaseEnabled&&items.length>0;
    return `<section class="catalog-purchase-group${mode==="preview"&&!feature?" catalog-limited":""}" data-purchase-group aria-labelledby="${id}">
      <div class="catalog-purchase-heading"><div><h2 id="${id}"${mode==="custom"||mode==="ready"?' class="visually-hidden"':""}>${t(title)}</h2><p>${t(description)}</p></div></div>
      ${feature?showcase(items):items.length?`<div class="product-grid catalog-purchase-grid">${items.map(product=>card(product,direct)).join("")}</div>`:
        `<p class="catalog-unavailable">${t(empty)}</p>`}
      ${mode==="preview"&&items.length&&!feature?`<div class="actions catalog-see-more"><a class="button btn btn-outline-secondary" href="${more}" aria-label="${t("See more")} · ${t(title)}">${t("See more")}</a></div>`:""}
    </section>`;
  }
  const readySection=mode!=="custom"?section(ready,{direct:true,title:"Ready to order",
    description:"Fixed prices with optional finishes on selected products.",
    empty:"Ready-to-order products will appear here when available.",more:"/ready-to-order"}):"";
  const customSection=mode!=="ready"?section(custom,{direct:false,title:"Customizable packaging",
    description:"Choose your size, material and print options in the Design Studio.",
    empty:"Customizable products will appear here when available.",more:"/catalog"}):"";
  const readyArea=home?`<div class="home-order-layout">${readySection}${orderGuideCard(t)}</div>`:readySection;
  return readyArea+customSection;
}

export function customizationProductInformation(product,t,bagOptions={},studioHref){
  if(product.fixedPurchase)return "";
  const variants=constructionChoices(product.packaging||[]);
  const {facts,priced}=customOptions(product,t,bagOptions);
  return `<section class="product-customization-options">
    <h2>${t("Available customization options")}</h2>
    ${variants.length?`<section class="product-constructions"><h3>${t("Construction")}</h3>
      <div class="product-construction-grid">${variants.map(variant=>`<a href="${escapeMarkup(studioHref(product.id)+"&construction="+encodeURIComponent(variant.value))}">
        <strong>${escapeMarkup(variant.name)}</strong><span>${t(variant.priced?"Online estimates":"Request a quote")}</span></a>`).join("")}</div></section>`:""}
    <section class="product-print-options"><h3>${t("Materials and finishes")}</h3>
      <dl>${facts.filter(([label])=>label!==t("Construction")&&label!==t("Online estimates")).map(([label,value])=>`<div><dt>${escapeMarkup(label)}</dt><dd>${escapeMarkup(value)}</dd></div>`).join("")}</dl>
      ${variants.some(variant=>!["window","handled"].includes(variant.style))?`<p>${t("Inside print (optional)")} · ${t("Upload separate artwork for the interior in the Design Studio.")}</p>`:""}
      <a class="button btn btn-primary" href="${escapeMarkup(studioHref(product.id))}">${t(priced?"Customize & estimate":"Customize")}</a>
    </section></section>`;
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

import { previewArtworkMarkup, previewFaces } from "./preview-artwork.js?v=5";
import { packagingPreview, mountPackagingPreview, polyPreview, mountPolyPreview, previewInches } from "./packaging-preview.js?v=16";
import { initializeSelectMenus } from "./select-menu.js?v=3";
import { baseInkCount, estimateInkColors, sampleArtwork, totalInkCount } from "./artwork-colors.js?v=3";
import { accountLinks, customerPortal, passwordPage } from "./customer-portal.js?v=27";
import { addDesign, checkoutPaths } from "./cart.js?v=1";
import { bannerVisual, catalogVisual, productFields, productInformation, mobileNavigation, headerTools, categoryIcon, catalogPurchaseSections, catalogEstimateMarkup, catalogPurchaseLinks, storefrontQuickLinks, customizationProductInformation, groupPolyBags, portfolioPhotoPath } from "./catalog-content.js?v=58";
import { icon } from "./icons.js?v=40";
import { cookiePreference, localeRecord, translate } from "./language.js?v=53";
import { footerMarkup } from "./footer.js?v=39";

const main=document.querySelector("#main");
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const total=row=>row.subtotal+row.delivery-row.discount;
let storefrontLogo="";
const language=location.pathname==="/admin"?"en":document.documentElement.lang;
const t=text=>translate(text,language);
const bdt=new Intl.NumberFormat(language==="bn"?"bn-BD":"en-BD",{
  style:"currency",currency:"BDT",currencyDisplay:"narrowSymbol"
}).format;
let currentContact={};
let currentPolicies=[];
function localize(root){
  if(language!=="bn")return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode,text=node.nodeValue,key=text.trim();
    const translated=t(key);
    if(key!==translated)node.nodeValue=text.replace(key,translated);
  }
  for(const item of root.querySelectorAll("[aria-label],[placeholder]")){
    for(const attribute of ["aria-label","placeholder"]){
      if(item.hasAttribute(attribute))item.setAttribute(attribute,t(item.getAttribute(attribute)));
    }
  }
}
function languageLink(){
  const url=new URL(location.href);
  url.searchParams.set("lang",language==="bn"?"en":"bn");
  return url.pathname+url.search+url.hash;
}
function preserveLanguage(path){
  if(language!=="bn"||cookiePreference(document.cookie)==="functional")return path;
  if(!path.startsWith("/")||path.startsWith("//")||path.startsWith("/admin"))return path;
  const url=new URL(path,location.origin);
  url.searchParams.set("lang","bn");
  return url.pathname+url.search+url.hash;
}
function preservePageLinks(container){
  for(const anchor of container.querySelectorAll("a[href]")){
    if(!anchor.matches(".locale-link"))anchor.setAttribute("href",preserveLanguage(anchor.getAttribute("href")));
  }
}
function preferenceDialog(){
  const remember=cookiePreference(document.cookie)==="functional";
  const dialog=popup("Cookie preferences",`<p><strong>Essential cookies</strong></p><p>These keep sign-in working and save your cookie choice.</p><label class="cookie-choice"><input type="checkbox" name="remember-language"${remember?" checked":""}>Remember my language</label><p>Save your language choice for future visits on this browser.</p><div class="actions"><button type="button" data-save-preferences>Save preferences</button><button type="button" class="secondary" data-essential-only>Essential only</button></div><p class="hint">You can change this anytime from the top bar.</p>`,"cookie-dialog");
  const save=keep=>{
    const secure=location.protocol==="https:"?"; Secure":"";
    const write=(name,value,age)=>{document.cookie=`${name}=${value}; Path=/; Max-Age=${age}; SameSite=Lax${secure}`;};
    write("cookie_pref",keep?"functional":"essential",31536000);
    write("site_lang",keep?language:"",keep?31536000:0);
    preservePageLinks(main);
  const locale=main.querySelector(".footer-bottom .locale-link");
  if(locale)locale.href=languageLink();
    dialog.close();
  };
  dialog.querySelector("[data-save-preferences]").onclick=()=>save(dialog.querySelector("[name=remember-language]").checked);
  dialog.querySelector("[data-essential-only]").onclick=()=>save(false);
}
const catalogNavigation=()=>`<a href="/shop">${icon("box")} Products</a><a class="studio-nav" href="/studio">${icon("sliders")} Design Studio</a>`;
const header=(staff=false)=>`<header class="header"><nav${staff?"":' class="desktop-header-nav"'}>${staff?'<button class="secondary" id="logout">Sign out</button>':catalogNavigation()}</nav>${staff||location.pathname==="/admin"?"":headerTools(language)+mobileNavigation(language)}<a class="brand" href="/"><img src="${esc(storefrontLogo||"/brand-logo-128.webp")}"${storefrontLogo?"":' srcset="/brand-logo-128.webp 1x, /brand-logo-256.webp 2x"'} width="480" height="218" alt="Print X Packaging"></a></header>`;
async function api(url,data,key){
  const response=await fetch(url,data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json",...(key?{"Idempotency-Key":key}:{})},body:JSON.stringify(data)});
  const contentType=response.headers.get("Content-Type")||"";
  if(!contentType.includes("application/json")){
    throw Error(response.status>=500?"The site is temporarily unavailable. Please try again.":"The server returned an unexpected response. Refresh to try again.");
  }
  const value=await response.json();
  if(url==="/api/catalog"&&response.ok){storefrontLogo=value.site.logo;currentContact=value.contact;}
  if(!response.ok)throw Error(value.error||"Unable to complete your request.");
  return value;
}
async function loadCatalog(){
  const embedded=document.querySelector("#catalog-data");
  const data=embedded?JSON.parse(embedded.textContent):await api("/api/catalog");
  storefrontLogo=data.site.logo;
  currentContact=data.contact;
  currentPolicies=data.policies||[];
  return {
    ...data,
    site:{...data.site,...localeRecord(data.site,language,["headline","intro","catalogTitle","catalogIntro"])},
    products:data.products.map(product=>({...product,...localeRecord(product,language,productFields)})),
    banners:data.banners.map(banner=>({...banner,...localeRecord(banner,language,["title","message"])}))
  };
}
function installSearchSuggestions(){
  let request;
  for(const [index,form] of [...main.querySelectorAll('.header form[action="/search"]')].entries()){
    const input=form.elements.q,list=document.createElement("div");
    list.id=`header-suggestions-${index}`;
    list.className="header-suggestions";
    list.setAttribute("role","listbox");
    list.setAttribute("aria-label",t("Search suggestions"));
    list.hidden=true;
    input.setAttribute("role","combobox");
    input.setAttribute("autocomplete","off");
    input.setAttribute("aria-autocomplete","list");
    input.setAttribute("aria-controls",list.id);
    input.setAttribute("aria-expanded","false");
    form.append(list);
    let active=-1,revision=0;
    function hide(){
      revision++;
      active=-1;
      list.hidden=true;
      input.setAttribute("aria-expanded","false");
      input.removeAttribute("aria-activedescendant");
    }
    async function suggest(){
      const keyword=input.value.trim().toLocaleLowerCase(language);
      if(!keyword){hide();return;}
      const current=++revision;
      try{
        request??=loadCatalog().catch(error=>{request=undefined;throw error;});
        const data=await request;
        if(current!==revision||document.activeElement!==input)return;
        const entries=groupPolyBags(data.products.filter(product=>!product.catalogHidden),t).flatMap(product=>{
          const variant=product.polyVariants?.find(item=>item.name.toLocaleLowerCase(language).includes(keyword));
          if(!variant&&!product.name.toLocaleLowerCase(language).includes(keyword))return [];
          const candidates=[variant||product,...(product.polyVariants||[])];
          const photo=candidates.map(item=>productImages(data,item)[0]).find(Boolean);
          return [{label:product.name,photo,symbol:categoryIcon(product.category),link:product.polyVariants?studioLink(variant?.id||product.id):productLink(product.id)}];
        }).slice(0,6);
        if(!entries.length){hide();return;}
        list.innerHTML=entries.map(({label,link,photo,symbol},slot)=>`<a id="${list.id}-${slot}" role="option" aria-selected="false" tabindex="-1" href="${esc(link)}">${catalogVisual(photo,"","suggestion-thumb",'loading="lazy" decoding="async"',symbol)}<strong>${esc(label)}</strong></a>`).join("");
        active=-1;
        input.removeAttribute("aria-activedescendant");
        input.setAttribute("aria-expanded","true");
        list.hidden=false;
      }catch{if(current===revision)hide();}
    }
    input.addEventListener("input",suggest);
    input.addEventListener("focus",suggest);
    input.addEventListener("keydown",event=>{
      if(list.hidden)return;
      const options=[...list.children];
      if(event.key==="Escape"){event.preventDefault();hide();return;}
      if(event.key==="Enter"&&active>=0){event.preventDefault();location.href=options[active].href;return;}
      if(!["ArrowDown","ArrowUp"].includes(event.key))return;
      event.preventDefault();
      const offset=event.key==="ArrowDown"?1:-1;
      active=active<0&&offset<0?options.length-1:(active+offset+options.length)%options.length;
      options.forEach((option,slot)=>option.setAttribute("aria-selected",String(active===slot)));
      input.setAttribute("aria-activedescendant",options[active].id);
    });
    form.addEventListener("focusout",event=>{if(!form.contains(event.relatedTarget))hide();});
  }
}
const flashKey="printx-action-notice";
const noticeKinds={
  success:{title:"Success",icon:"check"},
  rejected:{title:"Action rejected",icon:"alert"},
  cancelled:{title:"Cancelled",icon:"close"}
};
let currentNotice;
function notify(kind,text){
  const appearance=noticeKinds[kind];
  if(!appearance)return;
  currentNotice?.remove();
  const card=document.createElement("aside");
  currentNotice=card;
  card.className="action-notice";
  card.dataset.kind=kind;
  card.innerHTML=`<span class="action-notice-icon">${icon(appearance.icon)}</span>
    <div role="${kind==="rejected"?"alert":"status"}"><strong>${esc(t(appearance.title))}</strong><p>${esc(t(text))}</p></div>
    <button type="button" class="action-notice-close" aria-label="${esc(t("Dismiss notification"))}">${icon("close")}</button>`;
  (Array.from(document.querySelectorAll("dialog[open]")).at(-1)||document.body).append(card);
  let timer;
  const close=()=>{clearTimeout(timer);card.remove();if(currentNotice===card)currentNotice=undefined;};
  const schedule=()=>{clearTimeout(timer);if(kind!=="rejected")timer=setTimeout(close,7000);};
  card.querySelector("button").onclick=close;
  card.addEventListener("pointerenter",()=>clearTimeout(timer));
  card.addEventListener("pointerleave",()=>{if(!card.matches(":focus-within"))schedule();});
  card.addEventListener("focusin",()=>clearTimeout(timer));
  card.addEventListener("focusout",()=>{if(!card.matches(":hover"))schedule();});
  schedule();
}
function noticeOnPage(path,kind,text){
  try{sessionStorage.setItem(flashKey,JSON.stringify({path,kind,text}));}catch{}
}
function restoreNotice(){
  try{
    const notice=JSON.parse(sessionStorage.getItem(flashKey)||"null");
    if(notice?.path!==location.pathname)return;
    sessionStorage.removeItem(flashKey);
    notify(notice.kind,notice.text);
  }catch{}
}
async function staffAction(url,data,key){
  if(data===undefined)return api(url);
  try{
    const result=await api(url,data,key);
    const status=data.values?.status;
    if(status==="Rejected"||status==="Declined")notify("rejected","The record was marked as rejected.");
    else if(status==="Cancelled")notify("cancelled","The record was cancelled.");
    else if(!["/api/login","/api/logout"].includes(url))notify("success","Changes saved.");
    return result;
  }catch(error){
    notify("rejected",error.message);
    throw error;
  }
}
function confirmAction(prompt){
  if(window.confirm(prompt))return true;
  notify("cancelled","No changes were made.");
  return false;
}
function message(el,text,error=false){el.textContent=t(text);el.classList.toggle("error",error);}
let popupTitleId=0;
function popup(title,content,extra=""){
  const trigger=document.activeElement;
  const d=document.createElement("dialog");
  d.className=["site-popup",extra].filter(Boolean).join(" ");
  const titleId="popup-title-"+(++popupTitleId);
  d.setAttribute("aria-labelledby",titleId);
  d.innerHTML=`<header class="site-popup-heading"><h2 id="${titleId}">${esc(title)}</h2>
    <button class="secondary close" type="button" aria-label="Close">${icon("close")}</button></header>${content}`;
  document.body.append(d);
  d.querySelector(".close").onclick=()=>d.close();
  d.addEventListener("close",()=>{
    d.remove();
    if(trigger instanceof HTMLElement&&trigger.isConnected&&!document.querySelector("dialog[open]")){
      trigger.focus({preventScroll:true});
    }
  });
  d.addEventListener("click",e=>{ if(e.target===d)d.close(); });
  localize(d);
  preservePageLinks(d);
  d.showModal(); return d;
}
function contact(product,c){
  const text=[language==="bn"&&c.message==="Hello, I’m interested in your packaging."?"হ্যালো, আমি আপনার প্যাকেজিং সম্পর্কে জানতে চাই।":c.message,product.name,product.details].filter(Boolean).join("\n");
  const phone=value=>/^\+[1-9]\d{6,14}$/.test(value);
  const options=[
    ["WhatsApp","message",phone(c.whatsapp)?`https://wa.me/${c.whatsapp.slice(1)}?text=${encodeURIComponent(text)}`:""],
    ["Direct call","phone",phone(c.phone)?"tel:"+c.phone:""],
    ["Facebook","facebook",/^https:\/\/(www\.)?facebook\.com\//i.test(c.facebook)?c.facebook:""],
    ["Email","mail",/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)?`mailto:${c.email}?subject=${encodeURIComponent(product.name)}&body=${encodeURIComponent(text)}`:""]
  ].filter(([,,url])=>url);
  popup("Contact us",`<p>${esc(product.name)}</p>${c.address?`<address class="contact-location"><strong>${icon("pin")} Address</strong><p>${esc(c.address)}</p></address>`:""}${options.length?`<div class="contact-grid">${options.map(([label,symbol,url])=>`<a class="button btn btn-outline-secondary secondary" href="${esc(url)}"${url.startsWith("https:")?' target="_blank" rel="noopener noreferrer"':""}>${icon(symbol)}${label}</a>`).join("")}</div>`:'<p>Contact options have not been configured yet.</p>'}`);
}
const orderStorageKey="printx-order-references";
function storedOrders(){
  try{
    const orders=JSON.parse(localStorage.getItem(orderStorageKey)||"[]");
    return Array.isArray(orders)?orders.filter(value=>typeof value?.id==="string"&&typeof value?.product==="string").slice(0,15):[];
  }catch{return [];}
}
function rememberOrder(id,product){
  try{
    const orders=storedOrders().filter(record=>record.id!==id);
    localStorage.setItem(orderStorageKey,JSON.stringify([{id,product},...orders].slice(0,15)));
  }catch{/* Order submission still works if browser storage is unavailable. */}
}
function orderReferences(){
  const orders=storedOrders();
  return `<p>${orders.length?"Order references saved on this device.":"No order references are saved on this device yet."}</p>${orders.length?`<ul class="account-orders">${orders.map(order=>`<li><strong>${esc(order.product)}</strong><code>${esc(order.id)}</code></li>`).join("")}</ul>`:""}`;
}

async function accountPage(){
  const [state,catalog,staff]=await Promise.all([api("/api/customer/session"),loadCatalog().catch(()=>null),api("/api/session").catch(()=>null)]);
  const params=new URLSearchParams(location.search);
  const token=params.get("verify")||params.get("token");
  if(token)history.replaceState(null,"",preserveLanguage("/account"));
  const account=state.customer;
  const drafts=(state.drafts||[]).flatMap(draft=>{
    const item=catalog?.products.find(product=>product.id===draft.product);
    return item?[item]:[];
  });
  const fields=mode=>`
    ${mode==="complete"?'<label>Name<input name="name" autocomplete="name" maxlength="120" required></label>':""}
    ${mode!=="complete"?'<label>Email<input name="email" type="email" maxlength="254" autocomplete="email" required></label>':""}
    ${mode!=="register"?`<label>Password<input name="password" type="password" autocomplete="${mode==="complete"?"new-password":"current-password"}" ${mode==="complete"?'minlength="12"':""} maxlength="128" required></label>`:""}`;
  main.classList.add("storefront");
  main.innerHTML=header()+`<section class="shell customer-account"><article class="panel account-panel">
    <h1>${account?"Account dashboard":token?"Set up your account":"Customer sign in"}</h1>
    ${account?`<p>${esc(account.name)} · ${esc(account.email)}</p><div class="actions"><a class="button btn btn-primary" href="/studio">Open Design Studio</a><button class="secondary" type="button" data-customer-logout>Sign out</button></div><p class="status" role="status"></p>`:
      `<div id="account-form"></div><p><a href="/forgot-password">Forgot password?</a></p>${!token&&!state.registrationEnabled?'<p class="hint">New customer registration is unavailable at the moment.</p>':""}`}
    ${account?`<nav class="product-categories" aria-label="Account">${accountLinks.map(([key,label])=>`<a href="/account/${key}" aria-label="${label}">${key==="wishlist"?icon("heart"):label}</a>`).join("")}</nav>`:""}
    ${staff?'<p><a class="button btn btn-outline-secondary secondary" href="/admin">Staff dashboard</a></p>':""}
  </article><div>${account?`<article class="panel account-panel"><h2>Saved designs</h2>${drafts.length?`<ul class="saved-designs">${drafts.map(item=>`<li><a href="${studioLink(item.id)}">${icon("box")}${esc(item.name)}</a></li>`).join("")}</ul>`:"<p>No saved designs yet.</p>"}</article>`:""}<article class="panel account-panel"><h2>Order references</h2>${orderReferences()}</article></div></section>`;
  if(account){
    main.querySelector("[data-customer-logout]").onclick=async()=>{
      try{await api("/api/customer/logout",{});location.reload();}
      catch(error){message(main.querySelector(".account-panel .status"),error.message,true);}
    };
    return;
  }
  const host=main.querySelector("#account-form");
  function formFor(mode){
    host.innerHTML=`<form>${mode==="register"?'<p>We’ll email you a link to verify your address and choose a password.</p>':""}${fields(mode)}<div class="actions"><button>${{login:"Sign in",register:"Send verification email",complete:"Create account"}[mode]}</button>${state.registrationEnabled&&mode!=="complete"?`<button class="secondary" type="button" data-account-mode="${mode==="login"?"register":"login"}">${mode==="login"?"Create account":"Back to sign in"}</button>`:""}</div><p class="status" role="status"></p></form>`;
    localize(host);
    host.querySelector("[data-account-mode]")?.addEventListener("click",event=>formFor(event.currentTarget.dataset.accountMode));
    host.querySelector("form").onsubmit=async event=>{
      event.preventDefault();
      const form=event.currentTarget,button=form.querySelector("button"),status=form.querySelector(".status");
      button.disabled=true;
      const values=Object.fromEntries(new FormData(form));
      if(mode==="complete")values.token=token;
      try{
        await api("/api/customer/"+mode,values);
        if(mode==="register")message(status,"If this address can be registered, a verification link will arrive shortly.");
        else location.reload();
      }catch(error){message(status,error.message,true);}
      finally{button.disabled=false;}
    };
  }
  formFor(token?"complete":location.pathname==="/register"&&state.registrationEnabled?"register":"login");
}

async function designDraft(product,onStatus){
  const key="printx-design:"+product;
  const endpoint="/api/customer/draft?product="+encodeURIComponent(product);
  let timer,customer,latest,version=0, pending=false;
  const guestKey=key+":guest";
  let storageKey=guestKey;
  function deviceDraft(name){
    try{return JSON.parse(localStorage.getItem(name)||"null");}catch{return null;}
  }
  latest=deviceDraft(guestKey);
  try{
    const state=await api("/api/customer/session");
    customer=state.customer;
    if(customer){
      storageKey=key+":"+customer.id;
      latest=deviceDraft(storageKey)||latest;
      const cloud=await api(endpoint);
      if(cloud.draft&&(!latest||cloud.updated>=latest.updated))latest={draft:cloud.draft,updated:cloud.updated};
    }
  }catch{/* On a temporary network failure, the browser draft still works. */}
  async function sync(){
    if(pending)return;
    pending=true;
    const current=version;
    try{
      const response=await api(endpoint,latest.draft);
      if(current===version){
        latest.updated=response.updated;
        try{localStorage.setItem(storageKey,JSON.stringify(latest));}catch{}
        onStatus("Saved to your account");
      }
    }catch{onStatus("Saved on this device");}
    finally{
      pending=false;
      if(current!==version){clearTimeout(timer);timer=setTimeout(sync,650);}
    }
  }
  return {initial:latest?.draft,save(draft){
    latest={draft,updated:Date.now()};
    version++;
    try{localStorage.setItem(storageKey,JSON.stringify(latest));onStatus("Saved on this device");}
    catch{onStatus("Could not save on this device");}
    if(customer){clearTimeout(timer);timer=setTimeout(sync,650);}
  }};
}

const studioLink=id=>"/studio?product="+encodeURIComponent(id);
const productLink=id=>"/products/"+encodeURIComponent(id);
const productImages=(data,product)=>[...new Set(data.portfolio.filter(post=>post.product===product.id).flatMap(post=>post.images.map(id=>portfolioPhotoPath(id,data.photoFooterTrims))))];

function mountSlider(slides){
  const frame=document.querySelector(".banner-slider");
  const list=frame.querySelector(".banner-content");
  const dots=[...frame.querySelectorAll("[data-slide]")];
  const pause=frame.querySelector("[data-pause]");
  let index=0,timer,paused=matchMedia("(prefers-reduced-motion: reduce)").matches,touchStart;
  const autoplay=()=>{
    clearInterval(timer);
    const label=t(paused?"Play banners":"Pause banners");
    pause.dataset.action=paused?"play":"pause";
    pause.setAttribute("aria-label",label);
    pause.title=label;
    if(slides.length>1&&!paused&&!frame.matches(":hover,:focus-within")&&!document.hidden)timer=setInterval(()=>show(index+1),7000);
  };
  const bannerCopy=slide=>`<h1>${esc(slide.title)}</h1><p>${esc(slide.message)}</p><div class="actions"><a class="button btn btn-primary" href="${esc(slide.href)}">${esc(slide.action)}</a><a class="button btn btn-outline-secondary secondary" href="/studio">${icon("sliders")} Start a design</a></div>`;
  const sizingCopies=slides.length>1?`<div class="banner-sizing" inert aria-hidden="true">${slides.map(slide=>
    `<div class="banner-copy">${bannerCopy(slide)}</div>`).join("")}</div>`:"";
  function show(next,transition=true){
    list.classList.toggle("banner-transition",transition);
    index=(next+slides.length)%slides.length;
    const slide=slides[index];
    list.classList.toggle("slide-with-photo",Boolean(slide.image));
    list.innerHTML=`<div class="banner-copy">${bannerCopy(slide)}</div>${bannerVisual(slide.image)}${sizingCopies}`;
    localize(list);
    preservePageLinks(list);
    dots.forEach((dot,i)=>dot.setAttribute("aria-current",String(index===i)));
    autoplay();
  }
  frame.querySelector("[data-prev]").onclick=()=>show(index-1);
  frame.querySelector("[data-next]").onclick=()=>show(index+1);
  pause.onclick=()=>{paused=!paused;autoplay();};
  dots.forEach((dot,i)=>dot.onclick=()=>show(i));
  for (const event of ["mouseenter","mouseleave","focusin","focusout"]) frame.addEventListener(event,()=>queueMicrotask(autoplay));
  document.addEventListener("visibilitychange",autoplay);
  frame.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();show(index+(event.key==="ArrowRight"?1:-1));
  });
  frame.addEventListener("touchstart",event=>{touchStart=event.touches[0].clientX;},{passive:true});
  frame.addEventListener("touchend",event=>{
    const delta=event.changedTouches[0].clientX-touchStart;
    if(Math.abs(delta)>55)show(index+(delta<0?1:-1));
  },{passive:true});
  show(0,false);
}

function packagingHighlights(data){
  const useCases=[
    ["shopping-bag","Retail and events","Give customers a carry bag with your own artwork, handle and finish.","bags"],
    ["mailer-box","Online orders","Explore corrugated packaging for delivery and branded unboxing.","truck"],
    ["attor-perfume-combo","Fragrance and gifting","Explore presentation packaging for perfume, attor and gift sets.","gift"]
  ];
  const visible=useCases.filter(([id])=>data.products.some(product=>product.id===id));
  if(!visible.length)return "";
  return `<section class="packaging-highlights"><div class="guide-heading"><h2>Packaging for the way you sell</h2><p>Start with what you’re packing and how it will reach your customer.</p></div><div class="highlight-grid">${visible.map(([id,title,copy,glyph])=>`<article><div class="highlight-content">${icon(glyph)}<h3>${title}</h3><p>${copy}</p><a class="button btn btn-outline-secondary secondary" href="${productLink(id)}">View product</a></div>${catalogVisual(productImages(data,{id})[0],"","highlight-photo",'loading="lazy" decoding="async"')}</article>`).join("")}</div></section>`;
}
function buyingGuide(){
  return `<section class="buying-guide" id="how-to-order"><div class="guide-heading"><h2>From idea to order</h2><p>Start with a product, then choose how much you want to specify online.</p></div><ol>
    <li><strong>Choose your packaging</strong><p>Compare bags, boxes, cartons and printed finishing touches. Open a product to see its photos and options.</p></li>
    <li><strong>Make it yours</strong><p>Set your size, quantity and finishes. In the Design Studio, you can preview your artwork and see an estimate for your configuration.</p></li>
    <li><strong>Confirm the details</strong><p>Submit your order or send us your brief. We’ll confirm artwork, production and delivery with you.</p></li>
  </ol></section>
  <section class="buying-faq" id="before-you-order"><div><h2>Before you order</h2><p>A few details to help you plan your packaging.</p></div><div class="buying-faq-questions">
    <details><summary>What should I include in a quote request?</summary><p>Tell us the product type, dimensions, quantity, print colors, preferred finish, and when you need it. Include your artwork if it’s ready.</p></details>
    <details><summary>Which shopping bag papers can be laminated?</summary><p>Swedish and Art Paper support glossy or matte lamination. The Studio shows what’s available for the paper you choose.</p></details>
    <details><summary>Can I order a product without an online price?</summary><p>Yes. Open its product page and send us your specifications and quantity for a quote.</p></details>
    <details><summary>Does the artwork preview send my file?</summary><p>The preview stays in your browser. We’ll confirm how to share the production file after you submit your order or enquiry.</p></details>
  </div></section>`;
}
function mountCustomizationShowcase(root,products,channels,seconds){
  const cards=[...root.querySelectorAll("[data-custom-card]")];
  const byId=new Map(products.map(product=>[product.id,product]));
  const templates=new Map([...root.querySelectorAll("template")].map(item=>[item.dataset.customDetailsFor,item]));
  const details=root.querySelector("[data-custom-details]");
  for(const template of templates.values()){
    const sizing=details.cloneNode(false);
    sizing.removeAttribute("data-custom-details");
    sizing.classList.add("custom-showcase-sizing");
    sizing.inert=true;
    sizing.setAttribute("aria-hidden","true");
    sizing.append(template.content.cloneNode(true));
    details.after(sizing);
  }
  const controls=root.querySelector(".custom-showcase-tools");
  const pause=controls.querySelector("[data-custom-pause]");
  const position=controls.querySelector("[data-custom-position]");
  let active=cards,selected,page=0,timer,inView=false;
  let paused=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pageSize=4;
  const pages=()=>Math.ceil(active.length/pageSize);
  function autoplay(){
    clearTimeout(timer);
    if(!paused&&inView&&pages()>1&&!document.hidden&&!root.matches(":hover,:focus-within")){
      timer=setTimeout(()=>show(page+1),seconds*1000);
    }
  }
  function select(card){
    const id=card?.dataset.customCard;
    if(!id||id===selected)return;
    selected=id;
    for(const item of cards)item.querySelector("[data-custom-select]").setAttribute("aria-pressed",String(item===card));
    details.replaceChildren(templates.get(id).content.cloneNode(true));
    preservePageLinks(details);
  }
  function show(next){
    const total=pages();
    page=total?(next+total)%total:0;
    const start=Math.min(page*pageSize,Math.max(0,active.length-pageSize));
    const visible=active.slice(start,start+pageSize);
    for(const [index,card] of cards.entries()){
      const slot=visible.indexOf(card);
      card.inert=slot<0;
      card.dataset.carouselSlot=String(slot<0?index%pageSize:slot);
    }
    controls.hidden=total<2;
    position.textContent=total?`${page+1} / ${total}`:"";
    if(!visible.some(card=>card.dataset.customCard===selected))select(visible[0]);
    autoplay();
  }
  function updatePause(){
    pause.textContent=t(paused?"Play carousel":"Pause carousel");
    autoplay();
  }
  controls.querySelector("[data-custom-prev]").onclick=()=>show(page-1);
  controls.querySelector("[data-custom-next]").onclick=()=>show(page+1);
  pause.onclick=()=>{paused=!paused;updatePause();};
  root.addEventListener("click",event=>{
    const link=event.target.closest("[data-custom-contact]");
    if(link&&byId.has(link.dataset.customContact)){
      event.preventDefault();
      contact(byId.get(link.dataset.customContact),channels);
    }
    const button=event.target.closest("[data-custom-select]");
    if(button)select(button.closest("[data-custom-card]"));
  });
  for(const event of ["mouseenter","mouseleave","focusin","focusout"])root.addEventListener(event,()=>queueMicrotask(autoplay));
  document.addEventListener("visibilitychange",autoplay);
  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;autoplay();});
    observer.observe(root);
  }else inView=true;
  root.classList.add("custom-showcase-active");
  updatePause();
  show(0);
  return matches=>{
    active=matches;
    show(0);
  };
}
async function catalog(){
  const data=await loadCatalog();
  const home=location.pathname==="/";
  const query=new URLSearchParams(location.search);
  main.classList.add("storefront");
  const mode=location.pathname==="/search"?"search":location.pathname==="/catalog"?"custom":
    location.pathname==="/ready-to-order"?"ready":"preview";
  const pageTitle={custom:t("Custom packaging catalog"),ready:t("Ready to order"),search:t("Search results")}[mode]||data.site.catalogTitle;
  const photos=data.site.collectionBannerPhotos||{};
  const additionalSlides=[
    {title:t("Bags and apparel packaging"),message:t("Choose a size, material and finish for shopping bags, panjabi boxes and saree boxes."),image:photos.apparel,href:"/catalog",action:t("Browse custom packaging")},
    {title:t("Fragrance and personal care"),message:t("Explore perfume presentation boxes and ready-to-order cartons for room mist and soap."),image:photos.care,href:"/ready-to-order",action:t("Shop ready-to-order")},
    {title:t("Food and gift packaging"),message:t("Explore tuck-top cartons, chocolate presentation boxes and jewellery packaging."),image:photos.gifting,href:"/catalog",action:t("Browse custom packaging")}
  ].filter(slide=>slide.image&&slide.image!==data.site.heroImage);
  const slides=[
    {title:data.site.headline,message:data.site.intro,image:data.site.heroImage,href:"#products",action:"Explore products"},
    ...(data.site.showBuiltInSlides===false?[]:additionalSlides),
    ...data.banners.map(b=>({title:b.title,message:[b.message,b.code].filter(Boolean).join(" · "),image:b.photo,href:"#products",action:"Browse products"}))
  ];
  main.innerHTML=header()+`
  ${home?`<section class="banner-slider${slides.some(slide=>slide.image)?" has-banner-photos":""}${slides.length>1?" has-banner-controls":""}" aria-label="Packaging highlights" aria-roledescription="carousel" tabindex="0"><div class="banner-content"></div><div class="banner-controls" ${slides.length<2?"hidden":""}><button type="button" data-prev aria-label="Previous banner">${icon("left")}</button><div class="banner-dots">${slides.map((slide,i)=>`<button type="button" data-slide="${i}" aria-label="${esc(slide.title)}"></button>`).join("")}</div><button type="button" data-next aria-label="Next banner">${icon("arrow")}</button><button type="button" data-pause data-action="pause" aria-label="Pause banners"></button></div></section>`:""}
  ${home?storefrontQuickLinks(t):""}
  <section class="catalog-section" id="products">
    ${home?"":`<div class="catalog-heading catalog-toolbar"><div><h1>${esc(pageTitle)}</h1>${mode==="preview"?`<p>${esc(data.site.catalogIntro)}</p>`:""}</div>${mode==="preview"?catalogPurchaseLinks(t):""}</div>`}
    ${catalogPurchaseSections(data.products,{photoFor:product=>productImages(data,product)[0],translate:t,language,currency:bdt,productHref:productLink,studioHref:studioLink,mode,home,showcaseEnabled:data.site.showCustomizationShowcase,bagOptions:data.options})}
    <p id="catalog-empty" role="status" hidden>No products match your search.</p>
  </section>
  ${home?packagingHighlights(data)+buyingGuide():""}
  <section class="catalog-help"><div><h2>Have a packaging brief?</h2><p>Tell us what you’re packing, how many you need, and when you need them.</p></div><div class="actions"><button class="button btn btn-primary" data-general>${icon("phone")} Talk to us</button><a class="button btn btn-outline-secondary" href="/studio">Open Design Studio</a></div></section>
  `;
  if(home)mountSlider(slides);
  const search=main.querySelector("#header-search [name=q]");
  const groups=[...main.querySelectorAll("[data-purchase-group]")];
  const customRoot=main.querySelector("[data-custom-showcase]");
  const updateShowcase=customRoot?mountCustomizationShowcase(customRoot,groupPolyBags(data.products.filter(product=>!product.catalogHidden),t),data.contact,data.site.customizationSlideSeconds||7):null;
  search.oninput=()=>{
    const keyword=search.value.trim().toLocaleLowerCase(language);
    let visible=0;
    for(const group of groups){
      const cards=[...group.querySelectorAll(".product-tile")];
      const matches=cards.filter(card=>(card.textContent+" "+(card.dataset.productSearch||"")).toLocaleLowerCase(language).includes(keyword));
      if(customRoot&&group.contains(customRoot))updateShowcase(matches);
      else for(const card of cards)card.hidden=!matches.includes(card);
      const matching=matches.length;
      group.hidden=!!keyword&&!matching;
      group.classList.toggle("catalog-filtering",Boolean(keyword));
      visible+=matching;
    }
    main.querySelector("#catalog-empty").hidden=visible!==0||!keyword;
  };
  for(const field of main.querySelectorAll('.header form[action="/search"] [name=q]'))field.value=query.get("q")||"";
  search.oninput();
  main.querySelector("[data-general]").onclick=()=>contact({name:"Print X Packaging"},data.contact);

}
function fixedPurchaseMarkup(purchase){
  if(!purchase)return "";
  const price=choice=>choice.quoteOnly?` · ${t("Quote required")}`:choice.extra?` · +${bdt(choice.extra/100)} / ${t(choice.basis==="unit"?"unit":"order")}`:"";
  const required=purchase.groups.filter(group=>group.required);
  const optional=purchase.groups.filter(group=>!group.required);
  return `<form id="purchase-options" class="panel fixed-purchase" data-fixed-purchase>
    <h2>${t("Ready to order")}</h2><p><strong data-purchase-price>${bdt(purchase.unitPrice/100)}</strong> · ${t("Per unit")}</p>
    <div class="fields"><label>${t("Quantity")}<input type="number" name="quantity" min="${purchase.minimum}" max="${purchase.fixedQuantity?purchase.minimum:1000000}" step="${purchase.quantityStep||1}" required value="${purchase.minimum}" ${purchase.fixedQuantity?"readonly":""}></label>
    ${required.map(group=>`<label>${esc(t(group.name))}<select class="form-select" name="option:${esc(group.id)}" required>
      <option value="">${t("Choose an option")}</option>
      ${group.choices.map(choice=>`<option value="${esc(choice.id)}">${esc(t(choice.name))}${price(choice)}</option>`).join("")}</select></label>`).join("")}</div>
    ${!purchase.fixedQuantity&&purchase.quantityStep>1?`<p class="hint">${t("Quantity increment")}: ${purchase.quantityStep.toLocaleString(language==="bn"?"bn-BD":"en-BD")} ${t("pcs")}</p>`:""}
    ${optional.length?`<fieldset class="purchase-addons"><legend>${t("Optional finishes")}</legend>
      ${optional.map(group=>`<div class="purchase-addon-group">${group.choices.length>1?`<strong>${esc(t(group.name))}</strong>`:""}
        ${group.choices.map(choice=>`<label class="finish-option"><input type="checkbox" name="option:${esc(group.id)}" value="${esc(choice.id)}">
          <span>${esc(t(choice.name))}${price(choice)}</span></label>`).join("")}</div>`).join("")}</fieldset>`:""}
    <div class="actions"><button type="submit" disabled>${icon("cartPlus")} ${t("Add to cart")}</button><button type="button" class="secondary" data-request-addons hidden>${t("Request a quote")}</button></div>
    <p class="status" role="status"></p>
  </form>`;
}
function bindFixedPurchase(product,channels){
  const form=main.querySelector("[data-fixed-purchase]");
  const status=form.querySelector(".status"),button=form.querySelector("button");
  const unit=form.querySelector("[data-purchase-price]");
  const requestAddon=form.querySelector("[data-request-addons]");
  const {unitPrice,groups}=product.fixedPurchase;
  let revision=0,timer,quotedDesign;
  function update(){
    const current=++revision;
    clearTimeout(timer);
    quotedDesign=undefined;
    button.disabled=true;
    requestAddon.hidden=true;
    const fields=new FormData(form);
    const design={purchase:"fixed",quantity:Number(fields.get("quantity")),selections:Object.fromEntries(
      [...fields].filter(([name,value])=>name.startsWith("option:")&&value).map(([name,value])=>[name.slice(7),value]))};
    if(!form.elements.quantity.validity.valid){
      unit.textContent="—";
      message(status,"Enter a valid quantity.");
      return;
    }
    const choices=groups.flatMap(group=>group.choices.filter(choice=>choice.id===design.selections[group.id]));
    const subtotal=choices.reduce((amount,choice)=>amount+choice.extra*(choice.basis==="unit"?design.quantity:1),unitPrice*design.quantity);
    const unpriced=choices.filter(choice=>choice.quoteOnly||(choice.minimum&&choice.minimum>design.quantity));
    unit.textContent=bdt(Math.round(subtotal/design.quantity)/100);
    if(unpriced.length){
      status.textContent=`${t("Subtotal for priced options")}: ${bdt(subtotal/100)}. ${t("Ask us for a quote on the remaining options.")}`;
      requestAddon.hidden=false;
      requestAddon.onclick=()=>contact({...product,details:[
        `${t("Quantity")}: ${design.quantity}`,
        ...choices.map(choice=>choice.name)
      ].join("\n")},channels);
      return;
    }
    if(!form.checkValidity()){
      status.textContent=`${t("Subtotal for selected options")}: ${bdt(subtotal/100)}. ${t("Pick the remaining options to confirm your total.")}`;
      return;
    }
    timer=setTimeout(async()=>{
      try{
        const quote=await api("/api/product-estimate",{product:product.id,...design});
        if(revision!==current)return;
        quotedDesign=design;
        button.disabled=false;
        status.textContent=`${t("Total")}: ${bdt(quote.total)}`;
        unit.textContent=bdt(quote.perUnit);
      }catch(error){if(revision===current)message(status,error.message,true);}
    },150);
  }
  form.oninput=event=>{
    const input=event.target;
    if(input.type==="checkbox"&&input.checked){
      for(const other of form.querySelectorAll("input[type=checkbox]")){
        if(other!==input&&other.name===input.name)other.checked=false;
      }
    }
    update();
  };
  form.onsubmit=event=>{
    event.preventDefault();
    if(!quotedDesign)return;
    try{
      addDesign(product,quotedDesign);
      noticeOnPage("/cart","success","Added to your cart.");
      location.href=preserveLanguage("/cart");
    }catch(error){message(status,error.message,true);notify("rejected",error.message);}
  };
  update();
}
function productDiscoveryMarkup(data,product){
  const related=groupPolyBags(data.products.filter(item=>!item.catalogHidden&&item.id!==product.id),t)
    .filter(item=>!item.polyVariants?.some(variant=>variant.id===product.id))
    .sort((a,b)=>{
      const rank=item=>Number(item.category===product.category)*2+Number(Boolean(item.fixedPurchase)===Boolean(product.fixedPurchase));
      return rank(b)-rank(a);
    }).slice(0,3);
  const fixed=!!product.fixedPurchase;
  return `<section class="product-customization-banner" aria-labelledby="product-customization-title">
    <div><h2 id="product-customization-title">${t(fixed?"Need custom packaging?":"Customize this packaging")}</h2>
    <p>${t(fixed?"Choose finishes for this product or ask about a custom order.":"Open the Design Studio to choose your size, material and finishes.")}</p></div>
    <div class="actions"><a class="button btn btn-primary" href="${fixed?"#purchase-options":studioLink(product.id)}">${t(fixed?"See purchase options":"Open Design Studio")}</a>
    <button class="secondary" type="button" data-customization-contact>${t("Contact us")}</button></div>
    </section>
    ${related.length?`<section class="product-suggestions" aria-labelledby="product-suggestions-title">
      <h2 id="product-suggestions-title">${t("Suggested products")}</h2><div class="product-grid">
      ${related.map(item=>{
        const image=(item.polyVariants||[item]).map(variant=>productImages(data,variant)[0]).find(Boolean);
        const href=item.polyVariants?studioLink(item.id):productLink(item.id);
        return `<article class="product-tile"><a class="product-image-link" href="${href}" aria-label="${esc(item.name)}">
          ${catalogVisual(image,"","catalog-photo",'loading="lazy" decoding="async"',categoryIcon(item.category))}</a>
          <div class="product-copy"><h3><a href="${href}">${esc(item.name)}</a></h3><p>${esc(item.description)}</p>
          <div class="actions"><a class="button btn btn-outline-secondary" href="${href}">${t("View product")}</a></div></div></article>`;
      }).join("")}</div></section>`:""}`;
}

function brandingUploadMarkup({flat=false}={}){
  return `<div class="branding-upload" data-branding-upload>
    <div><strong>${t("Preview your branding")}</strong>
      <p>${t(flat?"Try your logo on a sample front panel.":"Add a logo to the front of the 3D preview.")}</p>
    </div>
    <label class="branding-file">${icon("image")} <span>${t("Upload logo")}</span>
      <input type="file" accept="image/png,image/jpeg,image/webp">
    </label>
    <button class="secondary" type="button" data-branding-remove hidden>${t("Remove artwork")}</button>
    <p class="status" role="status" data-branding-status></p>
    ${flat?`<div class="branding-panel" aria-label="${t("Sample front panel")}"><img alt="${t("Your logo")}" hidden></div>
      <p class="hint">${t("Artwork stays in this browser preview.")}</p>`:""}
  </div>`;
}

const brandingFields=[
  ["Business name",72],["Business phone",32],["Website",96],["Facebook page",64],
  ["Instagram",48],["TikTok",48],["Shop address",100],["Slogan",80],["Email",96]
];
function artworkBrandingMarkup(flat=false){
  return brandingUploadMarkup({flat})+(flat?"":`<details class="studio-branding-details">
    <summary>${icon("storefront")} ${t("Printed business details (optional)")}</summary>
    <div class="fields">${brandingFields.map(([label,max])=>
      `<label>${t(label)}<input data-brand-line maxlength="${max}"></label>`).join("")}</div>
    <button type="button" class="secondary" data-apply-brand>${icon("image")} ${t("Preview logo and text")}</button>
  </details>`);
}

async function composeBranding(logo,lines){
  const canvas=document.createElement("canvas");
  canvas.width=960;canvas.height=960;
  const context=canvas.getContext("2d");
  const lineHeight=64;
  const logoHeight=logo?320:0;
  const gap=logo&&lines.length?34:0;
  let y=(canvas.height-logoHeight-gap-lines.length*lineHeight)/2;
  if(logo){
    const url=URL.createObjectURL(logo);
    try{
      const image=new Image();
      image.src=url;
      await image.decode();
      const ratio=Math.min(740/image.naturalWidth,logoHeight/image.naturalHeight);
      const width=image.naturalWidth*ratio,height=image.naturalHeight*ratio;
      context.drawImage(image,(canvas.width-width)/2,y+(logoHeight-height)/2,width,height);
    }finally{URL.revokeObjectURL(url);}
    y+=logoHeight+gap;
  }
  context.textAlign="center";
  context.fillStyle="#202020";
  lines.forEach((line,index)=>{
    context.font=index===0?"700 55px sans-serif":"42px sans-serif";
    context.fillText(line,canvas.width/2,y+52,820);
    y+=lineHeight;
  });
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
  if(!blob)throw Error("The preview could not be prepared.");
  return new File([blob],"branding-preview.png",{type:"image/png"});
}

async function studioLogoStorage(mode,file){
  const database=await new Promise((resolve,reject)=>{
    const open=indexedDB.open("printx-branding",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("artwork");
    open.onsuccess=()=>resolve(open.result);
    open.onerror=()=>reject(open.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=database.transaction("artwork",mode==="read"?"readonly":"readwrite");
      const store=transaction.objectStore("artwork");
      const request=mode==="read"?store.get("front-logo"):file?store.put(file,"front-logo"):store.delete("front-logo");
      transaction.oncomplete=()=>resolve(request.result);
      transaction.onerror=transaction.onabort=()=>reject(transaction.error);
    });
  }finally{database.close();}
}

function mountBrandingUpload(host,form){
  const upload=(form||host).querySelector("[data-branding-upload]");
  if(!upload)return;
  const picker=upload.querySelector("input[type=file]");
  const status=upload.querySelector("[data-branding-status]");
  const remove=upload.querySelector("[data-branding-remove]");
  const front=form?.querySelector('[data-art-panel="front"]');
  if(front){
    const file=front.querySelector("[data-art-file]");
    const artworkStatus=front.querySelector("[data-art-status]");
    const removeFront=front.querySelector("[data-remove-art]");
    remove.onclick=()=>removeFront.click();
    let pending,logoFile,interacted=false,generated;
    const build=form.querySelector("[data-apply-brand]");
    new MutationObserver(()=>{
      status.textContent=artworkStatus.textContent;
      remove.hidden=removeFront.hidden;
      if(pending&&status.textContent===pending.name){
        logoFile=pending;
        studioLogoStorage("write",pending).catch(()=>{});
        pending=undefined;
      }
    }).observe(artworkStatus,{childList:true,characterData:true,subtree:true});
    function apply(logo,selectFront=false){
      const transfer=new DataTransfer();
      transfer.items.add(logo);
      if(selectFront){
        host.querySelector('[data-studio-view="model"]')?.click();
        form.querySelector('[data-art-face="front"]').click();
      }
      file.files=transfer.files;
      file.dispatchEvent(new Event("change",{bubbles:true}));
    }
    file.addEventListener("change",()=>{
      interacted=true;
      if(file.files[0]!==generated)delete form.dataset.brandingText;
    });
    build.onclick=async()=>{
      const lines=[...form.querySelectorAll("[data-brand-line]")].map(field=>field.value.trim()).filter(Boolean);
      const existing=file.files[0];
      const original=logoFile||(existing?.name!==generated?.name?existing:undefined);
      if(!original&&!lines.length){message(status,"Add a logo or enter business details first.",true);return;}
      build.disabled=true;
      try{
        generated=await composeBranding(original,lines);
        apply(generated,true);
        form.dataset.brandingText=lines.join(" · ");
      }catch(error){message(status,error.message,true);}
      finally{build.disabled=false;}
    };
    removeFront.addEventListener("click",()=>{
      interacted=true;
      pending=logoFile=generated=undefined;
      delete form.dataset.brandingText;
      studioLogoStorage("write").catch(()=>{});
    });
    picker.onchange=()=>{
      if(!picker.files.length)return;
      pending=picker.files[0];
      apply(pending,true);
      picker.value="";
    };
    studioLogoStorage("read").then(logo=>{
      if(logo&&!interacted&&upload.isConnected){logoFile=logo;apply(logo);}
    }).catch(()=>{});
    return;
  }
  const image=upload.querySelector(".branding-panel img");
  let currentUrl,revision=0;
  remove.onclick=()=>{
    revision++;
    if(currentUrl)URL.revokeObjectURL(currentUrl);
    currentUrl=undefined;
    image.removeAttribute("src");
    image.hidden=true;
    remove.hidden=true;
    message(status,"Artwork removed.");
    studioLogoStorage("write").catch(()=>{});
  };
  async function applyLogo(file,save){
    if(!file)return;
    const request=++revision;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10e6){
      message(status,"Choose PNG, JPG or WebP up to 10 MB.",true);
      return;
    }
    const url=URL.createObjectURL(file),decoded=new Image();
    decoded.src=url;
    try{
      await decoded.decode();
      if(decoded.naturalWidth>4096||decoded.naturalHeight>4096)throw Error();
      if(request!==revision)return;
      if(currentUrl)URL.revokeObjectURL(currentUrl);
      currentUrl=url;
      image.src=url;
      image.hidden=false;
      remove.hidden=false;
      message(status,file.name);
      if(save)studioLogoStorage("write",file).catch(()=>{});
    }catch{
      if(request===revision)message(status,"Use a readable image up to 4096 × 4096 pixels.",true);
    }finally{if(currentUrl!==url)URL.revokeObjectURL(url);}
  }
  picker.onchange=()=>{
    const file=picker.files[0];
    picker.value="";
    void applyLogo(file,true);
  };
  studioLogoStorage("read").then(logo=>{
    if(logo&&revision===0&&upload.isConnected)void applyLogo(logo,false);
  }).catch(()=>{});
}

async function productPage(){
  const data=await loadCatalog();
  const id=decodeURIComponent(location.pathname.split("/")[2]);
  const product=data.products.find(item=>item.id===id);
  main.classList.add("storefront");
  if(!product){
    main.innerHTML=header()+'<section class="product-page"><h1>Product unavailable</h1><a href="/shop" class="button btn btn-primary">Browse products</a></section>';
    return;
  }
  document.title=`${product.name} | Print X Packaging`;
  const images=productImages(data,product);
  const online=product.studio||(product.pricing?.enabled&&!product.pricing.fixed)||product.polyPricing||product.packaging?.some(variant=>variant.priced);
  main.innerHTML=header()+`<section class="product-page">
    <a class="back-link" href="/shop">All products</a>
    <div class="product-detail">
      <div class="product-detail-gallery">${catalogVisual(images[0],product.name,"detail-main-image",'fetchpriority="high"')}
      ${images.length>1?`<div class="detail-thumbs">${images.map((src,index)=>`<button type="button" aria-pressed="${index===0}" data-photo="${index}" aria-label="View photo ${index+1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>`:""}</div>
      <div class="product-detail-copy"><h1>${esc(product.name)}</h1><p>${esc(product.description)}</p>
        ${product.fixedPurchase?fixedPurchaseMarkup(product.fixedPurchase):catalogEstimateMarkup(product.customEstimate,t,bdt,language,true)}
        <div class="actions">${product.fixedPurchase?"":`<a class="button btn btn-primary" href="${studioLink(product.id)}">Customize this product</a>`}<button class="secondary" type="button" data-detail-contact>Contact us</button><button class="secondary" type="button" data-wishlist aria-label="Add to wishlist" title="Add to wishlist">${icon("heart")}</button></div><p class="status" role="status" data-wishlist-status></p>
        ${product.fixedPurchase?"":`<p class="hint">${online?"Choose your specifications and quantity to see an estimate.":"Send your specifications and quantity for a custom quote."}</p>`}
      </div>
      ${customizationProductInformation(product,t,data.options,studioLink)}${productInformation(product,language)}
    </div>
    ${product.fixedPurchase?brandingUploadMarkup({flat:true}):""}
    ${productDiscoveryMarkup(data,product)}
  </section>`;
  if(product.fixedPurchase){
    bindFixedPurchase(product,data.contact);
    mountBrandingUpload(main);
  }
  main.querySelector("[data-customization-contact]").onclick=()=>contact(product,data.contact);
  main.querySelector("[data-detail-contact]").onclick=()=>contact(product,data.contact);
  main.querySelector("[data-wishlist]").onclick=async()=>{
    try{
      const {customer}=await api("/api/customer/session");
      if(!customer){location.href=preserveLanguage("/login");return;}
      await api("/api/customer/wishlist",{product:product.id});
      message(main.querySelector("[data-wishlist-status]"),"Added to your wishlist.");
      notify("success","Added to your wishlist.");
    }catch(error){message(main.querySelector("[data-wishlist-status]"),error.message,true);notify("rejected",error.message);}
  };
  const thumbnails=[...main.querySelectorAll("[data-photo]")];
  for(const thumbnail of thumbnails)thumbnail.onclick=()=>{
    const index=Number(thumbnail.dataset.photo);
    main.querySelector(".detail-main-image").src=images[index];
    for(const other of thumbnails)other.setAttribute("aria-pressed",String(other===thumbnail));
  };
}
function studioReferencePhotos(data,product){
  const images=productImages(data,product);
  if(!images.length)return {before:"",after:"",mount(){}};
  return {
    before:`<div class="studio-picks mb-3" role="group" aria-label="${t("Preview type")}">
       <button type="button" class="secondary" data-studio-view="model" aria-pressed="true">${t("3D preview")}</button>
       <button type="button" class="secondary" data-studio-view="photos" aria-pressed="false">${t("Product photos")}</button>
       </div><div data-studio-model>`,
    after:`</div><div data-studio-reference hidden>
      <img class="studio-reference-photo" src="${esc(images[0])}" alt="${esc(product.name)}" loading="lazy" decoding="async">
      ${images.length>1?`<div class="detail-thumbs studio-reference-thumbs">${images.map((src,index)=>`<button type="button" data-reference-photo="${index}" aria-pressed="${index===0}" aria-label="${t("View photo")} ${index+1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>`:""}
      </div>`,
    mount(host){
      const buttons=[...host.querySelectorAll("[data-studio-view]")];
      const preview=host.querySelector("[data-studio-model]"),gallery=host.querySelector("[data-studio-reference]");
      for(const button of buttons)button.onclick=()=>{
        const show=button.dataset.studioView==="photos";
        preview.hidden=show;
        gallery.hidden=!show;
        for(const tab of buttons)tab.setAttribute("aria-pressed",String(tab===button));
      };
      const image=gallery.querySelector(".studio-reference-photo");
      const thumbs=[...gallery.querySelectorAll("[data-reference-photo]")];
      for(const thumb of thumbs)thumb.onclick=()=>{
        image.src=images[Number(thumb.dataset.referencePhoto)];
        for(const option of thumbs)option.setAttribute("aria-pressed",String(option===thumb));
      };
    }
  };
}
function studioSteps(controls){
  const groups=[...controls.querySelectorAll(".studio-group")],steps=[...controls.querySelectorAll("[data-step]")];
  const form=controls.querySelector("form");
  const nav=document.createElement("div");
  nav.className="studio-step-nav";
  nav.innerHTML=`<button type="button" class="secondary" data-step-back>${t("Back")}</button><button type="button" data-step-next></button>`;
  form.append(nav);
  const back=nav.querySelector("[data-step-back]"),next=nav.querySelector("[data-step-next]");
  let active=0;
  function select(index,focus=false){
    active=index;
    for(const [step,group] of groups.entries()){
      group.hidden=step!==index;
      steps[step].setAttribute("aria-pressed",String(step===index));
    }
    back.hidden=index===0;
    next.hidden=index===groups.length-1;
    if(!next.hidden)next.textContent=t("Continue");
    if(focus)steps[index].focus();
  }
  steps.forEach((button,index)=>button.onclick=()=>select(index));
  back.onclick=()=>select(active-1,true);
  next.onclick=()=>{
    const invalid=[...groups[active].querySelectorAll("input,select,textarea")]
      .find(field=>field.willValidate&&!field.validity.valid);
    if(invalid){invalid.reportValidity();return;}
    select(active+1,true);
  };
  controls.addEventListener("invalid",event=>{
    const group=event.target.closest(".studio-group");
    if(group&&group.hidden)select(groups.indexOf(group));
  },true);
  select(0);
}

function studioEstimateMarkup({value=t("Calculating…"),unit,unitLabel="Price per piece",detail,preliminary,approximate}={}){
  return `<div class="quote-summary"><div><span>${t(approximate?"Approximate total":preliminary?"Preliminary subtotal":"Estimated total")}</span><strong>${esc(value)}</strong></div>
    ${unit===undefined?"":`<div><span>${t(unitLabel)}</span><strong>${esc(bdt(unit))}</strong></div>`}</div>
    ${detail?`<p>${esc(detail)}</p>`:""}`;
}

const approximatePricingDetail="Approximate size-based price. Paper, printing and production costs are confirmed in your quote.";
const preliminaryPricingDetail="Die, cutting, liner, assembly, pasting and labour are pending confirmation.";
function startingStudioEstimate(product){
  const estimate=product.customEstimate;
  return estimate?{
    value:bdt(estimate.total),unit:estimate.unit,preliminary:estimate.preliminary,approximate:estimate.approximate,
    detail:estimate.preliminary?t(estimate.approximate?approximatePricingDetail:preliminaryPricingDetail):[t("Standard configuration"),estimateQuantity(estimate.quantity)].join(" · ")
  }:undefined;
}

function estimateQuantity(quantity){
  return Number.isFinite(quantity)&&quantity>0?`${quantity.toLocaleString(language==="bn"?"bn-BD":"en-BD")} ${t("pcs")}`:"";
}

function studioDrawer(controls){
  const sheet=main.querySelector("#studio-sheet"),home=controls.parentElement;
  const trigger=main.querySelector("#open-studio-controls");
  const phone=matchMedia("(max-width: 760px), (max-width: 950px) and (max-height: 520px) and (pointer: coarse)");
  const preview=main.querySelector(".studio-canvas .model-stage,.studio-canvas .preview");
  const peek=sheet.querySelector(".studio-live-peek");
  const placeholder=document.createElement("div");
  placeholder.hidden=true;
  placeholder.setAttribute("aria-hidden","true");
  preview?.before(placeholder);
  function restorePreview(){
    if(!preview||peek.hidden)return;
    placeholder.after(preview);
    placeholder.hidden=true;
    peek.hidden=true;
  }
  function arrange(){
    if(phone.matches)sheet.querySelector(".studio-sheet-content").append(controls);
    else{
      if(sheet.open)sheet.close();
      restorePreview();
      home.prepend(controls);
    }
  }
  phone.addEventListener("change",arrange);
  arrange();
  trigger.onclick=()=>{
    if(sheet.open)return;
    if(preview){
      placeholder.style.height=preview.getBoundingClientRect().height+"px";
      placeholder.hidden=false;
      peek.hidden=false;
      peek.append(preview);
    }
    sheet.showModal();
    trigger.setAttribute("aria-expanded","true");
  };
  const header=main.querySelector(".header");
  const estimate=main.querySelector(".studio-estimate-bar");
  if(header&&estimate&&"ResizeObserver" in window){
    const observer=new ResizeObserver(()=>{
      main.style.setProperty("--estimate-header-height",header.offsetHeight+"px");
      main.style.setProperty("--estimate-panel-height",estimate.offsetHeight+"px");
    });
    observer.observe(header);
    observer.observe(estimate);
  }
  sheet.addEventListener("close",()=>{
    restorePreview();
    trigger.setAttribute("aria-expanded","false");
    if(phone.matches)trigger.focus();
  });
  sheet.addEventListener("click",event=>{if(event.target===sheet)sheet.close();});
  main.querySelector("#close-studio-controls").onclick=()=>sheet.close();
  main.querySelector("#done-studio-controls").onclick=()=>sheet.close();
}

function syncCompactEstimate(text,unit,preliminary=false,approximate=false){
  for(const label of main.querySelectorAll("[data-compact-total-label]"))label.textContent=t(approximate?"Approximate total":preliminary?"Preliminary subtotal":"Estimated total");
  for(const total of main.querySelectorAll("#mobile-quote,#sheet-quote"))total.textContent=t(text);
  for(const item of main.querySelectorAll("[data-compact-unit]")){
    item.hidden=unit===undefined;
    item.querySelector("strong").textContent=unit===undefined?"":bdt(unit);
  }
}

function studioDrawerMarkup(title,initial){
  const estimate=typeof initial==="string"?{value:t(initial)}:initial;
  const compact=id=>`<div class="studio-compact-estimate" role="status">
    <div><span data-compact-total-label>${t(estimate.approximate?"Approximate total":estimate.preliminary?"Preliminary subtotal":"Estimated total")}</span><strong id="${id}">${esc(estimate.value)}</strong></div>
    <div data-compact-unit ${estimate.unit===undefined?"hidden":""}><span>${t("Price per piece")}</span><strong>${estimate.unit===undefined?"":esc(bdt(estimate.unit))}</strong></div>
  </div>`;
  return `<div class="mobile-studio-bar">${compact("mobile-quote")}
    <button type="button" id="open-studio-controls" aria-haspopup="dialog" aria-controls="studio-sheet" aria-expanded="false">${icon("sliders")} ${t("Customize")}</button></div>
    <dialog id="studio-sheet" class="studio-sheet" aria-labelledby="studio-sheet-title"><div class="studio-sheet-header"><h2 id="studio-sheet-title">${title}</h2>
    <button type="button" id="close-studio-controls" class="secondary" aria-label="${t("Close customization")}">✕</button></div>
    <div class="studio-live-peek" hidden></div><div class="studio-sheet-content"></div><div class="studio-sheet-footer">${compact("sheet-quote")}
    <button type="button" id="done-studio-controls">${t("Back to preview")}</button></div></dialog>`;
}

async function mountProductConfig(form,product,channels,model,polyScene){
  const poly=product.polyPricing;
  const groups=poly||product.pricing?.fixed?[]:product.customization?.groups||[];
  const online=()=>poly || (model?.insidePrint()?model.variant().priced&&model.variant().insidePrintPriced:
    model?.variant().priced||(!model?.variant().quoteOnly&&product.pricing?.enabled===true&&!product.pricing.fixed));
  const quote=main.querySelector("[data-config-quote]"),primary=main.querySelector("[data-config-submit]");
  const showSummary=syncCompactEstimate;
  const status=form.closest(".studio-config").querySelector(".draft-state");
  const autosave=await designDraft(product.id,text=>message(status,text));
  const saved=autosave.initial;
  if(saved)for(const item of form.elements){
    const value=saved[item.name];
    if(["hasReceiptPocket","insidePrint"].includes(item.name))item.checked=value==="on";
    else if(typeof value==="string"&&(item.type!=="select-one"||[...item.options].some(option=>option.value===value)))item.value=value;
  }
  for(const [group,choice] of Object.entries(product.customEstimate?.selections||{})){
    const field=form.elements.namedItem("option:"+group);
    if(field&&!field.value)field.value=choice;
  }
  const measurement=form.elements.measurement;
  let unit=measurement?.value||"in";
  const formatDimension=new Intl.NumberFormat(language==="bn"?"bn-BD":"en-BD",{maximumFractionDigits:6}).format;
  const formatDimensions=(width,length,unit)=>`${formatDimension(width)} × ${formatDimension(length)} ${t(unit)}`;
  const requestedConstruction=new URLSearchParams(location.search).get("construction");
  if(model){
    const variant=requestedConstruction||(!saved&&product.customEstimate?.variant);
    if(variant||saved)model.restore(variant?{...saved,variant,boxType:undefined}:saved);
  }
  const dimensionFields=[...form.querySelectorAll("[data-preview-dimension]")];
  function syncMeasurement(){
    const ratio=unit==="cm"?2.54:1;
    for(const input of dimensionFields){
      input.min=Number(input.dataset.previewDimension)*ratio;
      input.max=100*ratio;
    }
    form.querySelectorAll("[data-preview-unit]").forEach(label=>{label.textContent=unit;});
  }
  syncMeasurement();
  if(poly){
    const ratio=unit==="cm"?2.54:1;
    for(const [name,size] of [["width",10],["length",13]]){
      const input=form.elements.namedItem(name);
      if(!input.validity.valid)input.value=Number((size*ratio).toFixed(6));
    }
    if(!form.elements.colors.validity.valid)form.elements.colors.value="0";
  }
  if(model){
    const inks=form.elements.modelColors;
    if(inks&&!inks.validity.valid)inks.value="0";
  }
  polyScene?.refresh();
  const pocketFields=form.querySelector("[data-receipt-pocket]");
  function syncPocket(){
    if(!pocketFields)return;
    pocketFields.hidden=pocketFields.disabled=!form.elements.hasReceiptPocket.checked;
    const limit=unit==="cm"?254:100;
    form.elements.pocketWidth.max=form.elements.width.value||limit;
    form.elements.pocketLength.max=form.elements.namedItem("length").value||limit;
  }
  let revision=0,timer,estimate;
  const getDesign=()=>{
    const fields=new FormData(form);
    const notes=[...(model?.details()||polyScene?.notes()||[]),form.dataset.brandingText,fields.get("brief")].filter(Boolean).join("\n").slice(0,1000);
    return {quantity:Number(fields.get("quantity")),brief:notes,
      ...(poly?{width:previewInches(form.elements.width),length:previewInches(form.elements.namedItem("length")),
        thickness:Number(fields.get("thickness")),colors:totalInkCount(fields.get("color"),Number(fields.get("colors"))),
        baseColor:fields.get("color"),artworkColors:Number(fields.get("colors"))}:{}),
      ...(fields.has("hasReceiptPocket")?{receiptPocket:{width:previewInches(form.elements.pocketWidth),length:previewInches(form.elements.pocketLength)}}:{}),
      ...(model?.variant().priced?{variant:model.variant().id,finishes:model.finishes(),boxType:model.boxType(),insidePrint:model.insidePrint(),...model.production()}:{}),
      selections:Object.fromEntries(groups.flatMap(group=>{const value=fields.get("option:"+group.id);return value?[[group.id,value]]:[];}))};
  };
  function update(initial=false,adjustMinimum=false){
    clearTimeout(timer);
    const variant=model?.variant();
    const finishMinimums=model?.finishes().map(finish=>variant.finishes?.[finish]||0)||[];
    const minimum=poly?.minimum??Math.max(
      variant?.minimum??1,
      !variant?.priced&&product.pricing?.enabled?product.pricing.minimum:1,
      variant||product.pricing?.enabled?1:600,
      ...finishMinimums
    );
    const previousMinimum=Number(form.elements.quantity.min);
    form.elements.quantity.min=minimum;
    if(adjustMinimum&&minimum>previousMinimum&&form.elements.quantity.validity.rangeUnderflow){
      form.elements.quantity.value=minimum;
    }else if(initial&&!form.elements.quantity.validity.valid){
      form.elements.quantity.value=Math.max(minimum,product.customEstimate?.quantity??minimum);
    }
    form.querySelector("[data-order-minimum]").textContent=`${t("Minimum order")}: ${minimum.toLocaleString(language==="bn"?"bn-BD":"en-BD")} ${t("pcs")}`;
    const revisionNow=++revision;
    estimate=undefined;
    const priced=online();
    const valid=[...form.elements].every(field=>!field.willValidate||field.validity.valid);
    primary.disabled=priced||!valid;
    primary.textContent=t(priced?"Place order":"Request a quote");
    main.querySelector("#product-contact").hidden=!priced;
    for(const button of form.querySelectorAll("[data-config-quantity]")){
      const isMinimum=button.dataset.configQuantity==="minimum";
      const quantity=isMinimum?minimum:Number(button.dataset.configQuantity);
      if(isMinimum)button.textContent=minimum.toLocaleString(language==="bn"?"bn-BD":"en-BD");
      button.hidden=!isMinimum&&quantity<=minimum;
      button.setAttribute("aria-pressed",String(quantity===form.elements.quantity.valueAsNumber));
    }
    if(!priced){
      quote.innerHTML=studioEstimateMarkup({value:t("Quote required"),detail:t(model?.insidePrint()&&variant?.priced?"Inside printing needs a separate quote.":"This configuration needs a custom quote.")});
      showSummary("Request a quote");
      return;
    }
    if(!valid){
      quote.innerHTML=studioEstimateMarkup({value:t("Choose options"),detail:form.elements.quantity.validity.rangeUnderflow?
        `${t("Minimum order")}: ${minimum.toLocaleString(language==="bn"?"bn-BD":"en-BD")} ${t("pcs")}`:
        t("Choose options to see your price.")});
      showSummary("Choose options");
      return;
    }
    if(!initial||!product.customEstimate){
      quote.innerHTML=studioEstimateMarkup();
      showSummary("Calculating…");
    }
    timer=setTimeout(async()=>{
      try{
        const result=await api("/api/product-estimate",{product:product.id,...getDesign()});
        if(revisionNow!==revision)return;
        estimate=result;
        showSummary(bdt(result.total),result.perUnit,result.preliminary,result.approximate);
        if(result.preliminary)primary.textContent=t("Request a quote");
        const design=getDesign();
        const dimensions=poly?`${formatDimensions(
          form.elements.width.valueAsNumber,form.elements.namedItem("length").valueAsNumber,unit
        )} · ${formatDimension(design.thickness)} mm`:"";
        quote.innerHTML=studioEstimateMarkup({value:bdt(result.total),unit:result.perUnit,preliminary:result.preliminary,approximate:result.approximate,detail:result.preliminary?t(result.approximate?approximatePricingDetail:preliminaryPricingDetail):[estimateQuantity(design.quantity),dimensions].filter(Boolean).join(" · ")});
        primary.disabled=false;
      }catch(error){if(revisionNow===revision){quote.innerHTML=studioEstimateMarkup({value:t("Unavailable"),detail:t(error.message)});showSummary("Unavailable");}}
    },220);
  }
  form.oninput=event=>{
    if(event.target===measurement&&measurement.value!==unit){
      const ratio=measurement.value==="cm"?2.54:1/2.54;
      for(const input of dimensionFields)if(input.value!==""&&Number.isFinite(input.valueAsNumber))
        input.value=Number((input.valueAsNumber*ratio).toFixed(6));
      unit=measurement.value;
      syncMeasurement();
    }
    if(event.target.type==="file")return;
    syncPocket();
    polyScene?.refresh();
    model?.refresh();
    update(false,event.target.name==="variant"||event.target.name?.startsWith("model-"));
    autosave.save(Object.fromEntries([...new FormData(form)].filter(([,value])=>typeof value==="string")));
  };
  for(const button of form.querySelectorAll("[data-config-quantity]")){
    button.onclick=()=>{
      form.elements.quantity.value=button.dataset.configQuantity==="minimum"?form.elements.quantity.min:button.dataset.configQuantity;
      form.elements.quantity.dispatchEvent(new Event("input",{bubbles:true}));
    };
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const design=getDesign();
    const options=groups.flatMap(group=>{
      const item=group.choices.find(choice=>choice.id===design.selections[group.id]);
      return item?[group.name+": "+item.name]:[];
    });
    const polySpecs=poly?[`Dimensions: ${formatDimensions(design.width,design.length,"in")}`,`Thickness: ${design.thickness} mm`,`Print colors: ${design.colors}`]:[];
    if(design.receiptPocket)polySpecs.push(`Receipt pocket: ${formatDimensions(design.receiptPocket.width,design.receiptPocket.length,"in")}, ${poly.receiptPocket.thickness} mm`);
    const details=[`Quantity: ${design.quantity}`,...polySpecs,...options,design.brief].filter(Boolean).join("\n");
    if(!online())contact({name:product.name,details},channels);
    else if(estimate?.preliminary)contact({name:product.name,details:details+`\n${t("Preliminary subtotal")}: ${bdt(estimate.total)}`},channels);
    else if(estimate)showOrder(product,design,Math.round(estimate.total*100),channels,details+`\nEstimate: ${bdt(estimate.total)}`);
  };
  if(saved)message(status,"Draft restored");
  syncPocket();
  if(pocketFields&&!pocketFields.disabled&&[form.elements.pocketWidth,form.elements.pocketLength].some(input=>!input.validity.valid)){
    form.elements.hasReceiptPocket.checked=false;
    syncPocket();
    polyScene?.refresh();
  }
  update(true);
}
function showOrder(product,design,expectedSubtotal,channels,details){
  const dialogue=popup("Place your custom order",`<p>${design.quantity} units · ${bdt(expectedSubtotal/100)}</p><p>Staff will confirm specifications and delivery before production.</p><form><label>Name<input name="name" autocomplete="name" maxlength="120" required></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Phone<input name="phone" type="tel" autocomplete="tel" maxlength="24"></label><div class="actions">
    <button type="submit"><span>${t("Submit order")}</span>${icon("orders")}</button>
    <button type="button" class="secondary" data-cart-add><span>${t("Add to cart")}</span>${icon("cartPlus")}</button>
    <button type="button" class="secondary" data-contact><span>${t("Contact us")}</span>${icon("phone")}</button>
  </div><p class="status" role="status"></p></form>`,"custom-order-dialog");
  let key,payload,completed=false,contacting=false,submitting=false;
  dialogue.addEventListener("close",()=>{
    if(!completed&&!contacting&&!submitting)notify("cancelled","No order was submitted.");
  });
  dialogue.querySelector("[data-cart-add]").onclick=()=>{
    try{
      addDesign(product,design);
      completed=true;
      noticeOnPage("/cart","success","Added to your cart.");
      location.href=preserveLanguage("/cart");
    }catch(error){message(dialogue.querySelector(".status"),error.message,true);notify("rejected",error.message);}
  };
  const form=dialogue.querySelector("form");
  form.querySelector("[data-contact]").onclick=()=>{contacting=true;dialogue.close();contact({name:product.name,details},channels);};
  form.onsubmit=async event=>{
    event.preventDefault();
    const next={...Object.fromEntries(new FormData(form)),product:product.id,design,expectedSubtotal};
    if(JSON.stringify(next)!==payload){payload=JSON.stringify(next);key=crypto.randomUUID();}
    const button=form.querySelector('button[type="submit"]'),status=form.querySelector(".status");
    if(button.disabled)return;
    button.disabled=submitting=true;message(status,"Submitting…");
    try{
      const {id}=await api("/api/design-orders",next,key);
      completed=true;
      rememberOrder(id,product.name);
      notify("success","Your order was submitted.");
      form.replaceWith(Object.assign(document.createElement("p"),{textContent:language==="bn"?`অর্ডার পেয়েছি। আপনার রেফারেন্স ${id}।`:`Order received. Your reference is ${id}.`}));
    }catch(error){message(status,error.message,true);notify("rejected",error.message);button.disabled=submitting=false;}
  };
}
async function studio(){
  main.classList.add("design-studio");
  const data=await loadCatalog();
  const {options,contact:channels}=data;
  const requested=new URLSearchParams(location.search).get("product");
  const products=data.products.filter(item=>!item.fixedPurchase&&(!item.catalogHidden||item.id===requested));
  const ready=data.products.find(item=>item.id===requested&&item.fixedPurchase);
  if(ready){
    location.replace(productLink(ready.id));
    return;
  }
  const product=products.find(item=>item.id===requested)||products.find(item=>item.id==="shopping-bag"&&item.studio)||products[0];
  const startingEstimate=product&&startingStudioEstimate(product);
  const choices=groupPolyBags(products,t);
  const selected=choices.find(item=>item.id===product?.id||item.polyVariants?.includes(product));
  const picker=`<label class="studio-product-picker">${t("Product type")}<select class="form-select" id="studio-product">${choices.map(item=>`<option value="${esc(item.id)}"${item===selected?" selected":""}>${esc(item.name)}</option>`).join("")}</select></label>`;
  const polyPicker=selected?.polyVariants?.length>1?`<div class="fields"><label>${t("Poly bag style")}
    <select class="form-select" id="studio-poly-style">${selected.polyVariants.map(item=>`<option value="${esc(item.id)}"${item===product?" selected":""}>${esc(item.name)}</option>`).join("")}</select></label></div>`:"";
  function bindPicker(){
    for(const field of main.querySelectorAll("#studio-product,#studio-poly-style")){
      field.onchange=()=>{location.href=preserveLanguage(studioLink(field.value));};
    }
  }
  if(!product){
    main.innerHTML=header()+'<section class="shell"><h1>Design Studio</h1><p>No product types are available yet.</p></section>';
    return;
  }
  if(product.id!=="shopping-bag"||!product.studio){
    const photo=productImages(data,product)[0];
    const poly=product.polyPricing;
    const groups=poly||product.pricing?.fixed?[]:product.customization?.groups||[];
    const model=product.packaging?.length?packagingPreview(product.packaging,esc):null;
    const references=model||poly?studioReferencePhotos(data,product):null;
    const online=!!poly||product.packaging?.[0]?.priced||(product.pricing?.enabled===true&&!product.pricing.fixed);
    const minimum=product.customEstimate?.quantity??poly?.minimum??product.packaging?.[0]?.minimum??(product.pricing?.enabled?product.pricing.minimum:600);
    main.innerHTML=header()+`<section class="shell"><header class="studio-title"><div><h1>${esc(product.name)} ${t("Studio")}</h1><p>${esc(product.description)}</p></div>${picker}</header>
      <section class="studio-purchase studio-estimate-bar"><div class="quote" data-config-quote role="status">${studioEstimateMarkup(startingEstimate)}</div>
        <div class="actions">
          <button class="secondary" data-config-submit form="product-config" type="submit" disabled>${online?t("Place order"):t("Request a quote")}</button>
          <button class="secondary" type="button" id="product-contact">${t("Contact us")}</button></div></section>
      <div class="studio studio-product-workbench">
      <article class="panel studio-canvas" id="product-preview">${references?.before||""}${model?.viewer||(poly?polyPreview():catalogVisual(photo,product.name,"studio-product-photo"))}${references?.after||""}</article>
      <div class="studio-workbench-side"><section class="panel studio-config" id="studio-controls"><h2>${t("Configure your packaging")}</h2>
        <p class="draft-state" role="status"></p><form id="product-config">
        <div class="studio-steps" role="group" aria-label="${t("Configure your packaging")}">
          <button type="button" class="secondary" data-step="0">${icon("ruler")} ${t("Size")}</button>
          <button type="button" class="secondary" data-step="1">${icon("layers")} ${t("Materials")}</button>
          <button type="button" class="secondary" data-step="2">${icon("image")} ${t(model||poly?"Artwork":"Details")}</button>
        </div>
        <section class="studio-group"><h3>${t("Size and quantity")}</h3>
        ${polyPicker}
        ${poly||model?`<div class="fields"><label>${t("Measurement unit")}<select class="form-select" name="measurement"><option value="in">${t("Inches")}</option><option value="cm">${t("Centimeters")}</option></select></label></div>`:""}
        ${model?.sizeFields||""}
        ${poly?`<div class="fields">
          <label><span>${t("Width")} (<span data-preview-unit>in</span>)</span><input data-preview-dimension=".01" name="width" type="number" min=".01" max="100" step="any" value="10" required></label>
          <label><span>${t("Length")} (<span data-preview-unit>in</span>)</span><input data-preview-dimension=".01" name="length" type="number" min=".01" max="100" step="any" value="13" required></label>
        </div>`:""}
        <div class="fields"><label>Quantity<input name="quantity" type="number" min="${minimum}" max="1000000" step="1" value="${minimum}" aria-describedby="studio-order-minimum" required></label></div>
        <p class="hint studio-order-minimum" id="studio-order-minimum" data-order-minimum></p>
        <div class="studio-picks mt-2" role="group" aria-label="${t("Quick quantities")}"><button type="button" class="secondary" data-config-quantity="minimum"></button>${(poly?[5000,10000]:[1000,2000,3000]).map(count=>`<button type="button" class="secondary" data-config-quantity="${count}">${count.toLocaleString()}</button>`).join("")}</div>
        </section>
        <section class="studio-group" hidden><h3>${t("Materials and finishes")}</h3>
        ${model?.materialFields||""}
        ${poly?`<div class="fields">
          <label>${t("Thickness")} (mm)<select name="thickness" class="form-select" required>${poly.thicknesses.map(value=>`<option value="${value}">${value} mm</option>`).join("")}</select></label>
        </div>`:""}
        ${poly?.receiptPocket?`<div class="my-3">
          <label class="finish-option"><input name="hasReceiptPocket" type="checkbox"> ${t("Add receipt pocket")} · ${poly.receiptPocket.thickness} mm</label>
          <fieldset class="mt-2" data-receipt-pocket hidden disabled><legend class="fs-6">${t("Receipt pocket size")}</legend>
            <div class="fields"><label><span>${t("Pocket width")} (<span data-preview-unit>in</span>)</span><input data-preview-dimension=".01" name="pocketWidth" type="number" min=".01" max="100" step="any" required></label>
              <label><span>${t("Pocket length")} (<span data-preview-unit>in</span>)</span><input data-preview-dimension=".01" name="pocketLength" type="number" min=".01" max="100" step="any" required></label></div>
          </fieldset>
        </div>`:""}
        <div class="fields">${groups.map(group=>`<label>${esc(group.name)}<select class="form-select" name="option:${esc(group.id)}" ${group.required?"required":""}><option value="">${group.required?"Choose an option":"None"}</option>${group.choices.map(choice=>`<option value="${esc(choice.id)}">${esc(choice.name)}</option>`).join("")}</select></label>`).join("")}</div>
        </section>
        <section class="studio-group" hidden><h3>${t(model||poly?"Artwork and preview":"Details")}</h3>
          ${artworkBrandingMarkup(!model&&!poly)}
          ${model||poly?previewArtworkMarkup(t,poly?previewFaces.slice(0,2):model?.artworkFaces||previewFaces,model?.inkField||`<label>${t("Artwork ink colors")}<input name="colors" type="number" min="0" max="32" step="1" value="0" required></label>`):""}
          <label>${t("Additional requirements")}<textarea name="brief" maxlength="750" rows="4"></textarea></label>
        </section>
      </form></section></div></div></section>
      ${studioDrawerMarkup(t("Configure your packaging"),startingEstimate||(online?"Choose options":"Request a quote"))}`;
    bindPicker();
    const form=document.querySelector("#product-config");
    const controls=form.closest(".studio-config");
    const preview=document.querySelector("#product-preview");
    studioSteps(controls);
    studioDrawer(controls);
    const controller=model?mountPackagingPreview(form,preview,product.packaging,options.artwork,t,product.id):null;
    const polyScene=poly?mountPolyPreview(form,preview,product,options.artwork,t):null;
    references?.mount(preview);
    await mountProductConfig(form,product,channels,controller,polyScene);
    mountBrandingUpload(preview,form);
    document.querySelector("#product-contact").onclick=()=>{
      const details=[...(controller?.details()||polyScene?.notes()||[]),form.dataset.brandingText,form.elements.brief.value].filter(Boolean).join("\n");
      contact({name:product.name,details},channels);
    };
    return;
  }
  const references=studioReferencePhotos(data,product);
  const bagMinimum=options.bagMinimum??600;
  const artworkFaces=[["front","Front",0],["back","Back",180],["right","Right side",270],["left","Left side",90]];
  const select=(name,label,items)=>`<label>${label}<select class="form-select" name="${name}">${items.map((item,i)=>`<option value="${i}">${esc(item)}</option>`).join("")}</select></label>`;
  main.innerHTML=header()+`<section class="shell"><header class="studio-title"><div><h1>${esc(product.name)} ${t("Studio")}</h1><p>Set your dimensions, choose a finish, and preview your artwork.</p></div>${picker}</header>
  <section class="studio-purchase studio-estimate-bar"><div class="quote" id="quote" role="status">${studioEstimateMarkup(startingEstimate)}</div>
    <div class="actions">
    <button class="secondary" id="place-order" disabled>${t("Place order")}</button>
    <button class="secondary" id="studio-contact" disabled>${t("Contact us")}</button></div></section>
  <div class="studio studio-bag-workbench">
  <div class="panel studio-canvas">${references.before}<p class="studio-orbit-hint">${t("Drag to rotate the model")}</p><div class="preview" data-bag-loading aria-busy="true" tabindex="0" role="group" aria-label="Shopping bag preview. Use left and right arrow keys to rotate."><p class="bag-loading-status" role="status">Loading 3D preview…</p><div class="preview-angle" aria-hidden="true">337°</div><div class="preview-dimensions" aria-hidden="true"></div><div class="bag-shadow"></div><div class="bag"><div class="bag-base"></div><div class="bag-interior"></div><div class="face front"><span class="handle"></span><img class="art" data-art-preview="front" alt="" hidden></div><div class="face back"><span class="handle"></span><img class="art" data-art-preview="back" alt="" hidden></div><div class="face side"><img class="art" data-art-preview="right" alt="" hidden></div><div class="face side left"><img class="art" data-art-preview="left" alt="" hidden></div></div></div>
  <div class="viewer-toolbar"><div class="viewer-views" aria-label="Bag views"><button type="button" class="secondary" data-view="337">Angled</button><button type="button" class="secondary" data-view="0">Front</button><button type="button" class="secondary" data-view="90">Left</button><button type="button" class="secondary" data-view="270">Right</button><button type="button" class="secondary" data-view="180">Back</button></div><button type="button" class="secondary" id="spin-bag" aria-pressed="false">${icon("orbit")} Play 360°</button></div>
  <details class="viewer-settings"><summary>${t("View controls")}</summary><div class="viewer-settings-body">
    <div class="studio-scenes" role="group" aria-label="${t("Preview background")}">
      <button type="button" class="secondary" data-scene="light" aria-pressed="true">Light</button>
      <button type="button" class="secondary" data-scene="dark" aria-pressed="false">Dark</button>
    </div>
    <label class="viewer-slider" for="bag-rotation">Rotation<input form="studio" id="bag-rotation" type="range" name="rotation" min="0" max="360" value="337"></label>
    <div class="studio-camera"><label>Elevation<input type="range" id="studio-elevation" min="-80" max="80" value="25"></label><label>Zoom<input type="range" id="studio-zoom" min="75" max="140" value="100"></label><button type="button" class="secondary" id="reset-view">Reset view</button></div>
    <p class="hint preview-hint">Drag the bag or use the arrow keys to rotate it.</p>
  </div></details>
  ${references.after}</div>
  <div class="studio-workbench-side"><section class="panel studio-config" id="studio-controls"><h2>Configure your bag</h2><p class="draft-state" id="draft-state" role="status"></p><form id="studio">
  <div class="studio-steps" role="group" aria-label="Customize your bag">
    <button type="button" class="secondary" data-step="0" aria-pressed="true">${icon("ruler")} Size</button>
    <button type="button" class="secondary" data-step="1" aria-pressed="false">${icon("layers")} Materials</button>
    <button type="button" class="secondary" data-step="2" aria-pressed="false">${icon("image")} Artwork</button>
  </div>
  <section class="studio-group"><h3>Size and quantity</h3>
  <fieldset class="studio-unit"><legend>Measurement unit</legend><label><input type="radio" name="measurement" value="in" checked> Inches</label><label><input type="radio" name="measurement" value="cm"> Centimeters</label></fieldset>
  <div class="fields">
  ${[["h","Height",10],["w","Width",8],["f","Fold",3]].map(([key,label,value])=>`<label><span>${label} (<span data-unit>in</span>)</span><input type="number" name="${key}" required min=".01" max="100" step="any" value="${value}"></label>`).join("")}
  <label>Bag quantity<input type="number" name="quantity" required min="${bagMinimum}" max="1000000" step="1" value="${Math.max(bagMinimum,1000)}" aria-describedby="bag-order-minimum"></label>
  </div><p class="hint studio-order-minimum" id="bag-order-minimum">${t("Minimum order")}: ${bagMinimum.toLocaleString(language==="bn"?"bn-BD":"en-BD")} ${t("pcs")}</p>
  <div class="studio-picks" role="group" aria-label="Quick quantities">${[...new Set([bagMinimum,1000,2000])].filter(count=>count>=bagMinimum).map(count=>`<button type="button" class="secondary" data-quantity="${count}" aria-pressed="${count===1000}">${count.toLocaleString("en-BD")}</button>`).join("")}</div></section>
  <section class="studio-group"><h3>Paper and finish</h3><div class="fields">${select("paper","Paper",options.papers.map(x=>x.name))}${select("handle","Rope handle",options.handles)}
  <label>Lamination<select class="form-select" name="lamination" aria-describedby="lamination-help"><option value="none">None</option><option value="glossy">Glossy</option><option value="matte">Matte</option></select></label><p id="lamination-help" class="hint studio-field-help" hidden>Choose Swedish or Art Paper to add lamination.</p></div><div class="studio-picks studio-finishes">
  ${[["foil","Foil print"],["uv","Spot UV"],["autolock","Autolock"],...options.extras.flatMap((row,i)=>row.active?[[`extra:${i}`,row.name]]:[])].map(([name,label])=>`<label class="finish-option"><input type="checkbox" name="${esc(name)}">${esc(label)}</label>`).join("")}
  </div></section><section class="studio-group"><h3>Artwork and preview</h3>${artworkBrandingMarkup()}<div class="fields">  <label>Base color<input type="color" name="color" value="#ffffff"></label>
  <div class="paper-swatches" role="group" aria-label="Base color">${[["#ffffff","White"],["#d9aa80","Kraft"],["#f3eee4","Cream"],["#9d2334","Red"],["#29252a","Charcoal"]].map(([color,name])=>`<button type="button" data-color="${color}" aria-pressed="${color==="#ffffff"}"><span aria-hidden="true" style="--swatch:${color}"></span>${name}</button>`).join("")}</div>
  </div>
  <div class="fields"><label>Artwork ink colors<input type="number" name="colors" required min="0" max="32" step="1" value="0" aria-describedby="artwork-color-status"></label></div>
  <div class="artwork-faces" role="group" aria-label="Artwork face">
    ${artworkFaces.map(([key,label])=>`<button type="button" class="secondary" data-art-face="${key}" aria-pressed="${key==="front"}">${label}</button>`).join("")}
  </div>
  ${artworkFaces.map(([key,label])=>`<section class="artwork-face" data-art-panel="${key}" ${key==="front"?"":"hidden"}>
    <label class="studio-art-upload">${label} artwork<input type="file" data-art-file accept="image/jpeg,image/png,image/webp"></label>
    <details class="studio-art-placement" hidden><summary>Position and scale</summary><div class="fields">
      <label>Artwork size<input name="art-${key}" type="range" min="15" max="95" value="60"></label>
      <label>Horizontal position<input name="artX-${key}" type="range" min="-20" max="20" value="0"></label>
      <label>Vertical position<input name="artY-${key}" type="range" min="-20" max="20" value="0"></label>
    </div></details>
    <button type="button" class="secondary" data-remove-art hidden>Remove artwork</button>
    <p class="status" role="status" data-art-status></p>
  </section>`).join("")}
  <p class="hint">Artwork stays in this browser preview.</p>
  <p class="hint">White uses no ink. Choose a base color, then upload artwork or enter its color count.</p>
  <p class="status" role="status" id="artwork-color-status"></p>
  </section></form></section></div></div></section>
  ${studioDrawerMarkup(t("Customize your bag"),startingEstimate||"Calculating…")}`;
  bindPicker();
  references.mount(main.querySelector(".studio-bag-workbench>.studio-canvas"));
  const form=document.querySelector("#studio"), bag=document.querySelector(".bag"), quote=document.querySelector("#quote");
  const controls=document.querySelector("#studio-controls");
  const showMobileQuote=syncCompactEstimate;
  studioSteps(controls);
  studioDrawer(controls);

  let timer, sequence=0, details, orderDesign, orderTotal, currentQuoteKey;
  const artwork=new Map(),artworkRequests=new Map(),pendingArtwork=new Set();
  let refreshBagRender;
  const artworkColorStatus=form.querySelector("#artwork-color-status");
  let manualColors=form.elements.colors.value;
  const dimensionBadge=main.querySelector(".preview-dimensions");
  const enquiry=document.querySelector("#studio-contact");
  enquiry.onclick=()=>contact({name:"Shopping Bag",details},channels);
  const orderButton=document.querySelector("#place-order");
  orderButton.onclick=()=>showOrder(product,orderDesign,orderTotal,channels,details);

  const swatches=[...form.querySelectorAll("[data-color]")];
  for(const button of swatches)button.onclick=()=>{
    form.elements.color.value=button.dataset.color;
    updateArtworkColors();saveOptions();
  };
  const quantities=[...form.querySelectorAll("[data-quantity]")];
  const laminationHelp=form.querySelector("#lamination-help");
  for(const button of quantities)button.onclick=()=>{
    form.elements.quantity.value=button.dataset.quantity;
    update();saveOptions();
  };

  const dimensionNames=["h","w","f"];
  const inches=Object.fromEntries(dimensionNames.map(name=>[name,form.elements[name].valueAsNumber]));
  let unit="in";
  const scaleFor=value=>value==="cm"?2.54:1;
  form.addEventListener("change",event=>{
    if(event.target.name!=="measurement")return;
    unit=event.target.value;
    const ratio=scaleFor(unit);
    for(const name of dimensionNames){
      const field=form.elements[name];
      field.min=String(Number((.01*ratio).toFixed(4)));
      field.max=String(100*ratio);
      field.value=Number.isFinite(inches[name])?String(Number((inches[name]*ratio).toFixed(4))):"";
    }
    form.querySelectorAll("[data-unit]").forEach(label=>label.textContent=t(unit));
    update();saveOptions();
  });

  function update(){
    const f=new FormData(form), value=Object.fromEntries(f);
    const price={
      ...inches,
      ...Object.fromEntries(["quantity","paper","handle"].map(key=>[key,Number(value[key])])),
      colors:totalInkCount(value.color,Number(value.colors)),baseColor:value.color,artworkColors:Number(value.colors)
    };
    for(const button of quantities)button.setAttribute("aria-pressed",String(Number(button.dataset.quantity)===price.quantity));
    const scale=190/Math.max(1,price.h,price.w);
    for(const [variable,target] of [["h","h"],["w","w"],["f","f"]])bag.style.setProperty("--"+variable,Math.max(12,Math.min(260,price[target]*scale))+"px");
    bag.style.setProperty("--paper",value.color);
    bag.dataset.handle=String(price.handle);
    for(const button of swatches)button.setAttribute("aria-pressed",String(button.dataset.color===value.color));
    for(const [key] of artworkFaces){
      const image=bag.querySelector(`[data-art-preview="${key}"]`);
      image.style.setProperty("--art",value[`art-${key}`]);
      image.style.setProperty("--art-x",`${value[`artX-${key}`]}%`);
      image.style.setProperty("--art-y",`${value[`artY-${key}`]}%`);
    }
    form.elements.lamination.disabled=!options.papers[price.paper]?.lamination;
    if(form.elements.lamination.disabled)form.elements.lamination.value="none";
    laminationHelp.hidden=!form.elements.lamination.disabled;
    bag.dataset.finish=form.elements.lamination.value;
    refreshBagRender?.();
    Object.assign(price,{lamination:form.elements.lamination.value,foil:f.has("foil"),uv:f.has("uv"),autolock:f.has("autolock"),extras:[...f.keys()].filter(k=>k.startsWith("extra:")).map(k=>Number(k.slice(6)))});
    const quoteKey=JSON.stringify(price);
    const dimensions=()=>dimensionNames.map(name=>form.elements[name].value).join(" × ")+" "+unit;
    dimensionBadge.textContent=dimensionNames.every(name=>form.elements[name].validity.valid)?dimensions():"";
    if(Number.isFinite(price.h)&&Number.isFinite(price.w)&&Number.isFinite(price.f)&&details){
      details=details.replace(/^[^\n]+ \(height × width × fold\)/,dimensions()+" (height × width × fold)");
    }
    if(quoteKey===currentQuoteKey)return;
    const showLoading=currentQuoteKey!==undefined||!startingEstimate;
    currentQuoteKey=quoteKey;
    clearTimeout(timer);
    const request=++sequence;
    orderButton.disabled=true;
    enquiry.disabled=false;
    details=`Requested quantity: ${price.quantity||"To confirm"}`;
    if(showLoading){
      showMobileQuote("Updating…");
      quote.innerHTML=studioEstimateMarkup();
    }
    form.elements.colors.max=32-baseInkCount(value.color);
    const dimensionFields=["h","w","f","quantity","colors"];
    const invalid=dimensionFields.map(key=>form.elements[key]).find(input=>!input.validity.valid);
    if(invalid){
      showMobileQuote("Check options");
      quote.innerHTML=studioEstimateMarkup({value:t("Check options"),detail:invalid.closest("label").textContent.trim()+": "+invalid.validationMessage});
      return;
    }
    timer=setTimeout(async()=>{
      try{
        const result=await api("/api/estimate",price);
        if(request!==sequence)return;
        details=[
          `${dimensions()} (height × width × fold)`,
          `${price.quantity} bags, ${price.colors} print colors`,`Base color: ${price.baseColor}`,
          options.papers[price.paper].name,options.handles[price.handle],`Lamination: ${price.lamination}`,
          ...[[price.foil,"Foil"],[price.uv,"Spot UV"],[price.autolock,"Autolock"]].flatMap(([selected,name])=>selected?[name]:[]),
          ...price.extras.map(index=>options.extras[index].name),
          form.dataset.brandingText,
          `Estimated total: ${bdt(result.total)}`
        ].filter(Boolean).join("\n");
        orderDesign={...price,brief:form.dataset.brandingText};orderTotal=Math.round(result.total*100);
        showMobileQuote(bdt(result.total),result.perBag);
        enquiry.disabled=false;orderButton.disabled=pendingArtwork.size>0;
        quote.innerHTML=studioEstimateMarkup({value:bdt(result.total),unit:result.perBag,
          detail:[estimateQuantity(price.quantity),dimensions(),options.papers[price.paper].name].filter(Boolean).join(" · ")});
        localize(quote);
      }catch(error){
        if(request!==sequence)return;
        showMobileQuote("Unavailable");
        quote.innerHTML=studioEstimateMarkup({value:t("Unavailable"),detail:t(error.message.includes("exceeds the available machine sizes")?"This bag is too large for online pricing. Try smaller dimensions or contact us for a quote.":error.message)});
        const retry=document.createElement("button");
        retry.type="button";retry.className="secondary";retry.textContent=t("Recalculate");
        retry.onclick=()=>{currentQuoteKey=undefined;update();};
        quote.append(" ",retry);
      }
    },220);
  }
  form.addEventListener("input",event=>{
    const {name,valueAsNumber}=event.target;
    if(name==="rotation"||name==="measurement"||event.target.type==="file")return;
    if(name==="color"){updateArtworkColors();saveOptions();return;}
    if(name==="colors"){
      manualColors=form.elements.colors.value;
      artworkColorStatus.textContent=`${t("Base ink")}: ${baseInkCount(form.elements.color.value)} · ${t("Artwork inks")}: ${manualColors || 0}`;
    }
    if(dimensionNames.includes(name))inches[name]=valueAsNumber/scaleFor(unit);
    update();saveOptions();
  });
  form.addEventListener("submit",event=>event.preventDefault());
  function updateArtworkColors(){
    if(options.artwork?.automaticColors){
      const count=estimateInkColors([...artwork.values()].map(item=>item.histogram),options.artwork,form.elements.color.value);
      form.elements.colors.value=artwork.size?String(count):manualColors;
    }
    artworkColorStatus.textContent=`${t("Base ink")}: ${baseInkCount(form.elements.color.value)} · ${t("Artwork inks")}: ${form.elements.colors.value || 0}`;
    currentQuoteKey=undefined;
    update();
  }
  for(const [key,,angle] of artworkFaces){
    const panel=form.querySelector(`[data-art-panel="${key}"]`);
    const button=form.querySelector(`[data-art-face="${key}"]`);
    const input=panel.querySelector("[data-art-file]"),remove=panel.querySelector("[data-remove-art]");
    const status=panel.querySelector("[data-art-status]"),image=bag.querySelector(`[data-art-preview="${key}"]`);
    button.onclick=()=>{
      for(const tab of form.querySelectorAll("[data-art-face]"))tab.setAttribute("aria-pressed",String(tab===button));
      for(const section of form.querySelectorAll("[data-art-panel]"))section.hidden=section!==panel;
      stopSpin();face(angle);
    };
    remove.onclick=()=>{
      artworkRequests.delete(key);
      pendingArtwork.delete(key);
      if(artwork.has(key))URL.revokeObjectURL(artwork.get(key).url);
      artwork.delete(key);
      input.value="";
      image.hidden=true;
      image.removeAttribute("src");
      remove.hidden=true;
      panel.querySelector(".studio-art-placement").hidden=true;
      message(status,"Artwork removed.");
      updateArtworkColors();
    };
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file)return;
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10e6){
        input.value="";
        message(status,"Choose PNG, JPG or WebP up to 10 MB.",true);
        return;
      }
      const request=Symbol(key);
      artworkRequests.set(key,request);
      pendingArtwork.add(key);
      orderButton.disabled=true;
      const url=URL.createObjectURL(file),decoded=new Image();
      decoded.src=url;
      try{
        await decoded.decode();
        if(decoded.naturalWidth>4096||decoded.naturalHeight>4096)throw Error();
        if(artworkRequests.get(key)!==request){URL.revokeObjectURL(url);return;}
        const histogram=options.artwork?.automaticColors?sampleArtwork(decoded):new Map();
        if(artwork.has(key))URL.revokeObjectURL(artwork.get(key).url);
        artwork.set(key,{url,histogram,image:decoded});
        image.src=url;
        image.hidden=false;
        remove.hidden=false;
        panel.querySelector(".studio-art-placement").hidden=false;
        message(status,file.name);
      }catch{
        URL.revokeObjectURL(url);
        if(artworkRequests.get(key)===request){
          input.value="";
          message(status,"Use a readable image up to 4096 × 4096 pixels.",true);
        }
      }finally{
        if(artworkRequests.get(key)===request){
          pendingArtwork.delete(key);
          updateArtworkColors();
        }
      }
    };
  }
  const preview=bag.closest(".preview"), rotation=document.querySelector("#bag-rotation");
  const elevation=document.querySelector("#studio-elevation");
  const angleDisplay=preview.querySelector(".preview-angle"), spin=document.querySelector("#spin-bag");
  const sceneButtons=main.querySelectorAll("[data-scene]");
  for(const button of sceneButtons)button.onclick=()=>{
    preview.dataset.scene=button.dataset.scene;
    refreshBagRender?.();
    for(const scene of sceneButtons)scene.setAttribute("aria-pressed",String(scene===button));
  };
  const views=[...document.querySelectorAll("[data-view]")];
  const normalize=degrees=>((degrees%360)+360)%360;
  let drag,angle=-23,frame,lastTime,pitch=.43;
  function rotate(next,immediate=false){
    angle=next;
    const degrees=Math.round(normalize(angle))%360;
    preview.classList.toggle("camera-moving",immediate);
    bag.style.setProperty("--ry",angle+"deg");
    bag.style.setProperty("--rx",(-pitch*180/Math.PI)+"deg");
    elevation.value=Math.round(pitch*180/Math.PI);
    rotation.value=degrees;
    rotation.setAttribute("aria-valuetext",degrees+" degrees");
    angleDisplay.textContent=degrees+"°";
    refreshBagRender?.();
    for(const view of views)view.setAttribute("aria-pressed",String(Number(view.dataset.view)===degrees));
  }
  const face=next=>rotate(angle+normalize(next-angle+180)-180);
  function stopSpin(){
    if(frame!==undefined)cancelAnimationFrame(frame);
    frame=undefined;lastTime=undefined;
    spin.setAttribute("aria-pressed","false");
    spin.innerHTML=icon("orbit")+esc(t("Play 360°"));
    preview.classList.remove("camera-moving");
  }
  function animate(time){
    if(lastTime!==undefined)rotate(angle+Math.min(150,time-lastTime)*.06,true);
    lastTime=time;
    frame=requestAnimationFrame(animate);
  }
  spin.onclick=()=>{
    if(frame!==undefined){stopSpin();return;}
    spin.setAttribute("aria-pressed","true");
    spin.textContent=t("Pause rotation");
    frame=requestAnimationFrame(animate);
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stopSpin();});
  rotation.oninput=()=>{
    const target=Number(rotation.value);
    stopSpin();face(target);
    if(target===360)rotation.value="360";
  };
  preview.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(event.key))return;
    event.preventDefault();
    stopSpin();
    if(event.key==="ArrowUp"||event.key==="ArrowDown"){
      elevation.value=elevation.valueAsNumber+(event.key==="ArrowUp"?8:-8);
      elevation.oninput();
    }else face(event.key==="Home"?337:angle+(event.key==="ArrowRight"?15:-15));
  });
  preview.addEventListener("pointerdown",event=>{
    if(event.button!==0)return;
    stopSpin();
    drag={x:event.clientX,y:event.clientY,start:angle,pitch};
    preview.setPointerCapture(event.pointerId);
    preview.classList.add("dragging");
  });
  preview.addEventListener("pointermove",event=>{
    if(!drag)return;
    if(event.pointerType==="mouse")pitch=Math.max(-1.39,Math.min(1.39,drag.pitch+(event.clientY-drag.y)*.008));
    rotate(drag.start+(event.clientX-drag.x)*.75,true);
  });
  for(const name of ["lostpointercapture","pointercancel"])preview.addEventListener(name,()=>{
    drag=undefined;preview.classList.remove("dragging","camera-moving");
  });
  for(const button of views)button.onclick=()=>{stopSpin();pitch=.43;face(Number(button.dataset.view));};
  elevation.oninput=()=>{stopSpin();pitch=elevation.valueAsNumber*Math.PI/180;rotate(angle);};
  const zoom=document.querySelector("#studio-zoom");
  zoom.oninput=()=>{
    bag.style.scale=String(Number(zoom.value)/100);
    refreshBagRender?.();
  };
  function previewReady(){
    delete preview.dataset.bagLoading;
    preview.removeAttribute("aria-busy");
  }
  import("./studio-renderer.js?v=5").then(({createProductRenderer,shoppingBagParts})=>{
    if(!preview.isConnected)return;
    const render=createProductRenderer(preview,()=>{refreshBagRender=undefined;previewReady();});
    if(!render){previewReady();return;}
    refreshBagRender=()=>{
      const color=bag.style.getPropertyValue("--paper")||"#d9aa80";
      const dimensions=Object.fromEntries(dimensionNames.map(name=>[name,
        Number.isFinite(inches[name])&&inches[name]>0?inches[name]:({h:10,w:8,f:3}[name])
      ]));
      const viewArtwork={face(key){
        const image=artwork.get(key)?.image;
        if(!image)return null;
        return {image,size:Number(form.elements["art-"+key].value)/100,
          x:Number(form.elements["artX-"+key].value)/100,y:Number(form.elements["artY-"+key].value)/100};
      }};
      render({
        parts:shoppingBagParts(dimensions,color,Number(form.elements.handle.value)),
        angle,zoom:Number(zoom.value)/100,pitch,artwork:viewArtwork,film:form.elements.lamination.value==="glossy",
        dark:preview.dataset.scene==="dark"
      });
      if(preview.dataset.modelRenderer==="webgl")previewReady();
    };
    if("ResizeObserver" in window)new ResizeObserver(()=>refreshBagRender?.()).observe(preview);
    refreshBagRender();
  }).catch(previewReady);
  document.querySelector("#reset-view").onclick=()=>{
    stopSpin();pitch=.43;face(337);zoom.value="100";zoom.oninput();
  };
  const draftStatus=document.querySelector("#draft-state");
  let autosave;
  function saveOptions(){
    if(!autosave)return;
    const draft={};
    for(const [key,value] of new FormData(form))if(typeof value==="string"&&key!=="rotation")draft[key]=value;
    draft.paperName=options.papers[Number(form.elements.paper.value)]?.name||"";
    draft.handleName=options.handles[Number(form.elements.handle.value)]||"";
    autosave.save(draft);
  }
  rotate(angle);
  update();
  autosave=await designDraft(product.id,text=>message(draftStatus,text));
  const initial=autosave.initial;
  if(initial){
    const savedUnit=initial.measurement==="cm"?"cm":"in";
    const nextUnit=form.querySelector(`[name=measurement][value="${savedUnit}"]`);
    nextUnit.checked=true;
    const saving=autosave;autosave=undefined;
    nextUnit.dispatchEvent(new Event("change",{bubbles:true}));
    for(const control of form.elements){
      const {name,type}=control;
      if(!name||["measurement","rotation","artwork"].includes(name))continue;
      if(type==="checkbox")control.checked=Object.hasOwn(initial,name);
      else if(typeof initial[name]==="string"&&(type!=="select-one"||[...control.options].some(option=>option.value===initial[name])))control.value=initial[name];
    }
    const savedPaper=options.papers.findIndex(paper=>paper.name===initial.paperName);
    const savedHandle=options.handles.findIndex(handle=>handle===initial.handleName);
    if(initial.paperName)form.elements.paper.value=String(Math.max(0,savedPaper));
    if(initial.handleName)form.elements.handle.value=String(Math.max(0,savedHandle));
    for(const [name,size] of [["h",10],["w",8],["f",3]]){
      const field=form.elements[name];
      if(!field.validity.valid)field.value=Number((size*scaleFor(unit)).toFixed(6));
      inches[name]=field.valueAsNumber/scaleFor(unit);
    }
    if(!form.elements.quantity.validity.valid)form.elements.quantity.value=Math.max(bagMinimum,1000);
    if(!form.elements.colors.validity.valid)form.elements.colors.value="0";
    manualColors=form.elements.colors.value;
    autosave=saving;
    update();
    message(draftStatus,"Draft restored");
  }

  mountBrandingUpload(main.querySelector(".studio-canvas"),form);
}

try{
  if(location.pathname==="/admin"){
    const {openAdmin}=await import("./admin.js?v=62");
    await openAdmin({main,esc,bdt,total,header,api:staffAction,message,popup,confirmAction,notify});
  }
  else if(location.pathname==="/studio")await studio();
  else if(["/account","/login","/register","/verify-email"].includes(location.pathname))await accountPage();
  else if(["/forgot-password","/reset-password"].includes(location.pathname)){
    await loadCatalog().catch(()=>null);
    passwordPage({main,header,api,message,preserveLanguage});
  }
  else if(location.pathname.startsWith("/account/"))await customerPortal({main,header,api,esc,bdt,message,loadCatalog,studioLink,preserveLanguage,productLink});
  else if(checkoutPaths.has(location.pathname)){
    const [{checkoutPage}]=await Promise.all([
      import("./checkout.js?v=5"),loadCatalog().catch(()=>null)
    ]);
    await checkoutPage({main,header,api,esc,bdt,message,preserveLanguage,rememberOrder,notify,noticeOnPage});
  }
  else if(main.hasAttribute("data-information-page")){
    const contactButton=main.querySelector("[data-page-contact]");
    if(contactButton){
      const data=await loadCatalog();
      contactButton.onclick=()=>contact({name:"Print X Packaging"},data.contact);
    }
  }
  else if(location.pathname.startsWith("/products/"))await productPage();
  else await catalog();
}catch(error){
  console.error("Print X page could not initialize.",error);
  if(main.querySelector(".product-grid,.product-detail")){
    const status=document.createElement("p");
    status.className="shell status error";
    status.setAttribute("role","status");
    status.textContent=t("Some interactive features didn’t load. Refresh to try again.");
    main.querySelector(".catalog-section,.product-page").before(status);
  }else main.innerHTML=header()+`<div class="shell panel" role="alert">${esc(error.message)}</div>`;
} finally{
  if(location.pathname!=="/admin"&&!main.querySelector(".site-footer")){
    main.insertAdjacentHTML("beforeend",footerMarkup(currentContact,language,storefrontLogo,currentPolicies));
  }
  localize(main);
  preservePageLinks(main);
  const locale=main.querySelector(".footer-bottom .locale-link");
  if(locale)locale.href=languageLink();
  for(const button of main.querySelectorAll("[data-cookie-preferences]"))button.addEventListener("click",preferenceDialog);
  const mobileMenu=main.querySelector(".mobile-menu-dialog");
  if(mobileMenu){
    const trigger=main.querySelector(".mobile-menu-toggle");
    const phone=matchMedia("(max-width: 760px)");
    trigger.onclick=()=>{
      if(mobileMenu.open)return;
      mobileMenu.showModal();
      trigger.setAttribute("aria-expanded","true");
    };
    mobileMenu.querySelector(".mobile-menu-close").onclick=()=>mobileMenu.close();
    mobileMenu.addEventListener("keydown",event=>{
      if(event.key!=="Escape"||event.defaultPrevented)return;
      event.preventDefault();
      mobileMenu.close();
    });
    for(const link of mobileMenu.querySelectorAll("nav a")){
      if(new URL(link.href).pathname===location.pathname)link.setAttribute("aria-current","page");
    }
    mobileMenu.addEventListener("close",()=>{
      trigger.setAttribute("aria-expanded","false");
      if(phone.matches)trigger.focus();
    });
    phone.addEventListener("change",()=>{if(!phone.matches&&mobileMenu.open)mobileMenu.close();});
  }
  installSearchSuggestions();
  initializeSelectMenus(document.body);
  restoreNotice();
}

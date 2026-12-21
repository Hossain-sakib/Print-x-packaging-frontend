import { icon } from "./icons.js?v=1";
import { cookiePreference, localeRecord, translate } from "./language.js?v=6";
import { footerMarkup } from "./footer.js?v=4";

const main=document.querySelector("#main");
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const bdt=value=>new Intl.NumberFormat(language==="bn"?"bn-BD":"en-BD",{style:"currency",currency:"BDT",currencyDisplay:"narrowSymbol"}).format(value);
const total=row=>row.subtotal+row.delivery-row.discount;
let storefrontLogo="";
const language=location.pathname==="/admin"?"en":document.documentElement.lang;
const t=text=>translate(text,language);
let currentContact={};
function localize(root){
  if(language!=="bn")return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode,text=node.nodeValue,key=text.trim();
    const label=key.endsWith(" ↗")?key.slice(0,-2):key;
    const translated=t(label);
    if(label!==translated)node.nodeValue=text.replace(label,translated);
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
const customerBar=()=>`<aside class="customer-bar" aria-label="${t("Language")}"><a class="locale-link" href="${esc(languageLink())}" lang="${language==="bn"?"en":"bn"}">${icon("globe")} ${language==="bn"?"English":"বাংলা"}</a><button type="button" data-account>${icon("person")} My Account</button><button type="button" data-top-contact>${icon("mail")} Contact</button><button type="button" class="cookie-link" data-cookie-preferences>${icon("sliders")} Cookie preferences</button></aside>`;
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
    dialog.close();
  };
  dialog.querySelector("[data-save-preferences]").onclick=()=>save(dialog.querySelector("[name=remember-language]").checked);
  dialog.querySelector("[data-essential-only]").onclick=()=>save(false);
}
const catalogNavigation=()=>`<a href="/shop">${icon("box")} Products</a><a class="studio-nav" href="/studio">${icon("sliders")} Design Studio</a>`;
const header=(staff=false)=>`${location.pathname==="/admin"?"":customerBar()}<header class="header"><a class="brand" href="/"><img src="${esc(storefrontLogo||"/brand-logo-128.webp")}"${storefrontLogo?"":' srcset="/brand-logo-128.webp 1x, /brand-logo-256.webp 2x"'} width="480" height="218" alt="Print X Packaging"></a><nav>${staff?'<button class="secondary" id="logout">Sign out</button>':catalogNavigation()}</nav></header>`;
async function api(url,data,key){
  const response=await fetch(url,data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json",...(key?{"Idempotency-Key":key}:{})},body:JSON.stringify(data)});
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
  return {
    ...data,
    site:{...data.site,...localeRecord(data.site,language,["headline","intro","catalogTitle","catalogIntro"])},
    products:data.products.map(product=>({...product,...localeRecord(product,language,["name","description"])})),
    banners:data.banners.map(banner=>({...banner,...localeRecord(banner,language,["title","message"])}))
  };
}
function message(el,text,error=false){el.textContent=t(text);el.classList.toggle("error",error);}
function popup(title,content,extra=""){
  const d=document.createElement("dialog"); d.className=extra;
  d.innerHTML=`<button class="secondary close" type="button" aria-label="Close">${icon("close")}</button><h2>${esc(title)}</h2>${content}`;
  document.body.append(d);
  d.querySelector(".close").onclick=()=>d.close();
  d.addEventListener("close",()=>d.remove());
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
    ["Instagram","instagram",/^https:\/\/(www\.)?instagram\.com\//i.test(c.instagram)?c.instagram:""],
    ["Email","mail",/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)?`mailto:${c.email}?subject=${encodeURIComponent(product.name)}&body=${encodeURIComponent(text)}`:""]
  ].filter(([,,url])=>url);
  popup("Contact us",`<p>${esc(product.name)}</p>${c.address?`<address class="contact-location"><strong>${icon("pin")} Address</strong><p>${esc(c.address)}</p></address>`:""}${options.length?`<div class="contact-grid">${options.map(([label,symbol,url])=>`<a class="button secondary" href="${esc(url)}"${url.startsWith("https:")?' target="_blank" rel="noopener noreferrer"':""}>${icon(symbol)}${label}</a>`).join("")}</div>`:'<p>Contact options have not been configured yet.</p>'}`);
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
function account(){
  const orders=storedOrders();
  popup("My Account",`<p>${orders.length?"Order references saved on this device.":"No order references are saved on this device yet."}</p>${orders.length?`<ul class="account-orders">${orders.map(order=>`<li><strong>${esc(order.product)}</strong><code>${esc(order.id)}</code></li>`).join("")}</ul>`:""}<a class="button secondary" href="/shop">Browse products</a>`);
}
const productPhotos={
  "shopping-bag":"/product-1.webp","magnetic-box":"/product-2.webp","mailer-box":"/product-3.webp",
  "folding-carton":"/product-4.webp","food-box":"/product-5.webp","labels":"/product-6.webp","tissue-paper":"/product-7.webp"
};
const studioLink=id=>"/studio?product="+encodeURIComponent(id);
const productLink=id=>"/products/"+encodeURIComponent(id);
const productImages=(data,product)=>data.portfolio.filter(post=>post.product===product.id).flatMap(post=>post.images.map(id=>"/api/portfolio-media/"+id));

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
    if(!paused&&!frame.matches(":hover,:focus-within")&&!document.hidden)timer=setInterval(()=>show(index+1),7000);
  };
  function show(next,transition=true){
    list.classList.toggle("banner-transition",transition);
    index=(next+slides.length)%slides.length;
    const slide=slides[index];
    list.innerHTML=`<div class="banner-copy"><h1>${esc(slide.title)}</h1><p>${esc(slide.message)}</p><div class="actions"><a class="button" href="${esc(slide.href)}">${esc(slide.action)} ${icon("external")}</a>${index===0?'<a class="button secondary" href="/studio">Start a design</a>':""}</div></div><img src="${esc(slide.image)}"${slide.image==="/edition.webp"?' srcset="/edition-640.webp 640w, /edition-960.webp 960w, /edition.webp 1440w" sizes="(max-width: 760px) 100vw, 53vw"':""} alt="" fetchpriority="${index===0?"high":"auto"}">`;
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

function packagingHighlights(products){
  const useCases=[
    ["shopping-bag","Retail and events","Give customers a carry bag with your own artwork, handle and finish.","bags"],
    ["mailer-box","Online orders","Explore corrugated packaging for delivery and branded unboxing.","truck"],
    ["magnetic-box","Gifts and presentation","Give gift sets, samples and special releases a sturdy presentation box.","gift"]
  ];
  const visible=useCases.filter(([id])=>products.some(product=>product.id===id));
  if(!visible.length)return "";
  return `<section class="packaging-highlights"><div class="guide-heading"><h2>Packaging for the way you sell</h2><p>Start with what you’re packing and how it will reach your customer.</p></div><div class="highlight-grid">${visible.map(([id,title,copy,glyph])=>`<article><div class="highlight-content">${icon(glyph)}<h3>${title}</h3><p>${copy}</p><a class="button secondary" href="${productLink(id)}">View product ↗</a></div><img src="${productPhotos[id]}" alt="" loading="lazy" decoding="async"></article>`).join("")}</div></section>`;
}
function buyingGuide(){
  return `<section class="buying-guide" id="how-to-order"><div class="guide-heading"><h2>From idea to order</h2><p>Start with a product, then choose how much you want to specify online.</p></div><ol>
    <li><strong>Choose your packaging</strong><p>Compare bags, boxes, cartons and printed finishing touches. Open a product to see its photos and options.</p></li>
    <li><strong>Make it yours</strong><p>Set your size, quantity and finishes. In the Shopping Bag Studio, you can preview your artwork and see a live estimate.</p></li>
    <li><strong>Confirm the details</strong><p>Submit your order or send us your brief. We’ll confirm artwork, production and delivery with you.</p></li>
  </ol></section>
  <section class="buying-faq" id="before-you-order"><div><h2>Before you order</h2><p>A few details to help you plan your packaging.</p></div><div>
    <details><summary>What should I include in a quote request?</summary><p>Tell us the product type, dimensions, quantity, print colors, preferred finish, and when you need it. Include your artwork if it’s ready.</p></details>
    <details><summary>Which shopping bag papers can be laminated?</summary><p>Swedish and Art Paper support glossy or matte lamination. The Studio shows what’s available for the paper you choose.</p></details>
    <details><summary>Can I order a product without an online price?</summary><p>Yes. Open its product page and send us your specifications and quantity for a quote.</p></details>
    <details><summary>Does the artwork preview send my file?</summary><p>The preview stays in your browser. We’ll confirm how to share the production file after you submit your order or enquiry.</p></details>
  </div></section>`;
}
async function catalog(){
  const data=await loadCatalog();
  const home=location.pathname==="/";
  main.classList.add("storefront");
  const slides=[
    {title:data.site.headline,message:data.site.intro,image:data.site.heroImage,href:"#products",action:"Explore products"},
    {title:"Design your shopping bag.",message:"Choose the size, paper and finishes. Preview your artwork and get an estimate in BDT.",image:"/product-1.webp",href:"/studio",action:"Open Design Studio"},
    {title:"Make the unboxing yours.",message:"Find a packaging style for your product and tell us what you need.",image:"/product-2.webp",href:"#products",action:"Discover packaging"},
    ...data.banners.map(b=>({title:b.title,message:[b.message,b.code].filter(Boolean).join(" · "),image:"/hero.webp",href:"#products",action:"Browse products"}))
  ];
  main.innerHTML=header()+`
  ${home?`<section class="banner-slider" aria-label="Packaging highlights" aria-roledescription="carousel" tabindex="0"><div class="banner-content"></div><div class="banner-controls"><button type="button" data-prev aria-label="Previous banner">${icon("left")}</button><div class="banner-dots">${slides.map((slide,i)=>`<button type="button" data-slide="${i}" aria-label="${esc(slide.title)}"></button>`).join("")}</div><button type="button" data-next aria-label="Next banner">${icon("arrow")}</button><button type="button" data-pause data-action="pause" aria-label="Pause banners"></button></div></section>`:""}
  <section class="catalog-section" id="products">
    <div class="catalog-heading"><div><${home?"h2":"h1"}>${esc(data.site.catalogTitle)}</${home?"h2":"h1"}><p>${esc(data.site.catalogIntro)}</p></div><label class="catalog-search"><span>Find a product</span><span class="catalog-search-input">${icon("search")}<input type="search" id="catalog-search" placeholder="Search packaging"></span></label></div>
    <div class="product-grid">${data.products.map(product=>{
      const photo=productImages(data,product)[0]||productPhotos[product.id]||"/hero.webp";
      return `<article class="product-tile" data-reveal><a class="product-image-link" href="${productLink(product.id)}" aria-label="View ${esc(product.name)}"><img src="${esc(photo)}" alt="" loading="lazy" decoding="async"></a>
      <div class="product-copy"><h3><a href="${productLink(product.id)}">${esc(product.name)}</a></h3><p>${esc(product.description)}</p><div class="actions"><a class="button" href="${studioLink(product.id)}">Customize ${icon("external")}</a><button class="secondary card-contact" data-contact="${esc(product.id)}">${icon("message")} Contact us</button></div></div></article>`;
    }).join("")}</div><p id="catalog-empty" role="status" hidden>No products match your search.</p>
  </section>
  ${home?packagingHighlights(data.products)+buyingGuide():""}
  <section class="catalog-help"><div><h2>Have a packaging brief?</h2><p>Tell us what you’re packing, how many you need, and when you need them.</p></div><button class="button" data-general>Talk to us ${icon("external")}</button></section>
  `;
  if(home)mountSlider(slides);
  const search=main.querySelector("#catalog-search");
  const tiles=[...main.querySelectorAll(".product-tile")];
  search.oninput=()=>{
    const query=search.value.trim().toLocaleLowerCase(language);
    let visible=0;
    tiles.forEach(tile=>{
      tile.hidden=!tile.querySelector(".product-copy").textContent.toLocaleLowerCase(language).includes(query);
      if(!tile.hidden)visible++;
    });
    main.querySelector("#catalog-empty").hidden=visible!==0;
  };
  for(const button of main.querySelectorAll("[data-contact]")){
    button.onclick=()=>contact(data.products.find(item=>item.id===button.dataset.contact),data.contact);
  }
  main.querySelector("[data-general]").onclick=()=>contact({name:"Print X Packaging"},data.contact);
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("revealed");observer.unobserve(entry.target);}
    },{threshold:.1});
    for(const tile of main.querySelectorAll("[data-reveal]")){
      if(tile.getBoundingClientRect().top<innerHeight)continue;
      tile.classList.add("reveal-pending");observer.observe(tile);
    }
  }
}
async function productPage(){
  const data=await loadCatalog();
  const id=decodeURIComponent(location.pathname.split("/")[2]);
  const product=data.products.find(item=>item.id===id);
  main.classList.add("storefront");
  if(!product){
    main.innerHTML=header()+'<section class="product-page"><h1>Product unavailable</h1><a href="/shop" class="button">Browse products</a></section>';
    return;
  }
  document.title=`${product.name} | Print X Packaging`;
  const photos=productImages(data,product);
  const images=photos.length?photos:[productPhotos[product.id]||"/hero.webp"];
  const online=product.studio||product.pricing?.enabled;
  main.innerHTML=header()+`<section class="product-page">
    <a class="back-link" href="/shop">← All products</a>
    <div class="product-detail">
      <div class="product-detail-gallery"><img class="detail-main-image" alt="${esc(product.name)}" src="${esc(images[0])}" fetchpriority="high">
      ${images.length>1?`<div class="detail-thumbs">${images.map((src,index)=>`<button type="button" aria-pressed="${index===0}" data-photo="${index}" aria-label="View photo ${index+1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>`:""}</div>
      <div class="product-detail-copy"><h1>${esc(product.name)}</h1><p>${esc(product.description)}</p>
        <div class="actions"><a class="button" href="${studioLink(product.id)}">Customize this product ↗</a><button class="secondary" type="button" data-detail-contact>Contact us</button></div>
        <p class="hint">${online?"Choose your specifications and quantity to see an estimate.":"Send your specifications and quantity for a custom quote."}</p>
      </div>
    </div>
  </section>`;
  main.querySelector(".product-page").insertAdjacentHTML("beforeend",`<aside class="product-notes">${icon("orders")}<div><h2>Getting a quote</h2><p>Have your dimensions, quantity, and preferred finish ready. If you already have artwork, mention it when you contact us.</p></div></aside>`);
  main.querySelector("[data-detail-contact]").onclick=()=>contact(product,data.contact);
  const thumbnails=[...main.querySelectorAll("[data-photo]")];
  for(const thumbnail of thumbnails)thumbnail.onclick=()=>{
    const index=Number(thumbnail.dataset.photo);
    main.querySelector(".detail-main-image").src=images[index];
    for(const other of thumbnails)other.setAttribute("aria-pressed",String(other===thumbnail));
  };
}
function customBrief(product,channels){
  const online=product.pricing?.enabled;
  const dialogue=popup(`Customize ${product.name}`,`<p>${online?"Enter a quantity for an estimate.":"Tell us what you need for a quote."}</p><form><label>Quantity<input name="quantity" type="number" min="${online?product.pricing.minimum:1}" required></label><label>Dimensions and requirements<textarea name="brief" maxlength="1000" required></textarea></label><button>${online?"Calculate price":"Contact us for pricing"}</button><p class="status" role="status"></p></form>`);
  const form=dialogue.querySelector("form");
  form.onsubmit=async event=>{
    event.preventDefault();
    const values=new FormData(form),design={quantity:Number(values.get("quantity")),brief:values.get("brief")};
    if(!online){
      dialogue.close();contact({name:product.name,details:`Quantity: ${design.quantity}\n${design.brief}`},channels);return;
    }
    const status=form.querySelector(".status");
    form.querySelector("button").disabled=true;
    try{
      const result=await api("/api/product-estimate",{product:product.id,quantity:design.quantity});
      dialogue.close();
      showOrder(product,design,Math.round(result.total*100),channels,`Quantity: ${design.quantity}\n${design.brief}\nEstimate: ${bdt(result.total)}`);
    }catch(error){message(status,error.message,true);form.querySelector("button").disabled=false;}
  };
}
function showOrder(product,design,expectedSubtotal,channels,details){
  const dialogue=popup("Place your custom order",`<p>${design.quantity} units · ${bdt(expectedSubtotal/100)}</p><p>Staff will confirm specifications and delivery before production.</p><form><label>Name<input name="name" autocomplete="name" maxlength="120" required></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label>Phone<input name="phone" type="tel" autocomplete="tel" maxlength="24"></label><div class="actions"><button>Submit order</button><button type="button" class="secondary" data-contact>Contact about this order</button></div><p class="status" role="status"></p></form>`);
  let key,payload;
  const form=dialogue.querySelector("form");
  form.querySelector("[data-contact]").onclick=()=>{dialogue.close();contact({name:product.name,details},channels);};
  form.onsubmit=async event=>{
    event.preventDefault();
    const next={...Object.fromEntries(new FormData(form)),product:product.id,design,expectedSubtotal};
    if(JSON.stringify(next)!==payload){payload=JSON.stringify(next);key=crypto.randomUUID();}
    const button=form.querySelector("button"),status=form.querySelector(".status");
    button.disabled=true;message(status,"Submitting…");
    try{
      const {id}=await api("/api/design-orders",next,key);
      rememberOrder(id,product.name);
      form.replaceWith(Object.assign(document.createElement("p"),{textContent:language==="bn"?`অর্ডার পেয়েছি। আপনার রেফারেন্স ${id}।`:`Order received. Your reference is ${id}.`}));
    }catch(error){message(status,error.message,true);button.disabled=false;}
  };
}
async function studio(){
  main.classList.add("design-studio");
  const {options,products,contact:channels}=await loadCatalog();
  const requested=new URLSearchParams(location.search).get("product");
  const product=products.find(item=>item.id===requested)||products.find(item=>item.id==="shopping-bag"&&item.studio)||products[0];
  const picker=`<label class="studio-product-picker">Product type<select id="studio-product">${products.map(item=>`<option value="${esc(item.id)}"${item.id===product?.id?" selected":""}>${esc(item.name)}</option>`).join("")}</select></label>`;
  function bindPicker(){
    document.querySelector("#studio-product").onchange=event=>{
      location.href=preserveLanguage("/studio?product="+encodeURIComponent(event.currentTarget.value));
    };
  }
  if(!product){
    main.innerHTML=header()+'<section class="shell"><h1>Design Studio</h1><p>No product types are available yet.</p></section>';
    return;
  }
  if(product.id!=="shopping-bag"||!product.studio){
    main.innerHTML=header()+`<section class="shell"><h1>Design Studio</h1>${picker}<article class="panel studio-product-summary"><h2>${esc(product.name)}</h2><p>${esc(product.description)}</p><div class="actions"><button id="product-customize">Customize your own</button><button class="secondary" id="product-contact">Contact us</button></div></article></section>`;
    bindPicker();
    document.querySelector("#product-customize").onclick=()=>customBrief(product,channels);
    document.querySelector("#product-contact").onclick=()=>contact(product,channels);
    return;
  }
  const select=(name,label,items)=>`<label>${label}<select name="${name}">${items.map((item,i)=>`<option value="${i}">${esc(item)}</option>`).join("")}</select></label>`;
  main.innerHTML=header()+`<section class="shell"><h1>${esc(product.name)} ${t("Studio")}</h1>${picker}<div class="studio">
  <div class="panel studio-canvas"><h2 class="studio-preview-heading">${icon("orbit")} Live preview</h2><div class="preview" tabindex="0" role="group" aria-label="Shopping bag preview. Use left and right arrow keys to rotate."><div class="preview-angle" aria-hidden="true">337°</div><div class="bag-shadow"></div><div class="bag"><div class="bag-base"></div><div class="bag-interior"></div><div class="face front"><span class="handle"></span><img class="art" alt="" hidden></div><div class="face back"><span class="handle"></span><img class="art" alt="" hidden></div><div class="face side"></div><div class="face side left"></div></div></div>
  <div class="viewer-toolbar"><div class="actions" aria-label="Bag views"><button type="button" class="secondary" data-view="337">Angled</button><button type="button" class="secondary" data-view="0">Front</button><button type="button" class="secondary" data-view="90">Side</button><button type="button" class="secondary" data-view="180">Back</button></div><button type="button" class="secondary" id="spin-bag" aria-pressed="false">${icon("orbit")} Play 360°</button></div><label class="viewer-slider" for="bag-rotation">Rotation<input form="studio" id="bag-rotation" type="range" name="rotation" min="0" max="359" value="337"></label><p class="hint preview-hint">Drag the bag or use the arrow keys to rotate it.</p>
  <div class="quote" id="quote" role="status">Calculating estimate…</div><div class="actions"><button id="place-order" disabled>Place order</button><button class="secondary" id="studio-contact" disabled>Contact about this design</button></div></div>
  <section class="panel studio-config" id="studio-controls"><h2>Configure your bag</h2><form id="studio">
  <div class="studio-steps" role="group" aria-label="Customize your bag">
    <button type="button" class="secondary" data-step="0" aria-pressed="true">${icon("ruler")} Size</button>
    <button type="button" class="secondary" data-step="1" aria-pressed="false">${icon("layers")} Materials</button>
    <button type="button" class="secondary" data-step="2" aria-pressed="false">${icon("image")} Artwork</button>
  </div>
  <section class="studio-group"><h3>Size and quantity</h3>
  <fieldset class="studio-unit"><legend>Measurement unit</legend><label><input type="radio" name="measurement" value="in" checked> Inches</label><label><input type="radio" name="measurement" value="cm"> Centimeters</label></fieldset>
  <div class="fields">
  ${[["h","Height",10],["w","Width",8],["f","Fold",3]].map(([key,label,value])=>`<label><span>${label} (<span data-unit>in</span>)</span><input type="number" name="${key}" required min=".01" max="100" step="any" value="${value}"></label>`).join("")}
  <label>Bag quantity<input type="number" name="quantity" required min="1" max="1000000" step="1" value="1000"></label>
  <label>Print colors<input type="number" name="colors" required min="0" max="32" step="1" value="2"></label>
  </div><div class="studio-picks" role="group" aria-label="Quick quantities">${[250,500,1000,2000].map(count=>`<button type="button" class="secondary" data-quantity="${count}" aria-pressed="${count===1000}">${count.toLocaleString("en-BD")}</button>`).join("")}</div></section>
  <section class="studio-group"><h3>Paper and finish</h3><div class="fields">${select("paper","Paper",options.papers.map(x=>x.name))}${select("handle","Handle",options.handles)}
  <label>Lamination<select name="lamination" aria-describedby="lamination-help"><option value="none">None</option><option value="glossy">Glossy</option><option value="matte">Matte</option></select></label><p id="lamination-help" class="hint studio-field-help" hidden>Choose Swedish or Art Paper to add lamination.</p></div><div class="studio-picks studio-finishes">
  ${[["foil","Foil print"],["uv","Spot UV"],["autolock","Autolock"],...options.extras.flatMap((row,i)=>row.active?[[`extra:${i}`,row.name]]:[])].map(([name,label])=>`<label class="finish-option"><input type="checkbox" name="${esc(name)}">${esc(label)}</label>`).join("")}
  </div></section><section class="studio-group"><h3>Artwork and preview</h3><div class="fields">  <label>Preview color<input type="color" name="color" value="#d9aa80"></label>
  <div class="paper-swatches" role="group" aria-label="Preview color">${[["#d9aa80","Kraft"],["#f3eee4","Cream"],["#9d2334","Red"],["#29252a","Charcoal"]].map(([color,name])=>`<button type="button" data-color="${color}" aria-pressed="${color==="#d9aa80"}"><span aria-hidden="true" style="--swatch:${color}"></span>${name}</button>`).join("")}</div>
  <label>Artwork size<input name="art" type="range" min="15" max="95" value="60"></label>
  <label>Horizontal position<input name="artX" type="range" min="-20" max="20" value="0"></label>
  <label>Vertical position<input name="artY" type="range" min="-20" max="20" value="0"></label>
  <label>Artwork side<select name="side"><option value="front">Front</option><option value="back">Back</option><option value="both">Both</option></select></label>
  <label>Upload artwork<input type="file" name="artwork" accept="image/jpeg,image/png,image/webp"></label>
  </div><button id="remove-artwork" type="button" class="secondary" hidden>Remove artwork</button><p class="hint">Artwork stays in this browser preview.</p><p class="status" id="art-status" role="status"></p></section></form></section></div></section>
  <div class="mobile-studio-bar"><div><span>Estimated total</span><strong id="mobile-quote">Calculating…</strong></div><button type="button" id="open-studio-controls" aria-haspopup="dialog" aria-controls="studio-sheet" aria-expanded="false">${icon("sliders")} Customize</button></div>
  <dialog id="studio-sheet" class="studio-sheet" aria-labelledby="studio-sheet-title"><div class="studio-sheet-header"><h2 id="studio-sheet-title">Customize your bag</h2><button type="button" id="close-studio-controls" class="secondary" aria-label="Close customization">✕</button></div><div class="studio-sheet-content"></div><div class="studio-sheet-footer"><div><span>Estimated total</span><strong id="sheet-quote">Calculating…</strong></div><button type="button" id="done-studio-controls">Back to preview</button></div></dialog>`;
  bindPicker();
  const form=document.querySelector("#studio"), bag=document.querySelector(".bag"), quote=document.querySelector("#quote");
  const sheet=document.querySelector("#studio-sheet"), controls=document.querySelector("#studio-controls");
  const controlsHome=controls.parentElement, customize=document.querySelector("#open-studio-controls");
  const mobileQuote=document.querySelector("#mobile-quote"), sheetQuote=document.querySelector("#sheet-quote");
  function showMobileQuote(text){mobileQuote.textContent=t(text);sheetQuote.textContent=t(text);}
  const phoneLayout=matchMedia("(max-width: 760px)");
  const groups=[...controls.querySelectorAll(".studio-group")], steps=[...controls.querySelectorAll("[data-step]")];
  function selectStep(index){
    for(const [step,group] of groups.entries()){
      group.hidden=step!==index;
      steps[step].setAttribute("aria-pressed",String(step===index));
    }
  }
  steps.forEach((button,index)=>button.onclick=()=>selectStep(index));
  selectStep(0);
  function arrangeControls(){
    if(phoneLayout.matches)sheet.querySelector(".studio-sheet-content").append(controls);
    else {
      if(sheet.open)sheet.close();
      controlsHome.append(controls);
    }
  }
  phoneLayout.addEventListener("change",arrangeControls);
  arrangeControls();
  customize.onclick=()=>{
    if(!sheet.open){sheet.showModal();customize.setAttribute("aria-expanded","true");}
  };
  sheet.addEventListener("close",()=>{
    customize.setAttribute("aria-expanded","false");
    if(phoneLayout.matches)customize.focus();
  });
  sheet.addEventListener("click",event=>{if(event.target===sheet)sheet.close();});
  document.querySelector("#close-studio-controls").onclick=()=>sheet.close();
  document.querySelector("#done-studio-controls").onclick=()=>sheet.close();

  let timer, sequence=0, imageUrl, details, orderDesign, orderTotal, currentQuoteKey;
  const enquiry=document.querySelector("#studio-contact");
  enquiry.onclick=()=>contact({name:"Shopping Bag",details},channels);
  const orderButton=document.querySelector("#place-order");
  orderButton.onclick=()=>showOrder(product,orderDesign,orderTotal,channels,details);

  const swatches=[...form.querySelectorAll("[data-color]")];
  for(const button of swatches)button.onclick=()=>{
    form.elements.color.value=button.dataset.color;
    update();
  };
  const quantities=[...form.querySelectorAll("[data-quantity]")];
  const laminationHelp=form.querySelector("#lamination-help");
  for(const button of quantities)button.onclick=()=>{
    form.elements.quantity.value=button.dataset.quantity;
    update();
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
    update();
  });

  function update(){
    const f=new FormData(form), value=Object.fromEntries(f);
    const price={
      ...inches,
      ...Object.fromEntries(["quantity","colors","paper","handle"].map(key=>[key,Number(value[key])]))
    };
    for(const button of quantities)button.setAttribute("aria-pressed",String(Number(button.dataset.quantity)===price.quantity));
    const scale=190/Math.max(1,price.h,price.w);
    for(const [variable,target] of [["h","h"],["w","w"],["f","f"]])bag.style.setProperty("--"+variable,Math.max(12,Math.min(260,price[target]*scale))+"px");
    bag.style.setProperty("--paper",value.color);
    bag.dataset.handle=String(price.handle);
    for(const button of swatches)button.setAttribute("aria-pressed",String(button.dataset.color===value.color));
    bag.style.setProperty("--art",value.art);
    bag.style.setProperty("--art-x",value.artX+"%");
    bag.style.setProperty("--art-y",value.artY+"%");

    document.querySelectorAll(".art").forEach(img=>img.hidden=!imageUrl || (value.side!=="both"&&!img.parentElement.classList.contains(value.side)));
    form.elements.lamination.disabled=!options.papers[price.paper]?.lamination;
    if(form.elements.lamination.disabled)form.elements.lamination.value="none";
    laminationHelp.hidden=!form.elements.lamination.disabled;
    bag.dataset.finish=form.elements.lamination.value;
    Object.assign(price,{lamination:form.elements.lamination.value,foil:f.has("foil"),uv:f.has("uv"),autolock:f.has("autolock"),extras:[...f.keys()].filter(k=>k.startsWith("extra:")).map(k=>Number(k.slice(6)))});
    const quoteKey=JSON.stringify(price);
    const dimensions=()=>dimensionNames.map(name=>form.elements[name].value).join(" × ")+" "+unit;
    if(Number.isFinite(price.h)&&Number.isFinite(price.w)&&Number.isFinite(price.f)&&details){
      details=details.replace(/^[^\n]+ \(height × width × fold\)/,dimensions()+" (height × width × fold)");
    }
    if(quoteKey===currentQuoteKey)return;
    currentQuoteKey=quoteKey;
    clearTimeout(timer);
    const request=++sequence;
    orderButton.disabled=true;
    showMobileQuote("Updating…");
    enquiry.disabled=false;
    details=`Requested quantity: ${price.quantity||"To confirm"}`;
    quote.replaceChildren(Object.assign(document.createElement("p"),{textContent:t("Updating your estimate…")}));
    const dimensionFields=["h","w","f","quantity","colors"];
    const invalid=dimensionFields.map(key=>form.elements[key]).find(input=>!input.validity.valid);
    if(invalid){
      showMobileQuote("Check options");
      quote.textContent=invalid.closest("label").textContent.trim()+": "+invalid.validationMessage;
      return;
    }
    timer=setTimeout(async()=>{
      try{
        const result=await api("/api/estimate",price);
        if(request!==sequence)return;
        details=[
          `${dimensions()} (height × width × fold)`,
          `${price.quantity} bags, ${price.colors} print colors`,
          options.papers[price.paper].name,options.handles[price.handle],`Lamination: ${price.lamination}`,
          ...[[price.foil,"Foil"],[price.uv,"Spot UV"],[price.autolock,"Autolock"]].flatMap(([selected,name])=>selected?[name]:[]),
          ...price.extras.map(index=>options.extras[index].name),
          `Estimated total: ${bdt(result.total)}`
        ].join("\n");
        orderDesign=price;orderTotal=Math.round(result.total*100);
        showMobileQuote(bdt(result.total));
        enquiry.disabled=false;orderButton.disabled=false;
        quote.innerHTML=`<div class="quote-summary"><div><span>Estimated total</span><strong>${bdt(result.total)}</strong></div><div><span>Per bag</span><strong>${bdt(result.perBag)}</strong></div></div><p>${price.quantity.toLocaleString("en-BD")} ${language==="bn"?"ব্যাগ":"bags"} · ${esc(options.papers[price.paper].name)} · ${esc(options.handles[price.handle])} ${language==="bn"?"হাতল":"handle"}</p>`;
        localize(quote);
      }catch(error){
        if(request!==sequence)return;
        showMobileQuote("Unavailable");
        quote.textContent=t(error.message.includes("exceeds the available machine sizes")?"This bag is too large for online pricing. Try smaller dimensions or contact us for a quote.":error.message);
        const retry=document.createElement("button");
        retry.type="button";retry.className="secondary";retry.textContent=t("Recalculate");
        retry.onclick=()=>{currentQuoteKey=undefined;update();};
        quote.append(" ",retry);
      }
    },220);
  }
  form.addEventListener("input",event=>{
    const {name,valueAsNumber}=event.target;
    if(name==="rotation"||name==="measurement")return;
    if(dimensionNames.includes(name))inches[name]=valueAsNumber/scaleFor(unit);
    update();
  });
  form.addEventListener("submit",event=>event.preventDefault());
  const artworkImages=[...bag.querySelectorAll(".art")];
  const removeArtwork=document.querySelector("#remove-artwork");
  let artworkRequest=0;
  removeArtwork.onclick=()=>{
    artworkRequest++;
    URL.revokeObjectURL(imageUrl);
    imageUrl=undefined;
    form.elements.artwork.value="";
    for(const img of artworkImages)img.removeAttribute("src");
    removeArtwork.hidden=true;
    message(document.querySelector("#art-status"),"Artwork removed.");
    update();
  };
  form.elements.artwork.addEventListener("change",async()=>{
    const file=form.elements.artwork.files[0], status=document.querySelector("#art-status");
    if(!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10e6){message(status,"Choose PNG, JPG or WebP up to 10 MB.",true);return;}
    const request=++artworkRequest;
    const next=URL.createObjectURL(file), decoded=new Image();decoded.src=next;
    try{
      await decoded.decode();
      if(decoded.naturalWidth>4096||decoded.naturalHeight>4096)throw Error();
      if(request!==artworkRequest){URL.revokeObjectURL(next);return;}
      if(imageUrl)URL.revokeObjectURL(imageUrl);
      imageUrl=next;
      for(const img of artworkImages)img.src=next;
      removeArtwork.hidden=false;
      message(status,file.name);
      update();
    }catch{URL.revokeObjectURL(next);if(request===artworkRequest)message(status,"Use a readable image up to 4096 × 4096 pixels.",true);}
  });
  const preview=bag.closest(".preview"), rotation=document.querySelector("#bag-rotation");
  const angleDisplay=preview.querySelector(".preview-angle"), spin=document.querySelector("#spin-bag");
  const views=[...document.querySelectorAll("[data-view]")];
  const normalize=degrees=>((degrees%360)+360)%360;
  let drag,angle=-23,frame,lastTime;
  function rotate(next,immediate=false){
    angle=next;
    const degrees=Math.round(normalize(angle))%360;
    preview.classList.toggle("camera-moving",immediate);
    bag.style.setProperty("--ry",angle+"deg");
    rotation.value=degrees;
    rotation.setAttribute("aria-valuetext",degrees+" degrees");
    angleDisplay.textContent=degrees+"°";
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
    if(lastTime!==undefined)rotate(angle+Math.min(40,time-lastTime)*.072,true);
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
  rotation.oninput=()=>{const target=Number(rotation.value);stopSpin();face(target);};
  preview.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home"].includes(event.key))return;
    event.preventDefault();
    stopSpin();face(event.key==="Home"?337:angle+(event.key==="ArrowRight"?15:-15));
  });
  preview.addEventListener("pointerdown",event=>{
    if(event.button!==0)return;
    stopSpin();
    drag={x:event.clientX,start:angle};
    preview.setPointerCapture(event.pointerId);
    preview.classList.add("dragging");
  });
  preview.addEventListener("pointermove",event=>{
    if(drag)rotate(drag.start+(event.clientX-drag.x)*.75,true);
  });
  for(const name of ["lostpointercapture","pointercancel"])preview.addEventListener(name,()=>{
    drag=undefined;preview.classList.remove("dragging","camera-moving");
  });
  for(const button of views)button.onclick=()=>{stopSpin();face(Number(button.dataset.view));};
  rotate(angle);
  update();
}

try{
  if(location.pathname==="/admin"){
    const {openAdmin}=await import("./admin.js?v=15");
    await openAdmin({main,esc,bdt,total,header,api,message,popup});
  }
  else if(location.pathname==="/studio")await studio();
  else if(location.pathname.startsWith("/products/"))await productPage();
  else await catalog();
}catch(error){
  console.error("Print X page could not initialize.",error);
  if(main.querySelector(".product-grid,.product-detail")){
    const status=document.createElement("p");
    status.className="shell status error";
    status.setAttribute("role","status");
    status.textContent="Some interactive features didn’t load. Refresh to try again.";
    main.querySelector(".catalog-section,.product-page").before(status);
  }else main.innerHTML=header()+`<div class="shell panel" role="alert">${esc(error.message)}</div>`;
} finally{
  if(location.pathname!=="/admin"&&!main.querySelector(".site-footer")){
    main.insertAdjacentHTML("beforeend",footerMarkup(currentContact,language,storefrontLogo));
  }
  localize(main);
  preservePageLinks(main);
  for(const button of main.querySelectorAll("[data-cookie-preferences]"))button.addEventListener("click",preferenceDialog);
  main.querySelector("[data-account]")?.addEventListener("click",account);
  main.querySelector("[data-top-contact]")?.addEventListener("click",()=>contact({name:"Print X Packaging"},currentContact));
  const loading=document.querySelector("#loading-pack");
  if(loading){
    const done=()=>{loading.classList.add("loader-done");setTimeout(()=>loading.remove(),180);};
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)loading.remove();
    else setTimeout(done,Math.max(0,380-performance.now()));
  }
}

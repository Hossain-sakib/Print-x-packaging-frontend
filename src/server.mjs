import { robots, seoHead, sitemap } from "./seo.mjs";
import { uploadedAlbums, uploadedProducts, photoPreviewColors } from "./uploaded-catalog.mjs";
import { polyEstimate, polyProducts, polyRuleFields, receiptPocketDefaults } from "./poly-pricing.mjs";
import { boxSurfaceArea, packagingDefaults, packagingEstimate, publicPackaging } from "./packaging-models.mjs";
import { checkoutRoutes } from "./checkout.mjs";
import { publicPage, publicPageTitles, editorialPage, policyLinks, publicPhotoAlbums } from "./public-pages.mjs";
import { bannerActions, bannerVisual, catalogVisual, productFields, productInformation, catalogEstimateMarkup, mobileNavigation, headerTools, catalogPurchaseSections, storefrontQuickLinks, portfolioPhotoPath, customizationProductInformation } from "../public/catalog-content.js";
import { configuredEstimate, resolvePurchaseGroups } from "./product-rules.mjs";
import { catalogSpecifications } from "./catalog-specifications.mjs";
import { customerAccounts } from "./customer-accounts.mjs";
import { icon } from "../public/icons.js";
import { footerMarkup } from "../public/footer.js";
import { cookiePreference, customerLanguage, localeRecord, translate } from "../public/language.js";
import { createServer } from "node:http";
import { createCipheriv, createHash, randomBytes, randomUUID, scrypt as derive, timingSafeEqual } from "node:crypto";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { mkdirSync, readFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { calc, rules } from "./pricing.mjs";
import { allowed, change, initializeApparelPricing, permissions, published, siteDefaults, siteThemeDefaults } from "./operations.mjs";

const scrypt = promisify(derive);
const compress = promisify(gzip);

async function sendPageAsset(req,res,status,content,headers){
  const compressible=/^(text\/|application\/xml)/.test(headers["Content-Type"]);
  if(compressible){
    headers.Vary = headers.Vary ? headers.Vary + ", Accept-Encoding" : "Accept-Encoding";
    const acceptsGzip=(req.headers["accept-encoding"]||"").split(",").some(value=>
      /^\s*gzip(?:\s*;|\s*$)/i.test(value)&&!/;\s*q=0(?:\.0+)?\s*$/i.test(value));
    if(acceptsGzip&&content.length>=1024){
      content=await compress(content);
      headers["Content-Encoding"]="gzip";
    }
  }
  res.writeHead(status,headers);
  res.end(req.method==="HEAD"?undefined:content);
}
const store = process.env.DATA_DIR || "data";
mkdirSync(store, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(store + "/staff.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS brand_assets(kind TEXT PRIMARY KEY, version TEXT NOT NULL, body BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS portfolio_media(id TEXT PRIMARY KEY, mime TEXT NOT NULL, body BLOB NOT NULL);
  CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, password TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, email TEXT NOT NULL, until INTEGER);
  CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
  CREATE INDEX IF NOT EXISTS sessions_until ON sessions(until);
  CREATE TABLE IF NOT EXISTS actions(id TEXT PRIMARY KEY, actor TEXT NOT NULL, hash TEXT NOT NULL, record TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS integrations(kind TEXT PRIMARY KEY, provider TEXT NOT NULL, cipher TEXT NOT NULL, updated TEXT NOT NULL);
`);
const read = () => JSON.parse(db.prepare("SELECT body FROM state WHERE id=1").get().body);
const write = (data) => db.prepare("UPDATE state SET body=? WHERE id=1").run(JSON.stringify(data));
const fresh = {
  orders:[],stock:[],movements:[],suppliers:[],purchases:[],buyers:[],priceList:[],quotes:[],
  banners:[],discounts:[],methods:[],shipping:[],audit:[],cod:false,rules,
  contact:{ whatsapp:"+8801633010251",phone:"+8801633010251",facebook:"https://www.facebook.com/printxpackaging/",instagram:"https://www.instagram.com/printxpackaging",email:"printxpackaging111@gmail.com",address:"Opposite Keraniganj Model Thana, Chairman Bari, Dhaka-1310",message:"Hello, I’m interested in your packaging." },
  products:[
    {id:"shopping-bag",name:"Shopping Bag",description:"Custom paper carry bags with your choice of material, finish and handles.",studio:true},
    {id:"magnetic-box",name:"Magnetic Box",description:"Rigid presentation boxes with a hinged magnetic closure.",studio:false},
    {id:"mailer-box",name:"Mailer Box",description:"Corrugated boxes for shipping, gifting and retail presentation.",studio:false},
    {id:"folding-carton",name:"Folding Carton",description:"Printed cartons for retail products and branded displays.",studio:false},
    {id:"food-box",name:"Food Box",description:"Custom cartons for takeaway and food presentation.",studio:false},
    {id:"labels",name:"Labels & Stickers",description:"Printed labels for products, seals and branded packaging.",studio:false},
    {id:"tissue-paper",name:"Printed Tissue Paper",description:"Custom wrapping tissue for retail and gift packaging.",studio:false}
  ]
};
db.prepare("INSERT OR IGNORE INTO state VALUES(1,?)").run(JSON.stringify(fresh));
const hash = (value) => createHash("sha256").update(value).digest("hex");
async function passwordHash(password, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + (await scrypt(password,salt,64)).toString("hex");
}
async function verifies(password, saved) {
  return timingSafeEqual(Buffer.from(saved), Buffer.from(await passwordHash(password,saved.split(":")[0])));
}
const staffRoles = ["admin","orders","inventory","finance","marketing"];
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD?.length >= 12) {
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  if (!db.prepare("SELECT email FROM users WHERE email=?").get(email)) {
    db.prepare("INSERT INTO users VALUES(?,?,?,?)").run(email,"Print X Admin","admin",await passwordHash(process.env.ADMIN_PASSWORD));
  }
}
const audit = (data, user, action, subject) => data.audit.push({ id:randomUUID(), actor:user.email, action, subject, date:new Date().toISOString() });
function transaction(callback) {
  db.exec("BEGIN IMMEDIATE");
  try { const result = callback(); db.exec("COMMIT"); return result; }
  catch (error) { db.exec("ROLLBACK"); throw error; }
}
transaction(()=>{
  const data=read();
  if(data.catalogV2)return;
  const defaults=fresh.products.slice(3);
  const missing=defaults.filter(product=>!data.products.some(existing=>existing.id===product.id || existing.name.toLowerCase()===product.name.toLowerCase()));
  data.products.push(...missing.slice(0,Math.max(0,7-data.products.length)));
  data.catalogV2=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.contactMenuV1)return;
  if(!data.contact.email)data.contact.email=fresh.contact.email;
  data.contactMenuV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.contactEmailV2)return;
  if(!data.contact.email||data.contact.email==="shop@printxpackaging.com")data.contact.email=fresh.contact.email;
  if(!data.contact.facebook)data.contact.facebook=fresh.contact.facebook;
  data.contactEmailV2=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.contactChannelsV3)return;
  for(const field of ["whatsapp","phone","instagram","address"]){
    if(!data.contact[field])data.contact[field]=fresh.contact[field];
  }
  data.contactChannelsV3=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.collectionDraftsV1)return;
  const drafts=[
    ["skin-care-packaging","Skin Care Packaging","Printed mailer packaging with room for skincare products and an insert."],
    ["attor-perfume-combo","Attor / Perfume Combo Box","Presentation box with shaped compartments for attor and perfume sets."],
    ["perfume-combo-6ml","6 ml Perfume Combo Box","Printed packaging for a 6 ml perfume combo."],
    ["perfume-combo-3ml","3 ml Combo Box","Printed carton for a 3 ml fragrance combo."],
    ["hijab-borkha-abaya-box","Hijab / Borkha / Abaya Box","Custom printed box for folded hijabs, borkhas, and abayas."],
    ["sharee-combo-box","Sharee Combo Box","Two-piece printed box for sarees and gift sets."]
  ];
  for(const [id,name,description] of drafts){
    if(!data.products.some(product=>product.id===id||product.name.toLowerCase()===name.toLowerCase()))data.products.push({id,name,description,studio:false,visible:false});
  }
  data.collectionDraftsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.packagingDetailsV1)return;
  const details={
    "skin-care-packaging":{useCases:"Skincare sets, product launches and branded gift kits."},
    "attor-perfume-combo":{useCases:"Attor and fragrance sets with multiple bottles."},
    "perfume-combo-6ml":{useCases:"Combination sets for 6 ml fragrance bottles."},
    "perfume-combo-3ml":{useCases:"Combination sets for 3 ml fragrance bottles."},
    "hijab-borkha-abaya-box":{useCases:"Presentation packaging for folded hijabs, borkhas and abayas."},
    "sharee-combo-box":{useCases:"Saree packaging and gift sets."}
  };
  for(const product of data.products)if(Object.hasOwn(details,product.id)&&!product.useCases)Object.assign(product,details[product.id]);
  data.packagingDetailsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.originalProductPhotosV1)return;
  const galleries=[
    ["skin-care-packaging", "Cynoreal skincare packaging", ["skin-care-packaging", "skin-care-packaging-open"]],
    ["attor-perfume-combo", "Attor and perfume presentation boxes", ["attor-perfume-combo", "attor-perfume-combo-teal"]],
    ["perfume-combo-6ml", "Spring Fragrance 6 ml combo box", ["perfume-combo-6ml"]],
    ["perfume-combo-3ml", "Rizz Fragrance 3 ml combo box", ["perfume-combo-3ml"]],
    ["hijab-borkha-abaya-box", "Abaya Avenue packaging", ["hijab-borkha-abaya-box"]],
    ["sharee-combo-box", "Kinbo BD sharee combo box", ["sharee-combo-box", "sharee-combo-box-open"]],
    ["food-box", "PushtiFood packaging", ["food-box"]],
    ["shopping-bag", "Color Q shopping bags", ["shopping-bag"]]
  ];
  data.portfolio??=[];
  const insertMedia=db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)");
  for(const [productId,name,photos] of galleries){
    const product=data.products.find(item=>item.id===productId);
    if(!product)continue;
    const images=photos.map(photo=>{
      const id=randomUUID();
      const bytes=readFileSync(new URL(`./catalog-photos/${photo}.jpg`,import.meta.url));
      insertMedia.run(id,"image/jpeg",bytes);
      return id;
    });
    data.portfolio.unshift({id:randomUUID(),name,description:"",product:product.id,published:true,images});
    product.visible=true;
  }
  data.originalProductPhotosV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.requestedCatalogV1)return;
  const groups=[
    ["Shopping Bags", [["shopping-bag","Shopping Bag","Custom paper carry bags with printed artwork and a choice of handles."]]],
    ["Apparel Packaging", [
      ["shirt-box","Shirt Box","Branded packaging for folded shirts."],
      ["panjabi-box","Panjabi Box","Presentation packaging for folded panjabis."],
      ["sharee-combo-box","Saree Box","Presentation packaging for sarees and gift sets."]]],
    ["Corrugated Packaging", [
      ["shoe-box","Shoe Box","Corrugated packaging for footwear."],
      ["mailer-box","Mailer Box","Corrugated packaging for shipping and retail presentation."]]],
    ["Food Packaging", [["food-box","Organic Food Box","Branded packaging for organic food products."]]],
    ["Perfume Packaging", [["attor-perfume-combo","Perfume Box","Branded packaging for perfume and attor bottles and sets."]]],
    ["Magnetic Packaging", [["magnetic-box","Magnetic Box","Rigid presentation packaging with a magnetic closure."]]],
    ["Drawer Packaging", [["drawer-box","Drawer Box","Packaging with a sliding inner tray and outer sleeve."]]]
  ];
  const listed=[];
  for(const [category,products] of groups){
    for(const [id,name,description] of products){
      const existing=data.products.find(product=>product.id===id||product.name.toLowerCase()===name.toLowerCase());
      const product=existing||{id,studio:false};
      Object.assign(product,{name,category,visible:true,description:existing?.description||description});
      listed.push(product);
    }
  }
  const archived=data.products.filter(product=>!listed.includes(product));
  for(const product of archived)product.visible=false;
  for(const gallery of data.portfolio||[]){
    if(["perfume-combo-3ml","perfume-combo-6ml"].includes(gallery.product))gallery.product=listed.find(product=>product.category==="Perfume Packaging").id;
  }
  data.products=[...listed,...archived];
  data.requestedCatalogV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.editorialV1)return;
  data.articles??=[];
  if(!data.articles.some(article=>article.slug==="prepare-your-packaging-brief")){
    data.articles.push({id:randomUUID(),slug:"prepare-your-packaging-brief",title:"How to prepare a packaging brief",
      body:"Start with the product you need to pack. Measure its height, width and depth, and leave room for inserts, tissue or protective material if you plan to use them.\n\nTell us how many pieces you need, when they are needed, and whether the packaging will be shipped or handed over in person. Share clear artwork and any brand colour references.\n\nIf you are planning a shopping bag, use the Design Studio to compare paper, handles and finishes. For a box, share reference photos and explain how you want it to open.",published:true});
  }
  const drafts=[
    ["privacy-policy","Privacy Policy","This draft describes account and order information, uploaded artwork, cookies and customer enquiries. Confirm data retention periods, third-party processors, how customers can make privacy requests, and when this policy takes effect before publishing."],
    ["terms-and-conditions","Terms and Conditions","Confirm the legal business name, sales terms, payment schedule, quote validity, production approval requirements and dispute process before publishing."],
    ["shipping-policy","Shipping Policy","Confirm delivery regions, charges, dispatch timelines, courier responsibilities and the procedure for delayed or damaged deliveries before publishing."],
    ["return-and-refund-policy","Return and Refund Policy","Confirm eligibility for stock and custom-printed goods, time limits, conditions for damaged or incorrect items, and how approved refunds are issued before publishing."],
    ["custom-order-policy","Custom Order Policy","Confirm the order approval process, accepted artwork formats, minimum quantities, deposits, change and cancellation deadlines, and how tolerances or production differences are handled before publishing."]
  ];
  for(const [slug,title,body] of drafts){
    if(!data.articles.some(article=>article.slug===slug))data.articles.push({id:randomUUID(),slug,title,body,published:false});
  }
  data.editorialV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.shoppingBagSpecificationsV1)return;
  const bag=data.products.find(product=>product.id==="shopping-bag");
  if(bag){
    const specifications={
      details:"Build a printed paper shopping bag around what you need to carry. Choose the height, width and side fold, then select your paper, print colours, handle and finish.",
      detailsBn:"যা বহন করবেন, তার মাপ অনুযায়ী প্রিন্টেড পেপার ব্যাগ বানান। ব্যাগের উচ্চতা, চওড়া আর পাশের ভাঁজের মাপ দিন। তারপর কাগজ, প্রিন্টের রং, হাতল আর ফিনিশ বেছে নিন।",
      material:"Swedish paper: 210, 300 or 350 GSM\nArt paper: 120, 150 or 170 GSM\nCraft paper: 150 or 170 GSM\nBangla coated paper: 180 or 200 GSM\nBangla non-coated paper: 180 GSM",
      materialBn:"সুইডিশ পেপার: ২১০, ৩০০ বা ৩৫০ জিএসএম\nআর্ট পেপার: ১২০, ১৫০ বা ১৭০ জিএসএম\nক্রাফট পেপার: ১৫০ বা ১৭০ জিএসএম\nবাংলা কোটেড পেপার: ১৮০ বা ২০০ জিএসএম\nবাংলা নন-কোটেড পেপার: ১৮০ জিএসএম",
      dimensions:"Custom height × width × side fold. Enter measurements in inches or centimetres in the Design Studio.",
      dimensionsBn:"উচ্চতা × চওড়া × পাশের ভাঁজের মাপ নিজের মতো দিন। স্টুডিওতে ইঞ্চি বা সেন্টিমিটার বেছে নিতে পারবেন।",
      finishes:"Optional foil printing and spot UV. Glossy or matte lamination is available on art paper and Swedish paper.",
      finishesBn:"চাইলে ফয়েল প্রিন্ট বা স্পট ইউভি নিতে পারবেন। আর্ট পেপার ও সুইডিশ পেপারে গ্লসি বা ম্যাট ল্যামিনেশন করা যায়।",
      handles:"Standard handles or Premium levels 1, 2 and 3. Auto-lock is optional.",
      handlesBn:"সাধারণ হাতল অথবা প্রিমিয়াম লেভেল ১, ২ ও ৩ থেকে বেছে নিন। চাইলে অটো-লক যোগ করুন।",
      artwork:"Choose the number of print colours. Upload JPG, PNG or WebP artwork to preview it on the front, back or both sides.",
      artworkBn:"প্রিন্টে কয়টি রং থাকবে বেছে নিন। JPG, PNG বা WebP ছবি দিয়ে সামনে, পেছনে বা দুই পাশেই ডিজাইন দেখে নিন।",
      useCases:"Retail shopping, boutique apparel, events and branded gifts.",
      useCasesBn:"দোকানের কেনাকাটা, বুটিকের পোশাক, অনুষ্ঠান আর ব্র্যান্ডের উপহারের জন্য।"
    };
    for(const [field,value] of Object.entries(specifications))if(!bag[field])bag[field]=value;
  }
  data.shoppingBagSpecificationsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.studioPhotographyV1)return;
  const covers=[
    ["shopping-bag","Shopping Bag studio image","studio-shopping-bag.jpg"],
    ["mailer-box","Mailer Box studio image","studio-mailer-box.jpg"],
    ["attor-perfume-combo","Perfume Box studio image","studio-perfume-box.jpg"],
    ["sharee-combo-box","Saree Box studio image","studio-saree-box.jpg"],
    ["food-box","Organic Food Box studio image","studio-food-box.jpg"]
  ];
  data.portfolio??=[];
  const insertMedia=db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)");
  for(const [slug,name,file] of covers){
    const product=data.products.find(item=>item.id===slug);
    if(!product)continue;
    const media=randomUUID();
    insertMedia.run(media,"image/jpeg",readFileSync(new URL(`./catalog-photos/${file}`,import.meta.url)));
    data.portfolio.unshift({id:randomUUID(),name,description:"Studio image based on original product photography.",generated:true,product:product.id,published:true,images:[media]});
  }
  data.studioPhotographyV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.catalogSpecificationsV1)return;
  for(const product of data.products){
    if(!Object.hasOwn(catalogSpecifications,product.id))continue;
    for(const [field,value] of Object.entries(catalogSpecifications[product.id])){
      if(product[field]===undefined)product[field]=value;
    }
  }
  data.catalogSpecificationsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.artworkPricingV1)return;
  data.rules.artwork={...rules.artwork,...data.rules.artwork};
  for(const gallery of data.portfolio||[])if(gallery.description==="Studio image based on original product photography.")gallery.generated=true;
  data.rules.rates.markup=30;
  const bag=data.products.find(product=>product.id==="shopping-bag");
  if(bag?.handles?.startsWith("Standard handles"))bag.handles=bag.handles.replace("Standard handles","Standard rope handles");
  if(bag?.handlesBn?.startsWith("সাধারণ হাতল"))bag.handlesBn=bag.handlesBn.replace("সাধারণ হাতল","সাধারণ দড়ির হাতল");
  data.artworkPricingV1=true;
  write(data);
});
function validateRules(value, template = rules) {
  if (Array.isArray(template)) {
    if (!Array.isArray(value) || value.length > 60 || (template.length && !value.length)) throw Error("Check pricing options.");
    for (const row of value) validateRules(row,template[0] ?? { name:"",rate:0,basis:"",active:true });
    return;
  }
  if (typeof template === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Check pricing settings.");
    for (const [field, example] of Object.entries(template)) {
      validateRules(value[field],example);
      if (["printBatch","cuttingBatch","labourBatch","pack"].includes(field) && value[field] <= 0) throw Error("Batch size must be greater than zero.");
      if (field === "colorTolerance" && (value[field] < 16 || value[field] > 128)) throw Error("Set color tolerance from 16 to 128.");
      if (field === "minimumOrder" && (!Number.isSafeInteger(value[field])||value[field]<1)) throw Error("Enter a valid Shopping Bag minimum.");
      if (field === "minimumCoverage" && (value[field] < .1 || value[field] > 20)) throw Error("Set minimum color coverage from 0.1% to 20%.");
      if (field === "basis" && !["flat","bag","sheet"].includes(value[field])) throw Error("Choose a valid fee basis.");
      if (field === "machine" && !["smallest","first","lowest-cost"].includes(value[field])) throw Error("Choose a valid machine selection.");
    }
    return;
  }
  if (typeof value !== typeof template || (typeof value === "number" && (!Number.isFinite(value) || value < 0 || value > 1e6)) ||
    (typeof value === "string" && (!value.trim() || value.length > 100))) throw Error("Check the pricing values.");
}
const staffToken = req => req.headers.cookie?.match(/(?:^|;\s*)printx=([a-f0-9]{64})(?:;|$)/)?.[1];
function userFor(req) {
  const token = staffToken(req);
  if (!token) return;
  return db.prepare("SELECT u.email,u.name,u.role FROM sessions s JOIN users u USING(email) WHERE s.token=? AND s.until>?").get(hash(token),Date.now());
}
transaction(()=>{
  const data=read();
  if(data.packagingModelsV1)return;
  for(const product of data.products){
    if(!product.packaging&&Object.hasOwn(packagingDefaults,product.id)){
      product.packaging=structuredClone(packagingDefaults[product.id]);
      if(product.pricing?.enabled)for(const variant of product.packaging.variants)variant.rates=null;
    }
  }
  data.packagingModelsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.polyProductsV1)return;
  for(const preset of polyProducts){
    const product=data.products.find(item=>item.id===preset.id);
    if(product)product.polyPricing??=structuredClone(preset.polyPricing);
    else data.products.push({...structuredClone(preset),category:"Poly Packaging",visible:true,studio:false});
  }
  data.polyProductsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.receiptPocketV1)return;
  const product=data.products.find(item=>item.id==="mailer-poly");
  if(product?.polyPricing){
    product.polyPricing.receiptPocket??={...receiptPocketDefaults};
    product.details||="An optional receipt pocket can be sized to fit the mailer.";
    product.detailsBn||="মেইলারের মাপ অনুযায়ী ঐচ্ছিক রসিদের পকেট যোগ করা যায়।";
  }
  data.receiptPocketV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.uploadedCatalogPhotosV1)return;
  for(const preset of uploadedProducts){
    if(!data.products.some(product=>product.id===preset.id))data.products.push(structuredClone(preset));
  }
  for(const product of data.products){
    if(!Object.hasOwn(photoPreviewColors,product.id))continue;
    for(const variant of product.packaging?.variants||[]){
      const colors=photoPreviewColors[product.id];
      if(Object.hasOwn(colors,variant.id))variant.previewColor??=colors[variant.id];
    }
    if(product.id==="panjabi-box"&&product.packaging){
      const variants=product.packaging.variants;
      const photoStyle=variants.findIndex(item=>item.id==="swedish-two-part");
      if(photoStyle>0)variants.unshift(...variants.splice(photoStyle,1));
    }
  }
  const insert=db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)");
  const albums=[];
  for(const [product,name,folder,count,cover] of uploadedAlbums){
    if(!data.products.some(item=>item.id===product))continue;
    const photos=Array.from({length:count},(_,index)=>index+1);
    photos.splice(cover-1,1);
    photos.unshift(cover);
    for(let start=0;start<photos.length;start+=4){
      const images=photos.slice(start,start+4).map(number=>{
        const id=randomUUID();
        const asset=new URL(`./catalog-photos/uploads/${folder}/${String(number).padStart(2,"0")}.webp`,import.meta.url);
        insert.run(id,"image/webp",readFileSync(asset));
        return id;
      });
      albums.push({
        id:randomUUID(),name:start?`${name} photos ${start+1}–${start+images.length}`:`${name} photos`,
        description:"",product,published:true,images
      });
    }
  }
  data.portfolio=[...albums,...(data.portfolio||[])];
  const legacyOriginal="e8dd58b63738801ae3f41ab29e4eb6a015f2d12110482400fb9d2d2d72b219e6";
  const current=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  const replace=db.prepare("UPDATE portfolio_media SET body=? WHERE id=?");
  for(const gallery of data.portfolio.filter(item=>item.product==="hijab-borkha-abaya-box")){
    for(const id of gallery.images){
      const original=current.get(id)?.body;
      if(original&&createHash("sha256").update(original).digest("hex")===legacyOriginal){
        replace.run(readFileSync(new URL("./catalog-photos/hijab-borkha-abaya-box.jpg",import.meta.url)),id);
      }
    }
  }
  data.uploadedCatalogPhotosV1=true;
  write(data);
});
// Reassign the supplied catalog photos by file content so existing deployments
// keep their media IDs and any unrelated photos added from the dashboard.
transaction(()=>{
  const data=read();
  if(data.catalogPhotoAssignmentsV2)return;
  const corrections=[
    ["soap-box","soap",2,"food-box"],
    ["soap-box","soap",4,"attor-perfume-combo"],
    ["soap-box","soap",5,"corrugated-box"],
    ["soap-box","soap",6,null],
    ["soap-box","soap",7,null],
    ["corrugated-box","pbox",1,"sharee-combo-box"],
    ["corrugated-box","pbox",2,null],
    ["corrugated-box","pbox",4,"sharee-combo-box"],
    ["corrugated-box","pbox",5,null],
    ["corrugated-box","pbox",6,"sharee-combo-box"],
    ["sharee-combo-box","saree",2,"corrugated-box"]
  ];
  const fingerprint=bytes=>createHash("sha256").update(bytes).digest("hex");
  const assignments=new Map(corrections.map(([source,folder,number,target])=>[
    source+":"+fingerprint(readFileSync(new URL(`./catalog-photos/uploads/${folder}/${String(number).padStart(2,"0")}.webp`,import.meta.url))),target
  ]));
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  const moved=[], emptied=new Set();
  for(const gallery of data.portfolio||[]){
    const originalCount=gallery.images.length;
    if(!corrections.some(([source])=>source===gallery.product))continue;
    gallery.images=gallery.images.filter(id=>{
      const photo=getPhoto.get(id);
      if(!photo)return true;
      const key=gallery.product+":"+fingerprint(photo.body);
      if(!assignments.has(key))return true;
      const product=assignments.get(key);
      const name=data.products.find(item=>item.id===product)?.name;
      moved.push({id:randomUUID(),name:name?`${name} photo`:"Packaging photo",description:"",product:product||"",published:gallery.published,images:[id]});
      return false;
    });
    if(originalCount&&!gallery.images.length)emptied.add(gallery.id);
  }
  data.portfolio=[...(data.portfolio||[]).filter(gallery=>!emptied.has(gallery.id)),...moved];
  data.catalogPhotoAssignmentsV2=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.jewelleryCatalogV1)return;
  for(const product of data.products){
    if(["corrugated-box","rigid-board-box"].includes(product.id))product.catalogHidden=true;
  }
  const id="jewellery-box";
  if(!data.products.some(product=>product.id===id)){
    const apparelIndex=data.products.findIndex(product=>product.id==="sharee-combo-box");
    data.products.splice(apparelIndex>=0?apparelIndex+1:data.products.length,0,{
      id,name:"Jewellery Box",nameBn:"জুয়েলারি বক্স",category:"Jewellery Packaging",visible:true,
      description:"Custom presentation boxes with an insert for rings, pendants or small jewellery sets.",
      descriptionBn:"আংটি, পেনডেন্ট বা ছোট গয়নার সেটের জন্য ইনসার্টসহ কাস্টম বক্স।",
      dimensions:"Made to your requested size.",dimensionsBn:"আপনার দেওয়া মাপ অনুযায়ী তৈরি।",
      packaging:{notes:"Confirm insert shape, dimensions and production costs with staff.",variants:[
        {id:"drawer",name:"Sliding drawer",style:"drawer",dimensions:[3.5,3.5,1.2],papers:["rigid"],cavities:1,cutSheet:null,rates:null},
        {id:"two-part",name:"Separate lid and tray",style:"two-part",dimensions:[3.5,3.5,1.2],papers:["rigid"],cavities:1,cutSheet:null,rates:null}
      ]}
    });
    const media=randomUUID();
    const photo=readFileSync(new URL("./catalog-photos/uploads/rigid/01.webp",import.meta.url));
    db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)").run(media,"image/webp",photo);
    data.portfolio??=[];
    data.portfolio.push({id:randomUUID(),name:"Jewellery box",description:"",product:id,published:true,images:[media]});
  }
  data.jewelleryCatalogV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.fixedRetailCartonsV1)return;
  const cartons=[
    {id:"soap-box",name:"Soap Box",nameBn:"সাবানের বক্স",category:"Personal Care Packaging",size:"80 g soap bar",sizeBn:"৮০ গ্রাম সাবানের বার",price:700,photo:"01"},
    {id:"room-mist-box",name:"Room Mist Box",nameBn:"রুম মিস্ট বক্স",category:"Perfume Packaging",size:"250 ml room mist bottle",sizeBn:"২৫০ মিলি রুম মিস্টের বোতল",price:1400,photo:"07"}
  ];
  data.portfolio??=[];
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  const insertPhoto=db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)");
  for(const carton of cartons){
    let product=data.products.find(item=>item.id===carton.id);
    if(!product){product={id:carton.id};data.products.push(product);}
    Object.assign(product,{
      name:carton.name,nameBn:carton.nameBn,category:carton.category,visible:true,catalogHidden:false,
      description:`Printed folding carton sized for ${carton.size}. Choose matte or glossy lamination.`,
      descriptionBn:`${carton.sizeBn} রাখার জন্য প্রিন্টেড ফোল্ডিং বক্স। ম্যাট বা গ্লসি লেমিনেশন বেছে নিন।`,
      material:"Swedish board, 300 GSM",materialBn:"সুইডিশ বোর্ড, ৩০০ জিএসএম",
      dimensions:carton.size,dimensionsBn:carton.sizeBn,
      finishes:"Matte or glossy lamination",finishesBn:"ম্যাট বা গ্লসি লেমিনেশন",
      details:"Supplied in lots of 1,000 cartons. The stated size describes the item the box is intended to hold. Contact us to confirm fit if your product has unusual dimensions.",
      detailsBn:"প্রতি অর্ডারে ১,০০০টি বক্স। দেওয়া মাপটি বক্সের ভেতরে যে পণ্য রাখা হবে তার। পণ্যের আকার ভিন্ন হলে ফিট নিশ্চিত করতে যোগাযোগ করুন।",
      pricing:{enabled:true,fixed:true,fixedQuantity:true,minimum:1000,unitPrice:carton.price,setup:0},
      customization:{tiers:[],groups:[{id:"lamination",name:"Lamination",required:true,choices:[
        {id:"matte",name:"Matte",extra:0,basis:"unit"},{id:"glossy",name:"Glossy",extra:0,basis:"unit"}
      ]}]}
    });
    const bytes=readFileSync(new URL(`./catalog-photos/uploads/soap/${carton.photo}.webp`,import.meta.url));
    let cover, emptied;
    for(const album of data.portfolio){
      if(cover||(album.product&&album.product!==carton.id))continue;
      const index=album.images.findIndex(id=>Buffer.from(getPhoto.get(id)?.body||[]).equals(bytes));
      if(index<0)continue;
      const id=album.images[index];
      if(album.product===carton.id){
        album.images.splice(index,1);
        album.images.unshift(id);
        album.published=true;
        cover=album;
      }else{
        album.images.splice(index,1);
        if(!album.images.length)emptied=album;
        cover={id:randomUUID(),name:carton.name,description:"",product:carton.id,published:true,images:[id]};
      }
    }
    if(!cover){
      const id=randomUUID();
      insertPhoto.run(id,"image/webp",bytes);
      cover={id:randomUUID(),name:carton.name,description:"",product:carton.id,published:true,images:[id]};
    }
    data.portfolio=[cover,...data.portfolio.filter(album=>album!==cover&&album!==emptied)];
  }
  data.fixedRetailCartonsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.constructionCatalogV1)return;
  const legacy=new Set(["magnetic-box","drawer-box"]);
  for(const product of data.products){
    if(legacy.has(product.id)){
      product.catalogHidden=true;
      product.category="";
      continue;
    }
    const config=product.packaging;
    if(!config?.variants?.length||product.catalogHidden||product.pricing?.fixed)continue;
    const hasMagnetic=config.variants.some(variant=>variant.style==="magnetic");
    const hasDrawer=config.variants.some(variant=>variant.style==="drawer")||
      (hasMagnetic&&config.drawerDeduction!=null);
    const dimensions=config.variants[0].dimensions;
    const insert=config.variants.find(variant=>variant.cavities>0);
    for(const [style,name,exists] of [["magnetic","Rigid magnetic lid",hasMagnetic],["drawer","Rigid sliding drawer",hasDrawer]]){
      if(exists)continue;
      const id=config.variants.some(variant=>variant.id===style)?`rigid-${style}`:style;
      config.variants.push({
        id,name,style,dimensions:[...dimensions],papers:["rigid"],
        cavities:insert?.cavities||0,insertColumns:insert?.insertColumns??null,cutSheet:null,rates:null,quoteOnly:true
      });
    }
  }
  data.constructionCatalogV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.organicHoneyBoxV1)return;
  const food=data.products.find(product=>product.id==="food-box");
  if(food?.packaging&&!food.packaging.variants.some(variant=>variant.id==="kraft-tuck-top")){
    food.packaging.variants.unshift({
      id:"kraft-tuck-top",name:"Kraft tuck-top gift carton",style:"hinged",
      dimensions:[8,8,3],papers:["kraft"],cavities:0,cutSheet:null,rates:null,quoteOnly:true
    });
  }
  const expected=readFileSync(new URL("./catalog-photos/uploads/soap/08.webp",import.meta.url));
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  const emptied=new Set(),moved=[];
  for(const album of data.portfolio||[]){
    if(album.product!=="soap-box")continue;
    const originalCount=album.images.length;
    album.images=album.images.filter(id=>{
      if(!Buffer.from(getPhoto.get(id)?.body||[]).equals(expected))return true;
      if(!moved.length)moved.push({id:randomUUID(),name:"Organic food gift cartons",description:"",product:"food-box",published:album.published,images:[id]});
      return false;
    });
    if(originalCount&&!album.images.length)emptied.add(album.id);
  }
  data.portfolio=[...(data.portfolio||[]).filter(album=>!emptied.has(album.id)),...moved];
  data.organicHoneyBoxV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.photoFooterTrimsV1)return;
  // Annotated sample sheets have a contact strip below the product.
  const sheets={
    chocolate:[1,2],pbox:[1,3,4,5,7],perfume:[1,2,3,4,5,6,8,9,10,11],
    rigid:[1,2,3,4,5,6,7,8,9,10,11,12,13],saree:[1,2,3,4],soap:[1,2,3,4,5,7]
  };
  const hashPhoto=bytes=>createHash("sha256").update(bytes).digest("hex");
  const marked=new Set(Object.entries(sheets).flatMap(([folder,numbers])=>numbers.map(number=>
    hashPhoto(readFileSync(new URL(`./catalog-photos/uploads/${folder}/${String(number).padStart(2,"0")}.webp`,import.meta.url))))));
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  data.photoFooterTrims=Object.fromEntries([...new Set((data.portfolio||[]).flatMap(album=>album.images))]
    .filter(id=>{const photo=getPhoto.get(id);return photo&&marked.has(hashPhoto(photo.body));})
    .map(id=>[id,true]));
  data.photoFooterTrimsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.cleanedSareeCoverV1)return;
  const original=readFileSync(new URL("./catalog-photos/uploads/saree/04.webp",import.meta.url));
  const cleaned=readFileSync(new URL("./catalog-photos/sharee-box-clean.webp",import.meta.url));
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  let replacement;
  for(const album of data.portfolio||[]){
    if(album.product!=="sharee-combo-box")continue;
    album.images=album.images.map(id=>{
      if(!Buffer.from(getPhoto.get(id)?.body||[]).equals(original))return id;
      if(!replacement){
        replacement=randomUUID();
        db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)").run(replacement,"image/webp",cleaned);
      }
      return replacement;
    });
  }
  data.cleanedSareeCoverV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.fixedRetailFinishesV1)return;
  for(const id of ["soap-box","room-mist-box"]){
    const product=data.products.find(item=>item.id===id);
    if(!product?.pricing?.fixed)continue;
    product.customization??={tiers:[],groups:[]};
    for(const [finish,name] of [["foil","Foil print"],["uv","Spot UV"]]){
      if(product.customization.groups.some(group=>group.id===finish))continue;
      product.customization.groups.push({id:finish,name,required:false,choices:[
        {id:finish,name,extra:0,basis:"unit",sharedFinish:finish}
      ]});
    }
  }
  data.fixedRetailFinishesV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.customOrderMinimumsV1)return;
  data.rules.policy.minimumOrder??=600;
  for(const product of data.products){
    for(const variant of product.packaging?.variants||[])variant.minimum??=Math.max(600,variant.production?.minimum??1);
  }
  data.customOrderMinimumsV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.directCartonExtrasV1)return;
  for(const id of ["soap-box","room-mist-box"]){
    const product=data.products.find(item=>item.id===id);
    if(!product?.pricing?.fixed)continue;
    if(product.pricing.fixedQuantity&&product.pricing.minimum===1000){
      product.pricing.fixedQuantity=false;
      product.pricing.quantityStep=1000;
      if(product.details?.startsWith("Supplied in lots of 1,000 cartons.")&&product.detailsBn?.startsWith("প্রতি অর্ডারে ১,০০০টি বক্স।")){
        product.details=product.details.replace("Supplied in lots of 1,000 cartons. ","");
        product.detailsBn=product.detailsBn.replace("প্রতি অর্ডারে ১,০০০টি বক্স। ","");
      }
    }
    const groups=(product.customization??={tiers:[],groups:[]}).groups;
    const carton=product.packaging?.variants.find(variant=>variant.style==="carton");
    for(const [key,name,finish] of [["inside-print","Inside print","inside"],["inner-liner","Inner liner","liner"]]){
      if(groups.some(group=>group.id===key))continue;
      const pricing=carton?{constructionRate:`${carton.id}:${finish}`}:{quoteOnly:true};
      groups.push({id:key,name,required:false,choices:[{id:key,name,extra:0,basis:"unit",...pricing}]});
    }
  }
  data.directCartonExtrasV1=true;
  write(data);
});
transaction(()=>{
  const data=read();
  if(data.cleanedProductCoversV1)return;
  const covers=[
    ["room-mist-box","soap/07","room-mist-clean"],
    ["soap-box","soap/01","soap-front-clean"],
    ["soap-box","soap/03","soap-alternate-clean"],
    ["chocolate-box","chocolate/02","chocolate-clean"],
    ["jewellery-box","rigid/01","jewellery-clean"]
  ];
  const getPhoto=db.prepare("SELECT body FROM portfolio_media WHERE id=?");
  const insert=db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)");
  for(const [product,source,clean] of covers){
    const original=readFileSync(new URL(`./catalog-photos/uploads/${source}.webp`,import.meta.url));
    const replacement=readFileSync(new URL(`./catalog-photos/${clean}.webp`,import.meta.url));
    let replacementId;
    for(const album of data.portfolio||[]){
      if(album.product!==product)continue;
      album.images=album.images.map(id=>{
        if(!Buffer.from(getPhoto.get(id)?.body||[]).equals(original))return id;
        if(!replacementId){replacementId=randomUUID();insert.run(replacementId,"image/webp",replacement);}
        return replacementId;
      });
    }
  }
  data.cleanedProductCoversV1=true;
  write(data);
});
function withPrintInks(design){
  if(design.artworkColors===undefined)return design;
  const {baseColor,artworkColors}=design;
  if(typeof baseColor!=="string"||!/^#[a-f0-9]{6}$/i.test(baseColor)||
    !Number.isSafeInteger(artworkColors)||artworkColors<0||artworkColors>32){
    throw Error("Choose a base color and enter a valid artwork color count.");
  }
  const colors=artworkColors+(baseColor.toLowerCase()==="#ffffff"?0:1);
  return {...design,colors};
}
transaction(()=>{
  const data=read();
  if(data.chocolateConstructionLabelV1)return;
  const chocolate=data.products.find(product=>product.id==="chocolate-box");
  const construction=chocolate?.packaging?.variants.find(variant=>variant.id==="two-part"&&variant.style==="two-part");
  if(construction?.name==="Chocolate Box")construction.name="2 part";
  data.chocolateConstructionLabelV1=true;
  write(data);
});

transaction(()=>{
  const data=read();
  if(data.chocolateConstructionChoicesV1)return;
  const packaging=data.products.find(product=>product.id==="chocolate-box")?.packaging;
  const base=packaging?.variants.find(variant=>variant.id==="two-part");
  if(base){
    const choices=[
      {id:"corrugated",name:"Corrugated",style:"hinged",papers:["kraft","duplex","swedish"]},
      {id:"magnetic",name:"Magnetic",style:"magnetic",papers:["rigid"],previous:"Rigid magnetic lid"},
      {id:"drawer",name:"Drawer",style:"drawer",papers:["rigid"],previous:"Rigid sliding drawer"}
    ];
    for(const {previous,...choice} of choices){
      const existing=packaging.variants.find(variant=>variant.style===choice.style);
      if(existing){
        if(existing.name===previous)existing.name=choice.name;
        continue;
      }
      if(choice.style==="drawer"&&packaging.drawerDeduction!=null)continue;
      const {dimensions,cavities,insertColumns,previewColor}=base;
      packaging.variants.push({...choice,dimensions:[...dimensions],cavities,insertColumns,
        previewColor,cutSheet:null,rates:null,quoteOnly:true});
    }
  }
  data.chocolateConstructionChoicesV1=true;
  write(data);
});

transaction(()=>{
  const data=read();
  if(data.sareeFormulaEstimateV1)return;
  const product=data.products.find(item=>item.id==="sharee-combo-box");
  const paperRates={swedish:2.4,duplex:1.8,kraft:1};
  for(const variant of product?.packaging?.variants||[]){
    if(!["corrugated-two-part","swedish-two-part"].includes(variant.id)||
      variant.rates||variant.production||!variant.cutSheet||variant.cutSheet.provisional||
      !variant.papers.every(paper=>Object.hasOwn(paperRates,paper)))continue;
    variant.production={
      minimum:variant.minimum??600,extraSheets:0,preliminary:true,charges:[],
      materials:variant.papers.map(paper=>({
        paper,rate:paperRates[paper],basis:"area-per-100-sheets",
        maxColors:paper==="kraft"?1:32,lamination:paper==="kraft"?[]:["glossy","matte"]
      }))
    };
  }
  data.sareeFormulaEstimateV1=true;
  write(data);
});

transaction(()=>{
  const data=read();
  if(data.approximateBoxRatesV1)return;
  const saree=data.products.find(item=>item.id==="sharee-combo-box");
  const reference=saree?.packaging?.variants.find(item=>item.id==="swedish-two-part");
  const markup=1+data.rules.rates.markup/100;
  function bagBenchmark(config){
    const quantity=Math.max(config.policy.minimumOrder??600,1000);
    return calc({quantity,h:10,w:8,f:3,paper:0,handle:0,lamination:"none",colors:0},config).perBag/(1+config.rates.markup/100);
  }
  let bagCost;
  try{bagCost=bagBenchmark(data.rules);}
  catch{bagCost=bagBenchmark(rules);}
  if(reference){
    const sareeArea=boxSurfaceArea(reference.dimensions);
    let sareeCost=reference.rates?.base;
    if(reference.production){
      const quantity=Math.max(reference.minimum??600,reference.production.minimum);
      sareeCost=packagingEstimate(saree,{
        variant:reference.id,quantity,dimensions:reference.dimensions,
        paper:reference.papers[0],lamination:"none",colors:0
      },data.rules).total/quantity/markup;
    }
    if(sareeCost>0){
      for(const product of data.products){
        if(product.visible===false||product.catalogHidden||product.pricing?.fixed)continue;
        for(const variant of product.packaging?.variants||[]){
          if(variant.rates||variant.production)continue;
          const rigid=variant.papers.includes("rigid");
          const scaled=sareeCost*boxSurfaceArea(variant.dimensions)/sareeArea*(rigid?1.5:1);
          const base=Math.max(bagCost*.6,scaled,(product.packaging.drawerDeduction??0)+.01);
          const minimum=variant.minimum??600;
          variant.rates={base:Math.ceil(base*100)/100,liner:null,
            foil:{price:data.rules.rates.foil,minimum},uv:{price:data.rules.rates.uv,minimum}};
          variant.approximate=true;
          variant.quoteOnly=false;
        }
      }
    }
  }
  data.approximateBoxRatesV1=true;
  write(data);
});

transaction(()=>{
  const data=read();
  if(data.sharedApparelPricingV1)return;
  initializeApparelPricing(data);
  data.sharedApparelPricingV1=true;
  write(data);
});

function productEstimate(product, design, config) {
  if(design.purchase==="fixed"){
    if(product.id==="shopping-bag"||product.polyPricing)throw Error("Choose a customizable design for this product.");
    return configuredEstimate(product,design,config.rates.markup,config.rates);
  }
  design=withPrintInks(design);
  if(product.polyPricing)return polyEstimate(product.polyPricing,design);
  if (product.id==="shopping-bag" && product.studio) return calc(design,config);
  if(design.variant!==undefined && product.packaging)return packagingEstimate(product,design,config);
  return configuredEstimate(product,design,config.rates.markup,config.rates);
}
const attempts = new Map();
const orderAttempts = new Map();
function publicEstimate({total,perBag,perUnit,preliminary,approximate}){return {total,...(perBag===undefined?{perUnit}:{perBag}),...(preliminary?{preliminary:true}:{}),...(approximate?{approximate:true}:{})};}
function allowOrderAttempt(ip,now=Date.now()) {
  if(orderAttempts.size>=10000){
    for(const [address,record] of orderAttempts)if(record.until<=now)orderAttempts.delete(address);
    if(orderAttempts.size>=10000&&!orderAttempts.has(ip))return false;
  }
  const current=orderAttempts.get(ip);
  if(!current||current.until<=now){orderAttempts.set(ip,{count:1,until:now+60000});return true;}
  if(current.count>=12)return false;
  current.count++;return true;
}
const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".webp":"image/webp", ".png":"image/png", ".woff2":"font/woff2" };
function send(res, value, status=200) { res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}); res.end(JSON.stringify(value)); }
class RequestError extends Error {
  constructor(status,message){
    super(message);
    this.status=status;
  }
}

async function body(req, limit=100000) {
  let size=0, chunks=[];
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size+=chunk.length;
    if(size>limit){
      req.resume();
      throw new RequestError(413,"Request is too large.");
    }
    chunks.push(chunk);
  }
  let value;
  try{value=JSON.parse(size?Buffer.concat(chunks,size).toString("utf8"):"{}");}
  catch{throw new RequestError(400,"Send a valid JSON object.");}
  if(!value||typeof value!=="object"||Array.isArray(value))throw new RequestError(400,"Send a valid JSON object.");
  return value;
}
const {handleCustomer,customerSession}=customerAccounts({db,body,send,hash,passwordHash,verifies,transaction});
function htmlText(value) {
  return String(value).replace(/[&<>"']/g,character=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
}
const standaloneConstructions=new Set(["magnetic-box","drawer-box"]);
const storefrontProducts=data=>data.products.filter(item=>item.visible!==false&&!standaloneConstructions.has(item.id));
function productPhoto(data,product) {
  const gallery=publicPhotoAlbums(data).find(post=>post.product===product.id);
  return gallery?portfolioPhotoPath(gallery.images[0],data.photoFooterTrims):"";
}
const collectionBannerPhotos={
  apparel:"/banner-collection-apparel.webp",
  care:"/banner-collection-care.webp",
  gifting:"/banner-collection-gifting.webp"
};
const studioBannerPhotos={
  "shopping-bag":collectionBannerPhotos.apparel,
  "panjabi-box":collectionBannerPhotos.apparel,
  "sharee-combo-box":collectionBannerPhotos.apparel,
  "attor-perfume-combo":collectionBannerPhotos.care,
  "room-mist-box":collectionBannerPhotos.care,
  "soap-box":collectionBannerPhotos.care,
  "food-box":collectionBannerPhotos.gifting,
  "chocolate-box":collectionBannerPhotos.gifting,
  "jewellery-box":collectionBannerPhotos.gifting
};
transaction(()=>{
  const data=read();
  if(data.studioBannersV1)return;
  data.previousHeroVersion=db.prepare("SELECT version FROM brand_assets WHERE kind='hero'").get()?.version??null;
  data.site={...data.site,heroProduct:"shopping-bag",showBuiltInSlides:true};
  data.studioBannersV1=true;
  write(data);
});
function storefrontSettings(data) {
  const site={...siteDefaults,...data.site,theme:{...siteThemeDefaults,...data.site?.theme}};
  if(site.intro==="Design paper bags, boxes and printed packaging around your product. Choose the size, materials and finishes, then get a price or request a quote.")site.intro=siteDefaults.intro;
  const assets=Object.fromEntries(db.prepare("SELECT kind,version FROM brand_assets").all()
    .filter(({kind,version})=>kind!=="hero"||version!==data.previousHeroVersion)
    .map(({kind,version})=>[kind,`/api/site-assets/${kind}?v=${version}`]));
  const collections=Object.fromEntries(Object.entries(collectionBannerPhotos).map(([key,fallback])=>[key,assets[`collection-${key}`]||fallback]));
  const bannerPhotos=Object.fromEntries(Object.entries(studioBannerPhotos).map(([product,file])=>[
    product,collections[Object.keys(collectionBannerPhotos).find(key=>collectionBannerPhotos[key]===file)]||file
  ]));
  const heroImage=assets.hero||(Object.hasOwn(bannerPhotos,site.heroProduct)?bannerPhotos[site.heroProduct]:collections.apparel);
  return {...site,logo:assets.logo||"",heroImage,hasCustomHero:!!assets.hero,bannerPhotos,collectionBannerPhotos:collections};
}
const storefrontHeader=(site,language)=>`<header class="header"><nav class="desktop-header-nav"><a href="/shop">${icon("box")}${translate("Products",language)}</a><a class="studio-nav" href="/studio">${icon("sliders")}${translate("Design Studio",language)}</a></nav>${headerTools(language)}${mobileNavigation(language)}<a class="brand" href="/"><img width="480" height="218" src="${htmlText(site.logo||"/brand-logo-128.webp")}" alt="Print X Packaging"></a></header>`;
function customizationEstimate(product,rules){
  if(product.pricing?.fixed)return undefined;
  const {polyPricing,packaging,pricing}=product;
  const designs=[];
  if(product.id==="shopping-bag"&&product.studio){
    designs.push({quantity:Math.max(rules.policy.minimumOrder??600,1000),h:10,w:8,f:3,paper:0,handle:0,lamination:"none",colors:0,dimensions:[10,8,3]});
  }else if(polyPricing){
    designs.push({quantity:polyPricing.minimum,width:10,length:13,thickness:polyPricing.thicknesses[0],colors:0,dimensions:[10,13]});
  }else{
    for(const variant of packaging?.variants||[]){
      if(!variant.rates&&!variant.production)continue;
      const quantity=Math.max(variant.minimum??600,variant.production?.minimum??1);
      designs.push({quantity,variant:variant.id,dimensions:variant.dimensions,
        paper:variant.production?variant.papers[0]:undefined,lamination:"none",colors:0});
    }
    if(pricing?.enabled){
      const groups=resolvePurchaseGroups(product.customization?.groups||[],rules.rates,false,packaging?.variants);
      const selections={};
      let quantity=pricing.minimum;
      for(const group of groups.filter(item=>item.required)){
        const choice=group.choices.find(item=>!item.quoteOnly);
        if(!choice)break;
        selections[group.id]=choice.id;
        quantity=Math.max(quantity,choice.minimum??0);
      }
      if(groups.every(group=>!group.required||Object.hasOwn(selections,group.id)))designs.push({quantity,selections});
    }
  }
  let preliminary;
  for(const design of designs){
    try{
      const estimate=productEstimate(product,design,rules);
      if(estimate.total<=0)continue;
      const summary={total:estimate.total,unit:estimate.perUnit??estimate.perBag,
        quantity:design.quantity,dimensions:design.dimensions,variant:design.variant,selections:design.selections,preliminary:estimate.preliminary||undefined,approximate:estimate.approximate||undefined,
        construction:packaging?.variants.find(item=>item.id===design.variant)?.name};
      if(!estimate.preliminary)return summary;
      preliminary??=summary;
    }catch(error){
      if(error.constructor!==Error)throw error;
      // A sample can exceed a configured production limit; try the next eligible construction.
    }
  }
  return preliminary;
}
function catalogPayload(data) {
  return {products:storefrontProducts(data).map(({pricing,customization,packaging,polyPricing,...product})=>({
    ...product,customEstimate:customizationEstimate({...product,pricing,customization,packaging,polyPricing},data.rules),polyPricing:polyPricing&&{minimum:polyPricing.minimum,thicknesses:polyPricing.thicknesses,receiptPocket:polyPricing.receiptPocket&&{thickness:polyPricing.receiptPocket.thickness}},packaging:publicPackaging(packaging),pricing:pricing&&{enabled:pricing.enabled,minimum:pricing.minimum,fixed:pricing.fixed===true},
    ...(pricing?.fixed&&pricing.enabled&&pricing.unitPrice>0?{fixedPurchase:{unitPrice:pricing.unitPrice,minimum:pricing.minimum,quantityStep:pricing.quantityStep??1,fixedQuantity:pricing.fixedQuantity===true,groups:resolvePurchaseGroups(customization?.groups||[],data.rules.rates,true,packaging?.variants)}}:{}),
    customization:customization&&{groups:(customization.groups||[]).map(({choices,...group})=>({...group,choices:choices.map(({id,name})=>({id,name}))}))}
  })),photoFooterTrims:data.photoFooterTrims,site:storefrontSettings(data),policies:policyLinks(data),portfolio:publicPhotoAlbums(data),contact:data.contact,banners:published(data,Date.now()).map(banner=>({...banner,photo:Object.hasOwn(studioBannerPhotos,banner.imageProduct)?studioBannerPhotos[banner.imageProduct]:""})),
    options:{bagMinimum:data.rules.policy.minimumOrder,artwork:data.rules.artwork,papers:data.rules.papers.map(({name,lamination})=>({name,lamination})),handles:data.rules.handles.map(({name})=>name),
      extras:data.rules.extras.map(({name,active})=>({name,active}))}};
}
function publicCatalogMarkup(path,data,product,language) {
  const rawSite=storefrontSettings(data);
  const site={...rawSite,...localeRecord(rawSite,language,["headline","intro","catalogTitle","catalogIntro"])};
  const header=storefrontHeader(site,language);
  const t=key=>translate(key,language);
  const localProduct=item=>({...item,...localeRecord(item,language,productFields)});
  if(path.startsWith("/products/")){
    if(!product)return header+`<section class="product-page"><h1>${t("Product unavailable")}</h1><a class="button btn btn-primary" href="/shop">${t("Browse products")}</a></section>`;
    product=localProduct(product);
    const fixed=product.pricing?.fixed&&product.pricing.enabled&&product.pricing.unitPrice>0;
    const studioHref=id=>`/studio?product=${encodeURIComponent(id)}`;
    const gallery=catalogVisual(productPhoto(data,product),product.name,"detail-main-image");
    const currency=new Intl.NumberFormat(language==="bn"?"bn-BD":"en-BD",{style:"currency",currency:"BDT",currencyDisplay:"narrowSymbol"});
    const specs=customizationProductInformation({...product,packaging:publicPackaging(product.packaging),fixedPurchase:fixed},t,
      {papers:data.rules.papers,handles:data.rules.handles.map(item=>item.name),extras:data.rules.extras},studioHref);
    return header+`<section class="product-page"><a class="back-link" href="/shop">${t("All products")}</a><div class="product-detail">
      <div class="product-detail-gallery">${gallery}</div><div class="product-detail-copy"><h1>${htmlText(product.name)}</h1>
      <p>${htmlText(product.description)}</p>${fixed?`<p><strong>${currency.format(product.pricing.unitPrice/100)} · ${t("Per unit")}</strong></p>`:
        `${catalogEstimateMarkup(customizationEstimate(product,data.rules),t,value=>currency.format(value),language,true)}<a class="button btn btn-primary" href="${studioHref(product.id)}">${t("Customize")}</a>`}</div>
      ${specs}${productInformation(product,language)}</div></section>`;
  }
  const products=storefrontProducts(data).map(localProduct).map(item=>({
    ...item,customEstimate:customizationEstimate(item,data.rules),packaging:publicPackaging(item.packaging),fixedPurchase:!item.polyPricing&&item.pricing?.fixed&&item.pricing.enabled&&item.pricing.unitPrice>0?{unitPrice:item.pricing.unitPrice,minimum:item.pricing.minimum,fixedQuantity:item.pricing.fixedQuantity===true}:undefined
  }));
  const currency=new Intl.NumberFormat(language==="bn"?"bn-BD":"en-BD",{style:"currency",currency:"BDT",currencyDisplay:"narrowSymbol"});
  const mode=path==="/search"?"search":path==="/catalog"?"custom":
    path==="/ready-to-order"?"ready":"preview";
  const title={custom:"Custom packaging catalog",ready:"Ready to order",search:"Search results"}[mode];
  const sections=catalogPurchaseSections(products,{mode,home:path==="/",showcaseEnabled:site.showCustomizationShowcase,
    bagOptions:{papers:data.rules.papers,handles:data.rules.handles.map(item=>item.name),extras:data.rules.extras},
    photoFor:item=>productPhoto(data,item),translate:t,language,currency:value=>currency.format(value),
    productHref:id=>`/products/${encodeURIComponent(id)}`,studioHref:id=>`/studio?product=${encodeURIComponent(id)}`
  });
  return header+`
    ${path==="/"?`<section class="banner-slider${site.heroImage?" has-banner-photos":""}" aria-label="Packaging highlights"><div class="banner-content${site.heroImage?" slide-with-photo":""}"><div class="banner-copy"><h1>${htmlText(site.headline)}</h1><p>${htmlText(site.intro)}</p>${bannerActions(t)}</div>${bannerVisual(site.heroImage)}</div></section>`:""}
    ${path==="/"?storefrontQuickLinks(t):""}
    <section class="catalog-section" id="products"><div class="catalog-heading catalog-toolbar"><div><${path==="/"?"h2":"h1"}>${htmlText(title?t(title):site.catalogTitle)}</${path==="/"?"h2":"h1"}>${mode==="preview"?`<p>${htmlText(site.catalogIntro)}</p>`:""}</div></div>${sections}</section>`;
}
const handleCheckout=checkoutRoutes({db,read,write,body,send,hash,transaction,estimate:productEstimate,allowed:allowOrderAttempt,audit,customerSession});
const server = createServer(async (req,res) => {
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url = new URL(req.url,"http://localhost");
    const path = url.pathname;
    if(path==="/account"||path==="/reset-password"||path==="/verify-email"||path.startsWith("/account/"))res.setHeader("Referrer-Policy","no-referrer");
    if(path==="/robots.txt"||path==="/sitemap.xml"){
      const isSitemap=path==="/sitemap.xml";
      const data=isSitemap?read():null;
      res.writeHead(200,{"Content-Type":isSitemap?"application/xml; charset=utf-8":"text/plain; charset=utf-8","Cache-Control":"public, max-age=300"});
      res.end(isSitemap?sitemap(storefrontProducts(data),data.articles||[],policyLinks(data),htmlText):robots);
      return;
    }
    const secure = process.env.NODE_ENV === "production" || process.env.SECURE_COOKIES === "true";
    if (!path.startsWith("/api/")) {
      const script=path.match(/^\/assets\/(app|admin|admin-box-pricing|definitions|language|footer|icons|catalog-content|cart|checkout|customer-portal|artwork-colors|select-menu|packaging-preview|preview-artwork|studio-renderer)\.js$/);
      if(path==="/categories"){
        const lang=url.searchParams.get("lang");
        const location=["en","bn"].includes(lang)?`/shop?lang=${lang}`:"/shop";
        res.writeHead(302,{Location:location});res.end();return;
      }
      const productRoute=path.match(/^\/products\/([a-z0-9-]+)$/i);
      const catalogRoute=path==="/"||path==="/shop"||path==="/catalog"||path==="/ready-to-order"||path==="/search"||productRoute;
      const appRoute=["/admin","/studio","/account","/cart","/checkout","/order-confirmation","/payment-result","/order-tracking","/login","/register","/verify-email","/forgot-password","/reset-password"].includes(path)||/^\/account\/(profile|addresses|orders|designs|wishlist|quotations|invoices|requests)(\/[a-f0-9-]{36})?$/.test(path);
      const informationRoute=Object.hasOwn(publicPageTitles,path)||path==="/404"||(!catalogRoute&&!appRoute&&!script&&!path.includes("."));
      const name = script ? "/"+script[1]+".js" : catalogRoute||appRoute||informationRoute ? "/index.html" : path;
      if (!/^\/(?:styles\/)?[a-zA-Z0-9_.-]+$/.test(name) || !mime[name.slice(name.lastIndexOf("."))]) return send(res,{error:"Not found."},404);
      try {
        const file=new URL("../public"+name,import.meta.url);
        if(name!=="/index.html"){
          const info=await stat(file);
          const etag=`W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
          const headers={"Cache-Control":"public, max-age=300","ETag":etag};
          if(req.headers["if-none-match"]===etag){
            res.writeHead(304,{...headers,"Vary":"Accept-Encoding"});
            res.end();
            return;
          }
          const content=await readFile(file);
          await sendPageAsset(req,res,200,content,{...headers,"Content-Type":mime[name.slice(name.lastIndexOf("."))]});
          return;
        }
        let content = await readFile(file,"utf8");
        let status=200;
        let metadata={indexable:false};
        const language=path==="/admin"?"en":customerLanguage(url.searchParams.get("lang"),req.headers.cookie);
        content=content.replace('lang="en"',`lang="${language}"`)
          .replace("Skip to content",translate("Skip to content",language))
          .replace(">Loading</span>",`>${translate("Loading",language)}</span>`)
          .replace("Enable JavaScript to use this page.",translate("Enable JavaScript to use this page.",language));
        if(path!=="/admin"&&cookiePreference(req.headers.cookie)==="functional"&&["en","bn"].includes(url.searchParams.get("lang"))){
          res.setHeader("Set-Cookie",`site_lang=${language}; Path=/; Max-Age=31536000; SameSite=Lax${secure?"; Secure":""}`);
        }
        const pageData=read();
        const theme=pageData.site?.theme;
        if(theme&&Object.keys(siteThemeDefaults).every(key=>/^#[a-f0-9]{6}$/i.test(theme[key]||""))){
          content=content.replace("</head>",`<style>:root{--brand-action:${theme.actionColor};--feature-bg:${theme.bannerColor};--ui-bg:${theme.pageColor}}</style></head>`);
        }
        if(informationRoute){
          const data=pageData,site=storefrontSettings(data);
          const editorial=editorialPage(path,data,htmlText);
          if(!Object.hasOwn(publicPageTitles,path)&&!editorial)status=404;
          const title=editorial?.title||publicPageTitles[path]||"Page not found";
          metadata={title:translate(title,language),article:editorial,indexable:status===200};
          content=content.replace(/<main id="main">[\s\S]*?<\/main>/,()=>`<main id="main" class="storefront" data-information-page>${storefrontHeader(site,language)}${editorial?.markup||publicPage(path,data,htmlText,language)}${footerMarkup(data.contact,language,site.logo,policyLinks(data))}</main>`);
        }
        if(catalogRoute){
          const data=pageData;
          const product=productRoute&&storefrontProducts(data).find(item=>item.id===productRoute[1]);
          if(productRoute&&!product)status=404;
          const site=storefrontSettings(data);
          metadata={
            title:translate({"/":"Custom packaging in Bangladesh","/shop":"Packaging products","/catalog":"Custom packaging catalog","/ready-to-order":"Ready to order","/search":"Search results"}[path]||"Product unavailable",language),
            product,image:product?productPhoto(data,product):site.heroImage,indexable:status===200&&path!=="/search"
          };
          const preload=path==="/"&&site.heroImage?`<link rel="preload" as="image" fetchpriority="high" href="${htmlText(site.heroImage)}">`:"";
          const payload=JSON.stringify(catalogPayload(data)).replaceAll("<","\\u003c");
          const html=content.replace("</head>",preload+'</head>').replace("</body>",()=>`<script type="application/json" id="catalog-data">${payload}</script></body>`);
          content=html.replace(/<main id="main">[\s\S]*?<\/main>/,()=>`<main id="main" class="storefront">${publicCatalogMarkup(path,data,product,language)}${footerMarkup(data.contact,language,site.logo,policyLinks(data))}</main>`);
        }
        if(path==="/studio")metadata={title:translate("Design Studio",language),indexable:!url.searchParams.has("product")};
        content=content.replace("<title>Print X Packaging</title>",()=>seoHead({
          path,language,escape:htmlText,...metadata
        }));
        await sendPageAsset(req,res,status,content,{"Content-Type":mime[".html"],"Cache-Control":"no-cache","Vary":"Cookie"});
      } catch(error) {
        if(error.code==="ENOENT")send(res,{error:"Not found."},404);
        else {
          console.error("Print X page rendering failed:",error.code||error.name);
          res.writeHead(503,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Retry-After":"60"});
          res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page unavailable | Print X Packaging</title><link rel="stylesheet" href="/styles/bootstrap.min.css?v=5.3.8"></head><body><main class="container py-5"><h1>Page temporarily unavailable</h1><p>Please try again in a moment.</p><a class="btn btn-dark" href="/">Back to homepage</a></main></body></html>');
        }
      }
      return;
    }
    const method = req.method;
    if (method !== "GET" && req.headers["sec-fetch-site"]==="cross-site") return send(res,{error:"Origin rejected."},403);
    if (method !== "GET" && req.headers.origin) {
      const origin = new URL(req.headers.origin);
      if (origin.host !== req.headers.host && !process.env.APP_ORIGINS?.split(",").includes(origin.origin)) return send(res,{error:"Origin rejected."},403);
    }
    const mediaId = path.match(/^\/api\/portfolio-media\/([a-f0-9-]{36})$/)?.[1];
    if (mediaId && method === "GET") {
      const row=db.prepare("SELECT mime,body FROM portfolio_media WHERE id=?").get(mediaId);
      if (!row || !(read().portfolio || []).some(post=>post.published && post.images.includes(mediaId))) return send(res,{error:"Photo unavailable."},404);
      res.writeHead(200,{"Content-Type":row.mime,"Cache-Control":"public, max-age=300"});
      res.end(row.body); return;
    }
    const brandKind = path.match(/^\/api\/site-assets\/(logo|hero|collection-apparel|collection-care|collection-gifting)$/)?.[1];
    if(brandKind&&method==="GET"){
      const asset=db.prepare("SELECT version,body FROM brand_assets WHERE kind=?").get(brandKind);
      if(!asset)return send(res,{error:"Image unavailable."},404);
      const cache=url.searchParams.get("v")===asset.version?"public, max-age=31536000, immutable":"no-cache";
      res.writeHead(200,{"Content-Type":"image/webp","Cache-Control":cache});
      res.end(asset.body);return;
    }
    if(path.startsWith("/api/checkout/"))return await handleCheckout(req,res,path);
    if(path==="/api/customer/requests"){
      const customer=customerSession(req);
      if(!customer)return send(res,{error:"Sign in to continue."},401);
      if(method==="GET"){
        const rows=(read().customRequests||[]).filter(row=>row.customerAccount===customer.id);
        return send(res,rows.map(({id,product,quantity,brief,date,status})=>({id,product,quantity,brief,date,status})));
      }
      if(method!=="POST")return send(res,{error:"Not found."},404);
      const input=await body(req,4096),key=req.headers["idempotency-key"];
      const brief=typeof input.brief==="string"?input.brief.trim():"";
      if(!/^[a-f0-9-]{36}$/i.test(key||"")||!brief||brief.length>1000||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>1000000){
        return send(res,{error:"Enter your quantity and describe your customization."},400);
      }
      const signature=hash(JSON.stringify(input));
      const id=transaction(()=>{
        const prior=db.prepare("SELECT actor,hash,record FROM actions WHERE id=?").get(key);
        if(prior){
          if(prior.actor!==customer.id||prior.hash!==signature)throw Error("Request ID is already in use.");
          return prior.record;
        }
        const data=read(),product=data.products.find(item=>item.id===input.product&&item.visible!==false);
        if(!product)throw Error("Choose an available product.");
        data.customRequests??=[];
        if(data.customRequests.filter(item=>item.customerAccount===customer.id&&item.status!=="Closed").length>=20)throw Error("You have too many open requests.");
        const id=randomUUID();
        data.customRequests.push({id,customerAccount:customer.id,customer:customer.name,email:customer.email,product:product.name,
          quantity:input.quantity,brief,date:new Date().toISOString(),status:"Received"});
        write(data);
        db.prepare("INSERT INTO actions VALUES(?,?,?,?)").run(key,customer.id,signature,id);
        return id;
      });
      return send(res,{id},201);
    }
    if(path==="/api/customer/orders"&&method==="GET"){
      const customer=customerSession(req);
      if(!customer)return send(res,{error:"Sign in to continue."},401);
      const data=read();
      return send(res,data.orders.filter(order=>order.customerAccount===customer.id).map(order=>{
        const {id,date,product,quantity,subtotal,delivery,discount,fulfillment,payment,tracking}=order;
        return {id,date,product,quantity,subtotal,delivery,discount,fulfillment,payment,tracking};
      }));
    }
    if(path==="/api/customer/quotations"&&method==="GET"){
      const customer=customerSession(req);
      if(!customer)return send(res,{error:"Sign in to continue."},401);
      return send(res,read().quotes.filter(quote=>quote.email?.toLowerCase()===customer.email&&quote.status!=="Draft")
        .map(({id,date,product,quantity,subtotal,status})=>({id,date,product,quantity,subtotal,status})));
    }
    if(path.startsWith("/api/customer/"))return await handleCustomer(req,res,path);
    if (path === "/api/health" && method === "GET"){
      try{
        db.prepare("SELECT id FROM state WHERE id=1").get();
        return send(res,{status:"ok"});
      }catch{
        return send(res,{status:"unavailable"},503);
      }
    }
    if (path === "/api/catalog" && method === "GET") return send(res,catalogPayload(read()));
    if (path === "/api/estimate" && method === "POST") return send(res,publicEstimate(calc(withPrintInks(await body(req)),read().rules)));
    if (path === "/api/product-estimate" && method === "POST") {
      const input=await body(req), data=read();
      const product=data.products.find(item=>item.visible!==false && item.id===input.product);
      if(!product)throw Error("Choose a product.");
      return send(res,publicEstimate(productEstimate(product,input,data.rules)));
    }
    if (path === "/api/design-orders" && method === "POST") {
      if(!allowOrderAttempt(req.socket.remoteAddress))return send(res,{error:"Too many attempts. Try again in a minute."},429);
      const input=await body(req), key=req.headers["idempotency-key"];
      const name=typeof input.name==="string"?input.name.trim():"";
      const email=typeof input.email==="string"?input.email.trim():"";
      const phone=typeof input.phone==="string"?input.phone.trim():"";
      if (!/^[a-f0-9-]{36}$/i.test(key||"") || !name || name.length>120 || email.length>254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (phone && !/^\+?[\d ()-]{7,24}$/.test(phone))) throw Error("Check your contact details.");
      const signature=hash(JSON.stringify(input));
      const result=transaction(()=>{
        const existing=db.prepare("SELECT * FROM actions WHERE id=?").get(key);
        if (existing) {
          if(existing.actor!=="storefront" || existing.hash!==signature) throw Error("Request ID is already in use.");
          return existing.record;
        }
        const data=read(), product=data.products.find(item=>item.visible!==false && item.id===(input.product||"shopping-bag"));
        if(!product)throw Error("This design is currently unavailable.");
        if(input.design?.extras!==undefined && (!Array.isArray(input.design.extras) || input.design.extras.length>60 ||
          !input.design.extras.every(Number.isSafeInteger))) throw Error("Check the additional options.");
        const design=withPrintInks(input.design||{});
        const estimate=productEstimate(product,design,data.rules);
        if(estimate.preliminary)throw Error("Confirm the remaining production costs before ordering.");
        const subtotal=Math.round(estimate.total*100);
        if(subtotal!==input.expectedSubtotal)throw Error("Pricing changed. Refresh your estimate before placing the order.");
        const date=new Date().toISOString();
        const id=change(data,"order",{customer:name,email,product:product.name,quantity:input.design.quantity,subtotal},randomUUID(),date);
        const order=data.orders.at(-1);
        order.phone=phone;
        order.source="Design Studio";
        order.customerAccount=customerSession(req)?.id;
        if(product.id==="shopping-bag")order.design={
          h:input.design.h,w:input.design.w,f:input.design.f,colors:design.colors,baseColor:/^#[a-f0-9]{6}$/i.test(input.design.baseColor||"")?input.design.baseColor:undefined,
          paper:data.rules.papers[input.design.paper].name,handle:data.rules.handles[input.design.handle].name,
          lamination:input.design.lamination,foil:input.design.foil===true,uv:input.design.uv===true,autolock:input.design.autolock===true,
          extras:(input.design.extras||[]).map(index=>data.rules.extras[index].name),estimate
        };
        if(product.id!=="shopping-bag"){
          const brief=typeof input.design.brief==="string"?input.design.brief.trim().slice(0,1000):"";
          order.requirements=[brief,...(estimate.selected||[]).map(choice=>choice.group+": "+choice.option)].filter(Boolean).join("\n");
        }
        audit(data,{email:"storefront"},"design-order",id);
        write(data);
        db.prepare("INSERT INTO actions VALUES(?,?,?,?)").run(key,"storefront",signature,id);
        return id;
      });
      return send(res,{id:result},201);
    }
    if (path === "/api/login" && method === "POST") {
      const input = await body(req);
      const limitKey = req.socket.remoteAddress;
      if(attempts.size>=10000){
        for(const [key,record] of attempts)if(record.until<=Date.now())attempts.delete(key);
        if(attempts.size>=10000&&!attempts.has(limitKey))return send(res,{error:"Too many attempts. Try again in 15 minutes."},429);
      }
      const current = attempts.get(limitKey);
      if (current?.until > Date.now() && current.count >= 12) return send(res,{error:"Too many attempts. Try again in 15 minutes."},429);
      attempts.set(limitKey,current?.until > Date.now() ? { ...current,count:current.count+1 } : {count:1,until:Date.now()+900000});
      const row = db.prepare("SELECT * FROM users WHERE email=?").get(String(input.email).toLowerCase());
      if (!row || typeof input.password !== "string" || input.password.length > 128 || !await verifies(input.password,row.password)) return send(res,{error:"Invalid email or password."},401);
      const token = randomBytes(32).toString("hex");
      db.prepare("DELETE FROM sessions WHERE until<?").run(Date.now());
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hash(token),row.email,Date.now()+86400000);
      res.setHeader("Set-Cookie","printx="+token+"; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400"+(secure ? "; Secure" : ""));
      return send(res,{email:row.email,name:row.name,role:row.role});
    }
    const user = userFor(req);
    if (!user) return send(res,{error:"Sign in to continue."},401);
    if (path === "/api/session") return send(res,user);
    if (path === "/api/logout" && method === "POST") {
      const token = staffToken(req);
      db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
      res.setHeader("Set-Cookie","printx=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"+(secure ? "; Secure" : ""));
      return send(res,{ok:true});
    }
    if(path==="/api/site-assets"&&method==="POST"){
      if(!allowed(user.role,"catalog"))return send(res,{error:"Access denied."},403);
      const {kind,image}=await body(req,1450000);
      if(!["logo","hero","collection-apparel","collection-care","collection-gifting"].includes(kind))throw Error("Select the logo or a homepage banner.");
      let bytes;
      if(image!==null){
        if(typeof image!=="string"||! /^[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error("Select a supported image.");
        bytes=Buffer.from(image,"base64");
        if(bytes.length>1e6||bytes.length<12||bytes.toString("ascii",0,4)!=="RIFF"||bytes.toString("ascii",8,12)!=="WEBP")throw Error("The optimized WebP image must be under 1 MB.");
      }
      transaction(()=>{
        if(bytes)db.prepare("INSERT OR REPLACE INTO brand_assets VALUES(?,?,?)").run(kind,hash(bytes).slice(0,16),bytes);
        else db.prepare("DELETE FROM brand_assets WHERE kind=?").run(kind);
        const data=read();audit(data,user,"brand-image",kind);write(data);
      });
      return send(res,{ok:true});
    }
    if (path === "/api/portfolio" && method === "POST") {
      if (!allowed(user.role,"catalog")) return send(res,{error:"Access denied."},403);
      const input=await body(req,5600000);
      const {id,name,description,product,published,photos}=input;
      if (typeof name!=="string" || !name.trim() || name.length>120 || typeof description!=="string" ||
          description.length>1500 || !Array.isArray(photos) || photos.length>4) throw Error("Check the caption and select up to four photos.");
      const images=photos.map(photo=>{
        if (typeof photo!=="string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo)) throw Error("Choose a valid JPEG photo.");
        const bytes=Buffer.from(photo,"base64");
        if (bytes.length<4 || bytes.length>1000000 || bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255) throw Error("Each optimized JPEG must be under 1 MB.");
        return bytes;
      });
      const key=transaction(()=>{
        const data=read();
        data.portfolio??=[];
        const prior=data.portfolio.find(post=>post.id===id);
        if(id && !prior)throw Error("Choose an existing post.");
        if(!data.products.some(item=>item.id===product))throw Error("Choose a product type.");
        if(!prior && !images.length)throw Error("Add at least one past-work photo.");
        const ids=images.map(bytes=>{
          const media=randomUUID();
          db.prepare("INSERT INTO portfolio_media VALUES(?,?,?)").run(media,"image/jpeg",bytes);
          return media;
        });
        const post={id:prior?.id||randomUUID(),name:name.trim(),description:description.trim(),product,published:published===true,images:ids.length?ids:prior.images};
        if(prior){
          if(ids.length)for(const media of prior.images)db.prepare("DELETE FROM portfolio_media WHERE id=?").run(media);
          Object.assign(prior,post);
        }else data.portfolio.push(post);
        audit(data,user,"portfolio",post.id);
        write(data);
        return post.id;
      });
      return send(res,{id:key});
    }
    if (path === "/api/admin" && method === "GET") {
      const d = read(), can = (area) => allowed(user.role,area);
      const allowOrders = can("orders") || can("finance");
      return send(res,{
        orders:allowOrders ? d.orders : [], stock:can("inventory") ? d.stock : [], movements:can("inventory") ? d.movements : [],
        suppliers:can("inventory") ? d.suppliers : [], purchases:can("inventory") ? d.purchases : [],
        buyers:can("wholesale") ? d.buyers : [], priceList:can("wholesale") ? d.priceList : [], quotes:can("wholesale") ? d.quotes : [],
        banners:can("marketing") ? d.banners : [], discounts:can("marketing") ? d.discounts : [],
        shipping:can("finance") ? d.shipping : d.shipping.filter(r=>r.enabled).map(({id,name})=>({id,name})),
        methods:can("finance") ? d.methods : d.methods.filter(r=>r.enabled).map(({id,name})=>({id,name})),
        cod:d.cod, contact:can("marketing") || can("wholesale") ? d.contact : undefined, products:can("catalog") ? d.products : [],
        site:can("catalog") ? storefrontSettings(d) : undefined,
        portfolio:can("catalog") ? (d.portfolio||[]) : [],
        articles:can("marketing")?(d.articles||[]):[],customRequests:can("orders")?(d.customRequests||[]):[],
        rules:can("catalog") ? d.rules : undefined, polyRuleFields:can("catalog")?polyRuleFields:undefined, audit:can("admin") ? d.audit : [],
        staff:can("admin") ? db.prepare("SELECT email,name,role FROM users").all() : [],
        integrations:can("admin") ? db.prepare("SELECT kind,provider,updated,0 AS verified FROM integrations").all() : []
      });
    }
    if (path === "/api/admin" && method === "POST") {
      const input = await body(req), { action, values } = input;
      if (!Object.hasOwn(permissions,action) || !allowed(user.role,permissions[action])) return send(res,{error:"Access denied."},403);
      const key = req.headers["idempotency-key"];
      if (typeof key !== "string" || !/^[a-f0-9-]{36}$/i.test(key)) return send(res,{error:"A request ID is required."},400);
      const signature = hash(JSON.stringify(input));
      const result = transaction(() => {
        const existing = db.prepare("SELECT * FROM actions WHERE id=?").get(key);
        if (existing) {
          if (existing.actor !== user.email || existing.hash !== signature) throw Error("Request ID is already in use.");
          return existing.record;
        }
        const data = read();
        let record;
        if (action === "pricing") {
          validateRules(values);
          for(const machine of values.machines){
            if(machine.overridePrint===undefined)continue;
            if(typeof machine.overridePrint!=="boolean"||typeof machine.printByColor!=="boolean"||
              typeof machine.printByUnit!=="boolean"||!Number.isSafeInteger(machine.machinePrintBatch)||
              machine.machinePrintBatch<1||machine.machinePrintBatch>1000000)throw Error("Check the press billing options.");
          }
          if(["printBatch","cuttingBatch","labourBatch"].some(key=>values.policy[key]<=0)||values.papers.some(item=>item.pack<=0))
            throw Error("Batch and pack sizes must be greater than zero.");
          data.rules=values;record="bag";
        }
        else record = change(data,action,values,randomUUID(),new Date().toISOString(),user.email);
        audit(data,user,action,record);
        write(data);
        db.prepare("INSERT INTO actions VALUES(?,?,?,?)").run(key,user.email,signature,record);
        return record;
      });
      return send(res,{id:result});
    }
    if (path === "/api/profile" && method === "POST") {
      const input = await body(req);
      if (input.newPassword) {
        const saved = db.prepare("SELECT password FROM users WHERE email=?").get(user.email).password;
        if (typeof input.newPassword !== "string" || input.newPassword.length < 12 || input.newPassword.length > 128 ||
          typeof input.oldPassword !== "string" || input.oldPassword.length > 128 || !await verifies(input.oldPassword,saved)) throw Error("Check the current password and use 12–128 characters for the new password.");
        const next = await passwordHash(input.newPassword);
        transaction(() => {
          if (!db.prepare("UPDATE users SET password=? WHERE email=? AND password=?").run(next,user.email,saved).changes) throw Error("The password changed. Sign in again.");
          db.prepare("DELETE FROM sessions WHERE email=?").run(user.email);
        });
      } else db.prepare("UPDATE users SET name=? WHERE email=?").run(String(input.name).slice(0,120),user.email);
      return send(res,{ok:true});
    }
    if (["/api/staff","/api/integrations"].includes(path) && method === "POST") {
      if (user.role !== "admin") return send(res,{error:"Administrator access required."},403);
      const input = await body(req);
      if (path === "/api/staff") {
        const email = String(input.email).trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email) || !staffRoles.includes(input.role) || email === user.email ||
          (input.password && (typeof input.password !== "string" || input.password.length < 12 || input.password.length > 128))) throw Error("Check staff details and password.");
        const row = db.prepare("SELECT role FROM users WHERE email=?").get(email);
        if (row?.role === "admin") throw Error("Existing administrators are protected.");
        const encrypted = input.password ? await passwordHash(input.password) : null;
        if (!row && !encrypted) throw Error("Set an initial password for the new account.");
        transaction(() => {
          if (row) db.prepare("UPDATE users SET role=?,name=?,password=COALESCE(?,password) WHERE email=? AND role!='admin'").run(input.role,String(input.name).slice(0,120),encrypted,email);
          else db.prepare("INSERT INTO users VALUES(?,?,?,?)").run(email,String(input.name).slice(0,120),input.role,encrypted);
          db.prepare("DELETE FROM sessions WHERE email=?").run(email);
          const data=read();audit(data,user,"staff-access",email);write(data);
        });
      } else {
        const key = Buffer.from(process.env.INTEGRATION_ENCRYPTION_KEY || "","base64");
        if (key.length !== 32) throw Error("Configure the server encryption key before saving credentials.");
        if (!["payment","courier"].includes(input.kind) || typeof input.secret !== "string" || !input.secret || input.secret.length > 8000 || !String(input.provider).trim()) throw Error("Enter provider and credentials.");
        const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm",key,iv);
        cipher.setAAD(Buffer.from(input.kind));
        const value = Buffer.concat([cipher.update(input.secret,"utf8"),cipher.final()]);
        const encrypted = [iv,cipher.getAuthTag(),value].map(part=>part.toString("base64")).join(".");
        transaction(()=>{
          db.prepare("INSERT OR REPLACE INTO integrations VALUES(?,?,?,?)").run(input.kind,String(input.provider).slice(0,80),encrypted,new Date().toISOString());
          const data=read();audit(data,user,"integration-credentials",input.kind);write(data);
        });
      }
      return send(res,{ok:true});
    }
    send(res,{error:"Not found."},404);
  } catch (error) {
    if(error instanceof RequestError)return send(res,{error:error.message},error.status);
    const message = error instanceof Error && !error.code && !(error instanceof SyntaxError) ? error.message : "Unable to process this request.";
    send(res,{error:message},422);
  }
});
server.listen(Number(process.env.PORT || 3000),"0.0.0.0");

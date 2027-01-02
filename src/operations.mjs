import { validatePolyPricing } from "./poly-pricing.mjs";
import { boxSurfaceArea, validatePackaging } from "./packaging-models.mjs";
import { validateProductRules } from "./product-rules.mjs";
const need = (ok, message) => { if (!ok) throw Error(message); };
const count = (n, min = 0) => Number.isSafeInteger(n) && n >= min && n <= 1e9;
const pick = (data, collection, id) => {
  const entry = data[collection].find(item => item.id === id);
  need(entry, "Choose an existing record.");
  return entry;
};
const active = (item, now) => item.enabled && (!item.start || Date.parse(item.start + "T00:00:00+06:00") <= now) &&
  (!item.end || Date.parse(item.end + "T23:59:59.999+06:00") >= now);
export const siteThemeDefaults={actionColor:"#ac124b",bannerColor:"#112940",pageColor:"#f3f8fc"};
function colorLuminance(color){
  const channels=color.slice(1).match(/../g).map(value=>parseInt(value,16)/255);
  const linear=channels.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
export const siteDefaults={
  headline:"Custom packaging for your brand.",
  intro:"Design your bags and boxes. Get an instant estimate.",
  catalogTitle:"Packaging products",
  catalogIntro:"Choose a product to customize it or request a quote.",
  heroProduct:"",showBuiltInSlides:true,showCustomizationShowcase:true,customizationSlideSeconds:7
};
export const permissions = {
  theme:"catalog",site:"catalog",article:"marketing",requestStatus:"orders", contact:"marketing", pricing:"catalog", products:"catalog", productPricing:"catalog", productRules:"catalog", packaging:"catalog", polyPricing:"catalog", order:"orders", fulfillment:"orders", payment:"finance",
  stock:"inventory", adjustment:"inventory", supplier:"inventory", purchase:"inventory", receipt:"inventory",
  buyer:"wholesale", review:"wholesale", priceList:"wholesale", quote:"wholesale", quoteStatus:"wholesale", convert:"wholesale",
  banner:"marketing", discount:"marketing", shipping:"finance", method:"finance", cod:"finance"
};
export function allowed(role, area) {
  return role === "admin" || role === area || (role === "orders" && area === "wholesale");
}
export function published(data, now) {
  return data.banners.filter(b => active(b, now) && (!b.code || data.discounts.some(d =>
    d.code === b.code && active(d, now) && (!d.limit || data.orders.filter(o => o.code === d.code).length < d.limit)
  )));
}

export function orderDiscount(data,code,subtotal,delivery,now){
  if(!code)return 0;
  const entry=data.discounts.find(discount=>discount.code===code&&active(discount,now));
  need(entry,"This discount is inactive.");
  need(!entry.limit||data.orders.filter(order=>order.code===code).length<entry.limit,"Discount limit reached.");
  if(entry.kind==="shipping")return delivery;
  if(entry.kind==="percent")return Math.round(subtotal*entry.value/100);
  return Math.min(subtotal,entry.value);
}

const apparelBoxes=new Set(["shirt-box","panjabi-box","sharee-combo-box"]);
const constructionKey=variant=>["corrugated","corrugated-two-part"].includes(variant.id)?"corrugated":variant.id;
const sharedFields=["rates","production","approximate","quoteOnly","minimum","insidePrintRate","cutSheet","papers"];
function shareApparelRule(target,source){
  const fields=Object.fromEntries(sharedFields.map(key=>[key,structuredClone(source[key])]));
  if(fields.approximate&&fields.rates){
    fields.rates.base=Math.round(fields.rates.base*boxSurfaceArea(target.dimensions)/boxSurfaceArea(source.dimensions)*100)/100;
  }
  Object.assign(target,fields);
}
export function initializeApparelPricing(data){
  const saree=data.products.find(product=>product.id==="sharee-combo-box");
  for(const product of data.products){
    if(!apparelBoxes.has(product.id)||product===saree)continue;
    for(const variant of product.packaging?.variants||[]){
      if((variant.rates&&!variant.approximate)||(variant.production&&!variant.production.preliminary))continue;
      const shared=saree?.packaging?.variants.find(item=>constructionKey(item)===constructionKey(variant));
      if(shared)shareApparelRule(variant,shared);
    }
  }
}

export function change(data, action, x, id, date, actor) {
  const save = (table, values) => {
    if (x.id) {
      const entry = pick(data, table, x.id);
      Object.assign(entry, values);
      return entry.id;
    }
    data[table].push({ ...values, id, date });
    return id;
  };
  const str = (name, optional = false) => {
    const value = typeof x[name] === "string" ? x[name].trim() : "";
    need((optional || value.length) && value.length <= 1500, "Check " + name + ".");
    return value;
  };
  const n = (name, min = 0) => {
    need(count(x[name], min), "Check " + name + ".");
    return x[name];
  };
  const choice = (name, values) => {
    need(values.includes(x[name]), "Choose a valid " + name + ".");
    return x[name];
  };
  const dates = () => {
    const start = str("start", true), end = str("end", true);
    need([start,end].every(d => !d || /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d))) &&
      (!start || !end || start <= end), "Check active dates.");
    return { start, end, enabled: x.enabled === true };
  };
  function makeOrder(base) {
    const shipping = x.shipping ? pick(data, "shipping", x.shipping) : null;
    const method = x.method && x.method !== "cod" ? pick(data, "methods", x.method) : null;
    need(!shipping || shipping.enabled, "Shipping method is disabled.");
    need(!method || method.enabled, "Payment method is disabled.");
    need(x.method !== "cod" || data.cod, "Cash on delivery is disabled.");
    const delivery = shipping && !shipping.free ? shipping.charge : 0;
    const code = str("code", true).toUpperCase();
    const discount=orderDiscount(data,code,base.subtotal,delivery,Date.parse(date));
    data.orders.push({ ...base, id, date, delivery, discount, code,
      shipping: shipping?.name || "", method: method?.name || (x.method === "cod" ? "Cash on delivery" : ""),
      fulfillment: "Pending", payment: "Unpaid", tracking: "" });
    return id;
  }
  function move(stock, onHand, reserved, reason) {
    need(Number.isSafeInteger(onHand) && Number.isSafeInteger(reserved) && (onHand || reserved) &&
      count(stock.onHand + onHand) && count(stock.reserved + reserved) &&
      stock.onHand + onHand >= stock.reserved + reserved, "Stock change would leave invalid quantities.");
    stock.onHand += onHand; stock.reserved += reserved;
    data.movements.push({ id, date, sku: stock.sku, location: stock.location, onHand, reserved, reason, actor });
  }
  switch (action) {
    case "products": {
      const fields=["details","material","dimensions","finishes","handles","artwork","useCases","leadTime"];
      const current=x.id?pick(data,"products",x.id):{};
      const extended=Object.fromEntries(fields.flatMap(field=>[field,field+"Bn"]).map(field=>[field,
        x[field]===undefined?current[field]||"":str(field,true)]));
      return save("products",{name:str("name"),description:str("description"),nameBn:str("nameBn",true),descriptionBn:str("descriptionBn",true),
        category:x.category===undefined?current.category||"":str("category",true),visible:x.visible!==false,catalogHidden:x.catalogHidden===undefined?current.catalogHidden===true:x.catalogHidden===true,studio:x.id==="shopping-bag"&&x.studio===true,...extended});
    }
    case "article": {
      const slug=str("slug").toLowerCase();
      need(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)&&slug.length<=80,"Use a short URL slug with letters, numbers and hyphens.");
      data.articles??=[];
      need(!data.articles.some(article=>article.slug===slug&&article.id!==x.id),"This URL is already in use.");
      const body=typeof x.body==="string"?x.body.trim():"";
      need(body.length>0&&body.length<=16000,"Enter up to 16,000 characters of page content.");
      return save("articles",{slug,title:str("title"),body,published:x.published===true});
    }
    case "requestStatus": {
      const request=pick(data,"customRequests",x.id);
      request.status=choice("status",["Received","Reviewing","Quoted","Closed"]);
      return request.id;
    }
    case "theme": {
      const values=Object.fromEntries(Object.keys(siteThemeDefaults).map(key=>[key,str(key)]));
      need(Object.values(values).every(value=>/^#[a-f0-9]{6}$/i.test(value)),"Choose a valid color for each field.");
      need(colorLuminance(values.actionColor)<=.183&&colorLuminance(values.bannerColor)<=.183,"Choose darker button and banner colors so white text stays readable.");
      need(colorLuminance(values.pageColor)>=.65,"Choose a lighter page color so dark text stays readable.");
      data.site={...data.site,theme:values};
      return "theme";
    }
    case "site": {
      const heroProduct=str("heroProduct",true);
      if(heroProduct)pick(data,"products",heroProduct);
      const customizationSlideSeconds=x.customizationSlideSeconds??data.site?.customizationSlideSeconds??7;
      need(Number.isInteger(customizationSlideSeconds)&&customizationSlideSeconds>=3&&customizationSlideSeconds<=60,"Choose a customization carousel interval between 3 and 60 seconds.");
      const showCustomizationShowcase=x.showCustomizationShowcase??data.site?.showCustomizationShowcase??true;
      data.site={theme:data.site?.theme,customizationSlideSeconds,showCustomizationShowcase:showCustomizationShowcase===true,headline:str("headline"),intro:str("intro"),catalogTitle:str("catalogTitle"),catalogIntro:str("catalogIntro"),headlineBn:str("headlineBn",true),introBn:str("introBn",true),catalogTitleBn:str("catalogTitleBn",true),catalogIntroBn:str("catalogIntroBn",true),heroProduct,showBuiltInSlides:x.showBuiltInSlides===undefined?(data.site?.showBuiltInSlides??true):x.showBuiltInSlides===true};
      return "storefront";
    }
    case "polyPricing": {
      const product=pick(data,"products",x.id);
      need(!!product.polyPricing,"Choose a poly packaging product.");
      product.polyPricing=validatePolyPricing(x,product.polyPricing);
      return product.id;
    }
    case "packaging": {
      const product=pick(data,"products",x.id);
      need(product.id!=="shopping-bag"&&!product.polyPricing,"Use the dedicated pricing editor for this product.");
      const previous=product.packaging;
      product.packaging=validatePackaging(x);
      if(apparelBoxes.has(product.id)){
        const changed=product.packaging.variants.filter(variant=>{
          const before=previous?.variants.find(item=>item.id===variant.id);
          return sharedFields.some(key=>JSON.stringify(variant[key]??null)!==JSON.stringify(before?.[key]??null));
        });
        for(const peer of data.products){
          if(peer===product||!apparelBoxes.has(peer.id)||!peer.packaging)continue;
          for(const variant of peer.packaging.variants){
            const shared=changed.find(item=>constructionKey(item)===constructionKey(variant));
            if(shared)shareApparelRule(variant,shared);
          }
          peer.packaging=validatePackaging(peer.packaging);
        }
      }
      return product.id;
    }
    case "productRules": {
      const product=pick(data,"products",x.id);
      need(product.id!=="shopping-bag"&&!product.polyPricing,"Use the dedicated pricing editor for this product.");
      product.customization=validateProductRules(x);
      return product.id;
    }
    case "productPricing": {
      const product=pick(data,"products",x.id);
      need(product.id!=="shopping-bag"&&!product.polyPricing,"Use the dedicated pricing editor for this product.");
      const minimum=n("minimum",1), unitPrice=n("unitPrice"), setup=n("setup");
      const fixed=x.fixed===true;
      need(!x.enabled || (fixed?unitPrice>0:unitPrice>0||setup>0),"Enter a price before enabling purchases or estimates.");
      const quantityStep=x.quantityStep===undefined?product.pricing?.quantityStep??1:n("quantityStep",1);
      product.pricing={enabled:x.enabled===true,minimum,unitPrice,setup:fixed?0:setup,fixed,quantityStep:fixed?quantityStep:1,fixedQuantity:fixed&&(x.fixedQuantity??product.pricing?.fixedQuantity)===true};
      return product.id;
    }
    case "contact": data.contact = { whatsapp:str("whatsapp",true), phone:str("phone",true), facebook:str("facebook",true), instagram:x.instagram===undefined?data.contact.instagram||"":str("instagram",true), email:str("email",true), address:x.address===undefined?data.contact.address||"":str("address",true), message:str("message",true) }; return "contact";
    case "order": return makeOrder({ customer:str("customer"), email:str("email"), product:str("product"), quantity:n("quantity",1), subtotal:n("subtotal") });
    case "fulfillment": {
      const order = pick(data,"orders",x.id);
      const status = choice("status",["Pending","Packed","Shipped","Delivered","Cancelled","Returned"]);
      need(!["Cancelled","Returned"].includes(order.fulfillment) || status === order.fulfillment, "This fulfillment record is closed.");
      need(status !== "Returned" || ["Delivered","Returned"].includes(order.fulfillment), "Only delivered orders can be returned.");
      need(status !== "Cancelled" || !["Shipped","Delivered"].includes(order.fulfillment), "This order has already shipped.");
      Object.assign(order,{ fulfillment:status,tracking:str("tracking",true) }); return order.id;
    }
    case "payment": {
      const order = pick(data,"orders",x.id), status = choice("status",["Paid","Refunded"]);
      need(status === order.payment || (status === "Paid" ? order.payment === "Unpaid" : order.payment === "Paid"), "Invalid payment transition.");
      if (status !== order.payment) {
        order.payment = status;
        order[status === "Paid" ? "paidAt" : "refundedAt"] = date;
        order.paymentReference = str("reference",true);
      }
      return order.id;
    }
    case "stock": {
      const sku = str("sku"), location = str("location");
      const found = data.stock.find(row => row.sku.toLowerCase() === sku.toLowerCase() && row.location.toLowerCase() === location.toLowerCase());
      if (found) { found.threshold = n("threshold"); return found.id; }
      return save("stock",{ sku,location,threshold:n("threshold"),onHand:0,reserved:0 });
    }
    case "adjustment": {
      const stock=pick(data,"stock",x.id);
      if(Object.hasOwn(x,"targetOnHand")){
        need(x.expectedOnHand===stock.onHand,"Stock changed since this row loaded. Refresh stock before retrying.");
        const target=n("targetOnHand");
        need(target>=stock.reserved,"On hand cannot be less than reserved stock.");
        if(target!==stock.onHand)move(stock,target-stock.onHand,0,str("reason"));
      }else move(stock,x.onHand,x.reserved,str("reason"));
      return stock.id;
    }
    case "supplier": return save("suppliers",{ name:str("name"),email:str("email",true),phone:str("phone",true) });
    case "purchase": {
      const supplier = pick(data,"suppliers",x.supplier), stock = pick(data,"stock",x.stock), reference = str("reference");
      need(!data.purchases.some(p => p.supplier === supplier.id && p.reference.toLowerCase() === reference.toLowerCase()), "Duplicate purchase reference.");
      data.purchases.push({ id,date,supplier:supplier.id,name:supplier.name, stock:stock.id, sku:stock.sku, reference, quantity:n("quantity",1), received:0, receipts:[] });
      return id;
    }
    case "receipt": {
      const order = pick(data,"purchases",x.id), reference = str("reference"), quantity = n("quantity",1);
      need(!order.receipts.some(r => r.reference.toLowerCase() === reference.toLowerCase()), "Receipt already recorded.");
      need(order.received + quantity <= order.quantity, "Receipt exceeds outstanding stock.");
      move(pick(data,"stock",order.stock),quantity,0,"PO " + order.reference + " / " + reference);
      order.received += quantity; order.receipts.push({ reference,quantity,date }); return order.id;
    }
    case "buyer": return save("buyers",{ name:str("name"), email:str("email"), status:"Pending" });
    case "review": { const buyer = pick(data,"buyers",x.id); buyer.status = choice("status",["Pending","Approved","Declined"]); return buyer.id; }
    case "priceList": return save("priceList",{ name:str("name"), sku:str("sku"), minimum:n("minimum",1), price:n("price") });
    case "quote": {
      const buyer = pick(data,"buyers",x.buyer), row = pick(data,"priceList",x.item), quantity = n("quantity",1);
      need(buyer.status === "Approved" && quantity >= row.minimum, "Choose an approved buyer and meet the minimum quantity.");
      need(count(quantity * row.price), "Quote amount exceeds the supported limit.");
      return save("quotes",{ buyer:buyer.id,customer:buyer.name,email:buyer.email,product:row.name,quantity,subtotal:quantity*row.price,status:"Draft" });
    }
    case "quoteStatus": { const q = pick(data,"quotes",x.id); need(!q.order,"Quote already converted."); q.status = choice("status",["Draft","Sent","Accepted","Declined"]); return q.id; }
    case "convert": {
      const q = pick(data,"quotes",x.id);
      if (q.order) return q.order;
      need(q.status === "Accepted", "Only accepted quotes can become orders.");
      q.order = makeOrder({ customer:q.customer,email:q.email,product:q.product,quantity:q.quantity,subtotal:q.subtotal });
      return q.order;
    }
    case "banner": {
      const code = str("code",true).toUpperCase();
      need(!code || data.discounts.some(d => d.code === code), "Choose an existing discount.");
      const previous=x.id?pick(data,"banners",x.id):{};
      const imageProduct=x.imageProduct===undefined?previous.imageProduct||"":str("imageProduct",true);
      if(imageProduct)pick(data,"products",imageProduct);
      return save("banners",{ imageProduct,title:str("title"), message:str("message"), titleBn:str("titleBn",true), messageBn:str("messageBn",true), code, ...dates() });
    }
    case "discount": {
      const code = str("code").toUpperCase(), kind = choice("kind",["fixed","percent","shipping"]), value = n("value");
      need(/^[A-Z0-9-]{1,30}$/.test(code) && (kind !== "percent" || value <= 100), "Check the discount code and value.");
      need(!data.discounts.some(d => d.code === code && d.id !== x.id), "Discount code already exists.");
      need(!x.id || pick(data,"discounts",x.id).code === code, "Create a new code to preserve redemption history.");
      return save("discounts",{ code,kind,value,limit:n("limit"),...dates() });
    }
    case "shipping": return save("shipping",{ name:str("name"),charge:n("charge"),free:x.free === true,enabled:x.enabled === true });
    case "method": return save("methods",{ name:str("name"),receiving:str("receiving"),instructions:str("instructions",true),enabled:x.enabled === true });
    case "cod": data.cod = x.enabled === true; return "cod";
    default: throw Error("This operation is unavailable.");
  }
}

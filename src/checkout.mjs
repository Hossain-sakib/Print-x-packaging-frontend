import { randomUUID } from "node:crypto";
import { change, orderDiscount } from "./operations.mjs";

export function checkoutRoutes({db,read,write,body,send,hash,transaction,estimate,allowed,audit,customerSession}){
  function quote(data,items){
    if(!Array.isArray(items)||items.length<1||items.length>12)throw Error("Add between 1 and 12 designs to the cart.");
    return items.map(item=>{
      const product=data.products.find(entry=>entry.id===item?.product&&entry.visible!==false);
      if(!product||!item.design||typeof item.design!=="object")throw Error("A design in your cart is no longer available.");
      const {extras,quantity}=item.design;
      if(!Number.isSafeInteger(quantity)||quantity<=0||(extras!==undefined&&
          (!Array.isArray(extras)||extras.length>60||!extras.every(Number.isSafeInteger))))throw Error("Check the design quantity and options.");
      const result=estimate(product,item.design,data.rules);
      if(result.preliminary)throw Error("Confirm the remaining production costs before ordering.");
      const subtotal=Math.round(result.total*100);
      if(!Number.isSafeInteger(subtotal)||subtotal<=0)throw Error("An item in your cart needs a quote.");
      const design=item.design;
      const specifications=product.id==="shopping-bag"?[
        `${design.h} × ${design.w} × ${design.f} in`,data.rules.papers[design.paper].name,
        data.rules.handles[design.handle].name,`${design.colors} colors`,
        /^#[a-f0-9]{6}$/i.test(design.baseColor||"")?`Base color: ${design.baseColor}`:"",`Lamination: ${design.lamination}`,
        ...[[design.foil,"Foil"],[design.uv,"Spot UV"],[design.autolock,"Autolock"]].flatMap(([selected,name])=>selected?[name]:[]),
        ...(extras||[]).map(index=>data.rules.extras[index].name)
      ]:[...(result.selected||[]).map(choice=>`${choice.group}: ${choice.option}`),
        typeof design.brief==="string"?design.brief.trim().slice(0,1000):""].filter(Boolean);
      return {product:product.id,name:product.name,quantity,subtotal,specifications};
    });
  }
  const shippingFor=data=>data.shipping.filter(item=>item.enabled).map(({id,name,charge,free})=>({id,name,charge:free?0:charge}));
  const paymentsFor=data=>[
    ...(data.cod?[{id:"cod",name:"Cash on delivery"}]:[]),
    ...data.methods.filter(item=>item.enabled).map(({id,name})=>({id,name}))
  ];
  function codeFor(input){
    const code=typeof input.code==="string"?input.code.trim().toUpperCase():"";
    if(code.length>40)throw Error("Check the promotion code.");
    return code;
  }
  const orderFor=(data,input)=>data.orders.find(row=>row.id===input.reference&&
    row.email?.toLowerCase()===String(input.email||"").trim().toLowerCase());
  return async function handle(req,res,path){
    if(req.method!=="POST")return send(res,{error:"Not found."},404);
    if(path!=="/api/checkout/quote"&&!allowed(req.socket.remoteAddress))return send(res,{error:"Too many requests. Try again in a minute."},429);
    const input=await body(req,64000);
    if(path==="/api/checkout/quote"){
      const data=read();
      const lines=quote(data,input.items);
      const shipping=shippingFor(data);
      const subtotal=lines.reduce((sum,line)=>sum+line.subtotal,0);
      const delivery=shipping.find(method=>method.id===input.shipping)?.charge||0;
      const discount=orderDiscount(data,codeFor(input),subtotal,delivery,Date.now());
      return send(res,{lines,shipping,payments:paymentsFor(data),discount});
    }
    if(path==="/api/checkout/track"){
      if(typeof input.reference!=="string"||typeof input.email!=="string")return send(res,{error:"Enter the reference and email used to order."},400);
      const order=orderFor(read(),input);
      if(!order)return send(res,{error:"No order matches that reference and email."},404);
      const {id,date,fulfillment,payment,tracking}=order;
      return send(res,{id,date,fulfillment,payment,tracking});
    }
    if(path!=="/api/checkout/order")return send(res,{error:"Not found."},404);
    const key=req.headers["idempotency-key"];
    const name=String(input.name||"").trim(),email=String(input.email||"").trim().toLowerCase();
    const phone=String(input.phone||"").trim(),address=String(input.address||"").trim();
    if(!/^[a-f0-9-]{36}$/i.test(key||"")||!name||name.length>120||email.length>254||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\+?[\d ()-]{7,24}$/.test(phone)||
      !address||address.length>500)throw Error("Check your delivery and contact details.");
    const signature=hash(JSON.stringify(input));
    const receipt=transaction(()=>{
      const prior=db.prepare("SELECT actor,hash,record FROM actions WHERE id=?").get(key);
      if(prior){
        if(prior.actor!=="checkout"||prior.hash!==signature)throw Error("Request ID is already in use.");
        return JSON.parse(prior.record);
      }
      const data=read(), lines=quote(data,input.items);
      const subtotal=lines.reduce((sum,line)=>sum+line.subtotal,0);
      const shipping=shippingFor(data).find(method=>method.id===input.shipping);
      const method=paymentsFor(data).find(payment=>payment.id===input.method);
      if(!shipping||!method)throw Error("Choose an available delivery and payment method.");
      const code=codeFor(input),date=new Date();
      const discount=orderDiscount(data,code,subtotal,shipping.charge,date.getTime());
      if(subtotal!==input.expectedSubtotal||shipping.charge!==input.expectedDelivery||discount!==(input.expectedDiscount??0)){
        throw Error("Pricing changed. Refresh checkout to see the updated total.");
      }
      const id=change(data,"order",{
        customer:name,email,product:lines.map(line=>line.name).join(", "),
        quantity:lines.reduce((sum,line)=>sum+line.quantity,0),subtotal,shipping:shipping.id,method:method.id,code
      },randomUUID(),date.toISOString());
      const order=data.orders.at(-1);
      Object.assign(order,{phone,address,source:"Cart checkout",lines,customerAccount:customerSession(req)?.id});
      audit(data,{email:"storefront"},"checkout-order",id);
      const manual=data.methods.find(entry=>entry.id===method.id);
      const result={id,subtotal,delivery:order.delivery,discount:order.discount,method:method.name,
        receiving:manual?.receiving||"",instructions:manual?.instructions||""};
      write(data);
      db.prepare("INSERT INTO actions VALUES(?,?,?,?)").run(key,"checkout",signature,JSON.stringify(result));
      return result;
    });
    return send(res,receipt,201);
  };
}

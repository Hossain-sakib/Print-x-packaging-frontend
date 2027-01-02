import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";

test("storefront, staff permissions, and server-priced checkout", {timeout:30000}, async t=>{
  const portProbe=createServer().listen(0,"127.0.0.1");
  await once(portProbe,"listening");
  const {port}=portProbe.address();
  await new Promise(resolve=>portProbe.close(resolve));
  const dataDir=await mkdtemp(join(tmpdir(),"printx-test-"));
  const email="staff@example.test",password=randomUUID();
  const server=spawn(process.execPath,["start.cjs"],{env:{
    ...process.env,PORT:String(port),DATA_DIR:dataDir,ADMIN_EMAIL:email,ADMIN_PASSWORD:password,
    NODE_ENV:"test",SECURE_COOKIES:"false",SMTP_HOST:""
  },stdio:"ignore"});
  t.after(async()=>{
    if(server.exitCode===null&&server.signalCode===null){
      const exited=once(server,"exit");
      server.kill();
      await exited;
    }
    await rm(dataDir,{recursive:true,force:true});
  });
  const request=(path,options)=>fetch(`http://127.0.0.1:${port}${path}`,options);
  const post=(path,value,headers={})=>request(path,{
    method:"POST",body:JSON.stringify(value),headers:{"Content-Type":"application/json",...headers}
  });
  for(let i=0;i<100;i++){
    if(await request("/api/health").then(response=>response.ok).catch(()=>false))break;
    if(server.exitCode!==null)throw Error("Local server stopped during startup.");
    await setTimeout(100);
  }
  const health=await request("/api/health");
  assert.equal(health.status,200);
  assert.equal((await request("/api/admin")).status,401);
  assert.equal((await post("/api/login",{email,password:"incorrect"})).status,401);
  assert.equal((await post("/api/estimate",null)).status,400);
  assert.equal((await request("/api/estimate",{method:"POST",body:"{"})).status,400);
  assert.equal((await post("/api/estimate",{value:"া".repeat(40000)})).status,413);
  const auth=await post("/api/login",{email,password});
  assert.equal(auth.status,200);
  const authCookie=auth.headers.get("set-cookie");
  assert.match(authCookie,/HttpOnly; SameSite=Lax/);
  const cookie=authCookie.split(";")[0];
  const admin=(action,values)=>post("/api/admin",{action,values},{cookie,"idempotency-key":randomUUID()});
  const article={slug:"local-publish-check",title:"Local publishing check",body:"This content is saved as a draft."};
  const draft=await admin("article",{...article,published:false});
  assert.equal(draft.status,200);
  const articleId=(await draft.json()).id;
  assert.equal((await request("/blog/"+article.slug)).status,404);
  assert.equal((await admin("article",{...article,id:articleId,published:true})).status,200);
  const published=await request("/blog/"+article.slug);
  assert.equal(published.status,200);
  assert.match(await published.text(),/Local publishing check/);
  assert.equal((await admin("article",{...article,id:articleId,published:false})).status,200);
  assert.equal((await request("/blog/"+article.slug)).status,404);
  const shipping=await admin("shipping",{name:"Local delivery",charge:12000,enabled:true});
  assert.equal(shipping.status,200);
  const shippingId=(await shipping.json()).id;
  assert.equal((await admin("cod",{enabled:true})).status,200);
  const staffEmail="inventory@example.test",staffPassword=randomUUID();
  const created=await post("/api/staff",{email:staffEmail,password:staffPassword,name:"Inventory staff",role:"inventory"},{cookie});
  assert.equal(created.status,200);
  const staffAuth=await post("/api/login",{email:staffEmail,password:staffPassword});
  assert.equal(staffAuth.status,200);
  const inventoryCookie=staffAuth.headers.get("set-cookie").split(";")[0];
  assert.equal((await post("/api/admin",{action:"cod",values:{enabled:false}},{
    cookie:inventoryCookie,"idempotency-key":randomUUID()
  })).status,403);
  const items=[{product:"soap-box",design:{purchase:"fixed",quantity:1000,selections:{lamination:"matte"}}}];
  const quote=await post("/api/checkout/quote",{items});
  assert.equal(quote.status,200);
  const {lines}=await quote.json();
  assert.equal(lines[0].subtotal,700000);
  const order={items,shipping:shippingId,method:"cod",name:"Test customer",email:"buyer@example.test",
    phone:"01700000000",address:"Local testing only",expectedSubtotal:700000,expectedDelivery:12000};
  const key={"idempotency-key":randomUUID()};
  assert.equal((await post("/api/checkout/order",{...order,expectedSubtotal:1},key)).status,422);
  const placed=await post("/api/checkout/order",order,key);
  assert.equal(placed.status,201);
  const receipt=await placed.json();
  assert.deepEqual(await (await post("/api/checkout/order",order,key)).json(),receipt);
  const tracking=await post("/api/checkout/track",{reference:receipt.id,email:order.email});
  assert.equal(tracking.status,200);
  assert.equal((await post("/api/checkout/track",{reference:receipt.id,email:"other@example.test"})).status,404);
  assert.equal((await admin("fulfillment",{id:receipt.id,status:"Shipped",tracking:"LOCAL-TEST"})).status,200);
  const shipped=await (await post("/api/checkout/track",{reference:receipt.id,email:order.email})).json();
  assert.equal(shipped.fulfillment,"Shipped");
  assert.equal(shipped.tracking,"LOCAL-TEST");
  const orders=await (await request("/api/admin",{headers:{cookie}})).json();
  assert.equal(orders.orders.filter(item=>item.id===receipt.id).length,1);
  const inventory=await (await request("/api/admin",{headers:{cookie:inventoryCookie}})).json();
  assert.deepEqual(inventory.orders,[]);
  assert.deepEqual(inventory.staff,[]);
  const stock=await admin("stock",{sku:"AUDIT-BOX",location:"Test shelf",threshold:2});
  assert.equal(stock.status,200);
  const stockId=(await stock.json()).id;
  assert.equal((await admin("adjustment",{id:stockId,onHand:10,reserved:3,reason:"Prepare stock"})).status,200);
  assert.equal((await admin("adjustment",{id:stockId,expectedOnHand:9,targetOnHand:12,reason:"Stale count"})).status,422);
  assert.equal((await admin("adjustment",{id:stockId,expectedOnHand:10,targetOnHand:2,reason:"Below reserved"})).status,422);
  assert.equal((await admin("adjustment",{id:stockId,expectedOnHand:10,targetOnHand:12,reason:"Counted at shelf"})).status,200);
  const updated=await (await request("/api/admin",{headers:{cookie}})).json();
  const tracked=updated.stock.find(row=>row.id===stockId);
  assert.equal(tracked.onHand,12);
  assert.equal(tracked.reserved,3);
  assert.equal(updated.movements.at(-1).actor,email);
  const chocolateBefore=updated.products.find(item=>item.id==="chocolate-box");
  const variant=chocolateBefore.packaging.variants.find(item=>item.id==="corrugated");
  variant.rates={base:11,foil:null,uv:null,liner:null};
  assert.equal(variant.approximate,true);
  variant.approximate=false;
  variant.quoteOnly=true;
  const packaging=await admin("packaging",{id:chocolateBefore.id,...chocolateBefore.packaging});
  assert.equal(packaging.status,200);
  const changedCatalog=await (await request("/api/catalog")).json();
  const chocolateAfter=changedCatalog.products.find(item=>item.id==="chocolate-box");
  assert.equal(chocolateAfter.customEstimate.variant,"corrugated");
  const chocolateQuote=await post("/api/product-estimate",{product:"chocolate-box",variant:"corrugated",quantity:chocolateAfter.customEstimate.quantity});
  assert.equal(chocolateQuote.status,200);
  assert.equal((await chocolateQuote.json()).total,chocolateAfter.customEstimate.total);
  const shirt=updated.products.find(item=>item.id==="shirt-box");
  const shirtSwedish=shirt.packaging.variants.find(item=>item.id==="swedish-two-part");
  shirtSwedish.production.minimum=750;
  assert.equal((await admin("packaging",{id:shirt.id,...shirt.packaging})).status,200);
  const synced=await (await request("/api/admin",{headers:{cookie}})).json();
  const sareeSwedish=synced.products.find(item=>item.id==="sharee-combo-box").packaging.variants.find(item=>item.id==="swedish-two-part");
  assert.equal(sareeSwedish.production.minimum,750);
  assert.deepEqual(sareeSwedish.dimensions,[15,11,3]);
  assert.deepEqual(sareeSwedish.production.materials,shirtSwedish.production.materials);
  shirtSwedish.production.minimum=600;
  assert.equal((await admin("packaging",{id:shirt.id,...shirt.packaging})).status,200);
  assert.equal((await post("/api/logout",{},{cookie})).status,200);
  assert.equal((await request("/api/admin",{headers:{cookie}})).status,401);
  const bag=await (await request("/products/shopping-bag")).text();
  assert.doesNotMatch(bag,/Estimated price per piece|Estimated total/);
  assert.match(bag,/href="\/studio\?product=shopping-bag"/);
  const hiddenBox=await (await request("/products/corrugated-box")).text();
  assert.match(hiddenBox,/name="robots" content="noindex, follow"/);
  const sitemap=await (await request("/sitemap.xml")).text();
  assert.doesNotMatch(sitemap,/\/products\/(?:corrugated-box|rigid-board-box)/);
  const {products}=await (await request("/api/catalog")).json();
  const chocolate=products.find(item=>item.id==="chocolate-box");
  assert.equal(chocolate.name,"Chocolate Box");
  assert.deepEqual(chocolate.packaging.map(variant=>[variant.name,variant.style]).sort(),[
    ["2 part","two-part"],["Corrugated","hinged"],["Drawer","drawer"],["Magnetic","magnetic"]
  ]);
  const saree=products.find(item=>item.id==="sharee-combo-box");
  assert.equal(saree.customEstimate.preliminary,true);
  const sareeDesign={variant:"swedish-two-part",quantity:600,dimensions:[15,11,3],colors:0,paper:"swedish",lamination:"none"};
  const sareeQuote=await post("/api/product-estimate",{product:saree.id,...sareeDesign});
  assert.equal(sareeQuote.status,200);
  assert.deepEqual(await sareeQuote.json(),{total:25159.68,perUnit:41.93,preliminary:true});
  assert.equal((await post("/api/checkout/quote",{items:[{product:saree.id,design:sareeDesign}]})).status,422);
  const bagEstimate=products.find(item=>item.id==="shopping-bag").customEstimate;
  const quoteBag=await post("/api/estimate",{
    quantity:bagEstimate.quantity,h:10,w:8,f:3,colors:0,paper:0,handle:0,lamination:"none"
  });
  assert.equal(quoteBag.status,200);
  assert.equal((await quoteBag.json()).total,bagEstimate.total);
  const panjabi=products.find(item=>item.id==="panjabi-box");
  assert.equal(panjabi.customEstimate.preliminary,true);
  const baseDesign={product:panjabi.id,variant:panjabi.customEstimate.variant,quantity:panjabi.customEstimate.quantity,dimensions:panjabi.customEstimate.dimensions,paper:"swedish",colors:0,lamination:"none"};
  const enlarged=await post("/api/product-estimate",{...baseDesign,dimensions:baseDesign.dimensions.map(value=>value*2)});
  assert.equal(enlarged.status,200);
  assert((await enlarged.json()).total>panjabi.customEstimate.total*2);
  assert(products.filter(item=>!item.catalogHidden).every(item=>item.customEstimate||item.fixedPurchase));
  const product=await (await request("/products/soap-box")).text();
  const schema=product.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
  assert.equal(JSON.parse(schema).name,"Soap Box");
  assert.match(await (await request("/admin")).text(),/name="robots" content="noindex, follow"/);
});

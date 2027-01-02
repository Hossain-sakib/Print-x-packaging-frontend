import { batch, selectPress } from "./pricing.mjs";
const plain = value => value !== null && typeof value === "object" && !Array.isArray(value);
const inRange = (value,min,max) => Number.isFinite(value) && value>=min && value<=max;
const key = value => typeof value==="string" && /^[a-z0-9-]{1,60}$/.test(value);
const text = (value,max) => typeof value==="string" && value.trim().length>0 && value.length<=max;
const styles = ["hinged","two-part","handled","window","carton","magnetic","drawer"];
const finishes = ["liner","foil","uv"];
const costBases = ["order","unit","sheet","sheet-area","area-per-100-sheets","area-per-250-sheets","per-100-sheets","per-1000-sheets","per-1000-units"];
const laminationOptions = ["none","glossy","matte"];
const paper = {
  swedish:"Swedish board", duplex:"Duplex", kraft:"Brown kraft"
};
const boards = Object.keys(paper);
const sheet = (axes,perBox=1,provisional=false) => ({axes,perBox,provisional});
const corrugated = sheet([[3,2,0,1],[4,0,1,1]],1,true);
const swedish = sheet([[4,0,1,1],[4,1,0,1]],2);
const selfLock = sheet([[2,0,2,1],[2,1,0,1]]);
const model = (id,name,style,dimensions,papers,cutSheet=null,extra={}) =>
  ({id,name,style,dimensions,papers,cutSheet,cavities:0,rates:null,...extra});
const apparel = dimensions => [
  model("corrugated","Corrugated","hinged",dimensions,boards,corrugated),
  model("swedish-two-part","Swedish two-part","two-part",dimensions,["swedish"],swedish)
];
const fragrance = (id,name,style,dimensions,cavities,base,liner,foil,uv) => model(
  id,name,style,dimensions,style==="magnetic"?["rigid"]:["swedish"],null,
  {cavities,rates:{base,
    liner:liner===null?null:{price:liner,minimum:1},
    foil:{price:foil,minimum:style==="magnetic"?600:2000},
    uv:{price:uv,minimum:style==="magnetic"?600:1000}}}
);

export const packagingDefaults = {
  "shirt-box":{variants:apparel([12,9,2]),notes:"Corrugated top paper per 100 sheets: Swedish size × 2.4, duplex tentatively × 1.8, kraft × 1. White liner size × quantity × 0.022, brown × 0.0165. Swedish two-part 300/350 GSM: × 2.4/2.9. Die figures Tk 1,500 and Tk 2,000, mapping unconfirmed. Swedish two-part cutting: tentatively Tk 1,500 first 1,000, then Tk 600 per additional 1,000."},
  "panjabi-box":{variants:apparel([14,10,2.5]),notes:"Use the apparel corrugated or Swedish two-part production schedule. Confirm paper size basis, die and cutting batch rates."},
  "sharee-combo-box":{variants:[
    model("corrugated-two-part","Corrugated two-part","two-part",[15,11,3],boards,sheet([[2,0,1,1],[4,1,0,1]],2)),
    model("swedish-two-part","Swedish two-part","two-part",[15,11,3],["swedish"],swedish)
  ],notes:"Use the apparel paper, liner and applicable die/cutting rules. Two sheets per box for both constructions."},
  "shoe-box":{variants:[
    model("staple-pin-lock","Staple pin lock","hinged",[13,8,5],["duplex","kraft"],sheet([[3,2,0,1],[2,0,1,2]],1,true)),
    model("autolock","Autolock","hinged",[13,8,5],boards,sheet([[3,2,0,2],[2,0,1,4]],1,true)),
    model("self-lock-handle","Self-lock with handle","handled",[13,8,5],boards,selfLock)
  ],notes:"Staple pin lock paper per 100 sheets: duplex tentatively size × 1.9, kraft × 1. Die tentatively Tk 1,500, autolock Tk 1,800. Self-lock handle Tk 2 per box. Kraft one-color printing and lamination off."},
  "mailer-box":{variants:[model("corrugated","Corrugated mailer","hinged",[10,8,3],boards,corrugated)],notes:"Brown kraft size × 1 per 100 sheets, one sheet per box, lamination off. Tentative die rates: Hashi Tk 600, Demy Tk 1,000, Over Demy Tk 1,200, Double Demy Tk 1,500 and 1020 Tk 2,000."},
  "food-box":{variants:[
    model("corrugated","Corrugated carry box","window",[10,6,5],boards,selfLock),
    model("swedish","Swedish carry box","window",[10,6,5],["swedish"])
  ],notes:"Corrugated top and bottom paper follow the shared corrugated paper and liner rates. Confirm board, window, food-contact specifications and production costs."},
  "attor-perfume-combo":{drawerDeduction:5,variants:[
    ...[[3,4,2.5,2.6],[6,5,2.5,2.9],[10,7,3,3.2],[15,8,3.5,3.6],[30,10,5,4.4],[50,12,5,5],[100,15,8,5.9]].map(([ml,base,liner,height])=>
      fragrance("swedish-"+ml,ml+" ml Swedish","carton",[height*.5,height*.45,height],1,base,liner,1.5,1)),
    ...[[3,18,2,6.5],[6,25,3,7.5],[10,35,3,8.5]].map(([ml,base,finish,length])=>
      fragrance("swedish-combo-"+ml,"5 × "+ml+" ml Swedish combo","two-part",[length,4.2,1.6],5,base,null,finish,finish)),
    ...[[30,1,55,2,2.5],[50,1,60,3,3],[10,3,60,3,2.5],[30,2,70,3,3.5],[50,2,75,3,4]].map(([ml,count,base,foil,uv])=>
      fragrance("rigid-"+count+"-"+ml,count+" × "+ml+" ml rigid magnetic","magnetic",[count===1?5:7,ml===50?5:4,2.3],count,base,null,foil,uv))
  ],notes:"Swedish combos include foam cutting. Rigid variants use 24-ounce board and include magnetic closure, foam cutting and velvet pasting. Rates are internal costs before shared markup."},
  "magnetic-box":{drawerDeduction:5,variants:[model("rigid","Rigid magnetic","magnetic",[10,7,3],["rigid"])],notes:"Confirm board, wrap, magnets, insert and assembly rates."},
  "drawer-box":{variants:[model("drawer","Sleeve and tray","drawer",[8,5,2.5],["rigid","swedish"])],notes:"Confirm separate tray and sleeve cut sheets, paper and assembly rates."}
};

function validateProduction(input,papers,cutSheet){
  if(input==null)return null;
  if(!plain(input)||!cutSheet||cutSheet.provisional||!Array.isArray(input.materials)||
    input.materials.length!==papers.length||!Array.isArray(input.charges)||input.charges.length>100||
    !Number.isSafeInteger(input.extraSheets)||!inRange(input.extraSheets,0,100000)||
    !Number.isSafeInteger(input.minimum)||!inRange(input.minimum,1,1000000))
    throw Error("Production pricing needs a confirmed sheet formula, minimum, waste and material rules.");
  const seen=new Set();
  const materials=input.materials.map(row=>{
    if(!plain(row)||!papers.includes(row.paper)||seen.has(row.paper)||!inRange(row.rate,0,100000)||
      !costBases.includes(row.basis)||!Number.isSafeInteger(row.maxColors)||!inRange(row.maxColors,0,row.paper==="kraft"?1:32)||
      !Array.isArray(row.lamination)||row.lamination.some(finish=>!laminationOptions.slice(1).includes(finish))||
      (row.paper==="kraft"&&row.lamination.length))
      throw Error("Check each paper rate, billing unit, color limit and lamination options.");
    seen.add(row.paper);
    return {paper:row.paper,rate:row.rate,basis:row.basis,maxColors:row.maxColors,lamination:[...new Set(row.lamination)]};
  });
  const charges=input.charges.map(row=>{
    if(!plain(row)||!text(row.name,100)||!inRange(row.rate,0,100000)||!costBases.includes(row.basis)||
       (row.paper!=null&&!papers.includes(row.paper))||
       !Number.isSafeInteger(row.after??0)||!inRange(row.after??0,0,1000000)||
       !Number.isSafeInteger(row.through??1000000)||!inRange(row.through??1000000,(row.after??0)+1,1000000))
      throw Error("Check the named charge, rate, billing basis and quantity range.");
    return {name:row.name.trim(),rate:row.rate,basis:row.basis,paper:row.paper??null,after:row.after??0,through:row.through??1000000};
  });
  return {minimum:input.minimum,extraSheets:input.extraSheets,materials,charges,preliminary:input.preliminary===true};
}

export function validatePackaging(input) {
  if(!plain(input)||!Array.isArray(input.variants)||input.variants.length>24||
    typeof input.notes!=="string"||input.notes.length>12000)throw Error("Enter up to 24 variants and 12,000 characters of notes.");
  const drawerDeduction=input.drawerDeduction??null;
  if(drawerDeduction!==null&&!inRange(drawerDeduction,0,100000))throw Error("Enter a valid drawer deduction in BDT.");
  const seen=new Set();
  const variants=input.variants.map(row=>{
    if(!plain(row)||!key(row.id)||seen.has(row.id)||!text(row.name,100)||!styles.includes(row.style)||
      !Array.isArray(row.dimensions)||row.dimensions.length!==3||!row.dimensions.every(n=>inRange(n,.1,100))||
      !Array.isArray(row.papers)||!row.papers.length||row.papers.length>8||
      new Set(row.papers).size!==row.papers.length||!row.papers.every(item=>item==="rigid"||Object.hasOwn(paper,item))||
      !Number.isInteger(row.cavities)||!inRange(row.cavities,0,12))throw Error("Check variant IDs, model styles, dimensions, materials and insert slots.");
    seen.add(row.id);
    if((row.previewColor!=null&&(typeof row.previewColor!=="string"||!/^#[0-9a-f]{6}$/i.test(row.previewColor)))||
       (row.insertColumns!=null&&(!Number.isInteger(row.insertColumns)||!inRange(row.insertColumns,1,row.cavities))))
      throw Error("Enter a valid preview color or number of insert columns.");
    if(row.insidePrintRate!=null&&!inRange(row.insidePrintRate,0,100000))throw Error("Enter a valid inside-print cost per box.");
    if(row.sleeveBack!=null&&!["open","closed"].includes(row.sleeveBack))throw Error("Choose an open or closed sleeve back.");
    let cutSheet=null,rates=null;
    if(row.cutSheet!=null){
      const {axes,perBox,provisional}=row.cutSheet||{};
      if(!Array.isArray(axes)||axes.length!==2||!axes.every(axis=>Array.isArray(axis)&&axis.length===4&&axis.every(n=>inRange(n,0,100))&&axis.some(n=>n>0))||
        !Number.isInteger(perBox)||!inRange(perBox,1,20))throw Error("Use two sheet axes with four coefficients each and a valid sheet count.");
      cutSheet={axes,perBox,provisional:provisional===true};
    }
    if(row.rates!=null){
      if(!plain(row.rates)||!inRange(row.rates.base,.01,100000))throw Error("Enter a positive base cost in BDT per unit.");
      if(row.style==="magnetic"&&drawerDeduction!==null&&drawerDeduction>=row.rates.base)
        throw Error("The drawer deduction must be less than the magnetic base cost.");
      rates={base:row.rates.base};
      for(const finish of finishes){
        const entry=row.rates[finish];
        if(entry!==null&&(!plain(entry)||!inRange(entry.price,0,100000)||!Number.isSafeInteger(entry.minimum)||!inRange(entry.minimum,1,1000000)))
          throw Error("Enter a finish cost in BDT and a minimum quantity, or use null.");
        rates[finish]=entry===null?null:{price:entry.price,minimum:entry.minimum};
      }
    }
    const production=validateProduction(row.production,row.papers,cutSheet);
    const minimum=row.minimum??production?.minimum??600;
    if(!Number.isSafeInteger(minimum)||!inRange(minimum,1,1000000))throw Error("Choose a valid construction minimum quantity.");
    if(production&&rates)throw Error("Choose fixed variant rates or production pricing for each variant.");
    return {id:row.id,name:row.name.trim(),style:row.style,dimensions:row.dimensions,papers:row.papers,cavities:row.cavities,previewColor:row.previewColor??null,insertColumns:row.insertColumns??null,cutSheet,rates,production,approximate:!!rates&&row.approximate===true,quoteOnly:row.quoteOnly===true&&!rates&&!production,insidePrintRate:row.insidePrintRate??null,sleeveBack:row.sleeveBack??null,minimum};
  });
  return {variants,notes:input.notes.trim(),drawerDeduction};
}

export const boxSurfaceArea=([length,width,height])=>2*(length*width+width*height+length*height);

export function publicPackaging(config) {
  if(!config)return undefined;
  return config.variants.map(({rates,production,insidePrintRate,...variant})=>({...variant,minimum:Math.max(variant.minimum??600,production?.minimum??1),insidePrintPriced:insidePrintRate!=null,priced:!!(rates||production),quoteOnly:variant.quoteOnly&&!rates&&!production,
    production:production?{minimum:production.minimum,materials:production.materials.map(({paper,maxColors,lamination})=>({paper,maxColors,lamination}))}:undefined,
    drawer:variant.style==="magnetic" && config.drawerDeduction!=null,
    finishes:rates?Object.fromEntries(finishes.filter(name=>rates[name]).map(name=>[name,rates[name].minimum])):undefined}));
}

function productionEstimate(variant,design,config,drawerDeduction,insideCost){
  const production=variant.production,material=production.materials.find(item=>item.paper===design.paper);
  const {quantity,dimensions,colors,lamination,finishes:requested=[]}=design;
  if(!Number.isSafeInteger(quantity)||!inRange(quantity,production.minimum,1000000))throw Error("Choose a quantity of at least "+production.minimum+".");
  if(!Array.isArray(dimensions)||dimensions.length!==3||!dimensions.every(n=>inRange(n,.1,100))||
    !material||!Number.isSafeInteger(colors)||!inRange(colors,0,material.maxColors)||
    (lamination!=="none"&&!material.lamination.includes(lamination))||
    !Array.isArray(requested)||requested.length>2||new Set(requested).size!==requested.length||requested.some(name=>!["foil","uv"].includes(name)))
    throw Error("Check the dimensions, paper, print colors and finishes.");
  const [l,w,h]=dimensions,[length,width]=variant.cutSheet.axes.map(([a,b,c,d])=>a*h+b*l+c*w+d);
  const area=length*width, perBox=variant.cutSheet.perBox, sheets=quantity*perBox+production.extraSheets;
  const {policy,rates}=config;
  const press=colors?selectPress({length,width,sheets,quantity,colors},config):null;
  if(colors&&!press)throw Error("This sheet needs a custom print quote.");
  const factor=(basis,units,usedSheets)=>({
    order:1,unit:units,sheet:usedSheets,"sheet-area":area*usedSheets,
    "area-per-100-sheets":area*batch(usedSheets,100,policy.roundPaper),
    "area-per-250-sheets":area*batch(usedSheets,250,policy.roundPaper),
    "per-100-sheets":batch(usedSheets,100,policy.roundPaper),
    "per-1000-sheets":batch(usedSheets,1000,policy.roundRuns),
    "per-1000-units":batch(units,1000,policy.roundRuns)
  })[basis];
  let cost=material.rate*factor(material.basis,quantity,sheets)+(press?.cost??0);
  for(const row of production.charges){
    if(row.paper&&row.paper!==material.paper)continue;
    const units=Math.min(quantity,row.through)-row.after;
    if(units>0)cost+=row.rate*factor(row.basis,units,units*perBox+(row.after===0?production.extraSheets:0));
  }
  if(lamination!=="none")cost+=area*sheets*rates[lamination];
  for(const finish of requested)cost+=quantity*rates[finish];
  cost+=quantity*(insideCost-drawerDeduction);
  const total=Math.round(cost*(1+rates.markup/100)*100);
  if(!Number.isSafeInteger(total)||total<=0||total>1e9)throw Error("This design needs a custom quote.");
  return {total:total/100,perUnit:Math.round(total/quantity)/100,preliminary:production.preliminary===true,selected:[
    {group:"Variant",option:variant.name},{group:"Dimensions",option:dimensions.join(" × ")+" in"},
    {group:"Paper",option:material.paper},{group:"Print colors",option:String(colors)},
    {group:"Lamination",option:lamination},...(design.insidePrint?[{group:"Finish",option:"Inside print"}]:[]),...requested.map(name=>({group:"Finish",option:name==="uv"?"Spot UV":"Foil print"}))
  ]};
}

export function packagingEstimate(product,design,config) {
  const variant=product.packaging?.variants.find(item=>item.id===design.variant);
  if(!variant?.rates&&!variant?.production)throw Error("This configuration needs a custom quote.");
  const quantity=design.quantity;
  const minimum=Math.max(variant.minimum??1,variant.production?.minimum??1);
  if(!Number.isSafeInteger(quantity)||!inRange(quantity,minimum,1000000))
    throw Error(`The minimum quantity for this construction is ${minimum.toLocaleString("en-BD")}.`);
  const drawer=design.boxType==="drawer";
  const deduction=product.packaging.drawerDeduction;
  if((design.boxType!==undefined&&!["magnetic","drawer"].includes(design.boxType))||
    (drawer&&(variant.style!=="magnetic"||deduction==null)))throw Error("Choose an available box type.");
  if(design.insidePrint!==undefined&&typeof design.insidePrint!=="boolean")throw Error("Check the inside-print option.");
  if(design.insidePrint&&(["window","handled"].includes(variant.style)||variant.insidePrintRate==null))
    throw Error("Inside printing for this construction requires a custom quote.");
  const insideCost=design.insidePrint?variant.insidePrintRate:0;
  if(variant.production)return productionEstimate(variant,design,config,drawer?deduction:0,insideCost);
  const requested=design.finishes??[];
  if(!Array.isArray(requested)||requested.length>3||new Set(requested).size!==requested.length||requested.some(name=>!finishes.includes(name)||!variant.rates[name]))
    throw Error("Choose available finishes.");
  let base=variant.rates.base;
  if(variant.approximate&&design.dimensions!==undefined){
    if(!Array.isArray(design.dimensions)||design.dimensions.length!==3||
      !design.dimensions.every(value=>inRange(value,.1,100)))throw Error("Check the box dimensions.");
    base*=boxSurfaceArea(design.dimensions)/boxSurfaceArea(variant.dimensions);
  }
  let unit=Math.round(base*100)+Math.round(insideCost*100)-(drawer?Math.round(deduction*100):0);
  for(const name of requested){
    const entry=variant.rates[name];
    if(quantity<entry.minimum)throw Error("The minimum quantity for "+name+" is "+entry.minimum+".");
    unit+=Math.round(entry.price*100);
  }
  const total=Math.round(unit*quantity*(1+config.rates.markup/100));
  if(!Number.isSafeInteger(total)||total>1e9)throw Error("Contact us for high-value orders.");
  const names={liner:"Inner liner",foil:"Foil print",uv:"Spot UV"};
  return {total:total/100,perUnit:Math.round(total/quantity)/100,preliminary:variant.approximate===true,approximate:variant.approximate===true,selected:[
    {group:"Variant",option:variant.name},...(drawer?[{group:"Box type",option:"Drawer"}]:[]),...(design.insidePrint?[{group:"Finish",option:"Inside print"}]:[]),...requested.map(name=>({group:"Finish",option:names[name]}))
  ]};
}

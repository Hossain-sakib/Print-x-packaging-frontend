export const polyRuleFields = {
  yieldConstant:{label:"Pieces-per-pound formula constant",minimum:1},
  poundPrice:{label:"Poly price per pound (Tk)",minimum:0},
  printRate:{label:"Print cost per color per piece (Tk)",minimum:0},
  adhesiveRate:{label:"Adhesive per inch of width per piece (Tk)",minimum:0},
  blockRate:{label:"Block charge per piece (Tk)",minimum:0},
  handleRate:{label:"Handle cost per piece (Tk)",minimum:0},
  sellingAddition:{label:"Selling price addition per piece (Tk)",minimum:0},
  minimum:{label:"Minimum order (pieces)",minimum:1,integer:true}
};

export const receiptPocketDefaults = {thickness:4,poundPrice:140};

const shared = {
  yieldConstant:75000,poundPrice:150,printRate:.04,sellingAddition:.5,
  minimum:3000,thicknesses:[10,12,14,16,18]
};
export const polyProducts = [
  {id:"mailer-poly",name:"Mailer Poly",nameBn:"মেইলার পলি",description:"Custom printed poly mailer with an adhesive closure.",descriptionBn:"আঠাযুক্ত মুখসহ কাস্টম প্রিন্টেড পলি মেইলার।",polyPricing:{...shared,adhesiveRate:.08,blockRate:.5,handleRate:0}},
  {id:"die-cut-poly-bag",name:"Die-cut Poly Bag",nameBn:"ডাই-কাট পলি ব্যাগ",description:"Custom printed poly bag with a die-cut grip.",descriptionBn:"ডাই-কাট গ্রিপসহ কাস্টম প্রিন্টেড পলি ব্যাগ।",polyPricing:{...shared,adhesiveRate:0,blockRate:1,handleRate:0}},
  {id:"poly-bag-with-handle",name:"Poly Bag with Handle",nameBn:"হ্যান্ডেলসহ পলি ব্যাগ",description:"Custom printed poly carry bag with a separate handle.",descriptionBn:"আলাদা হাতলসহ কাস্টম প্রিন্টেড পলি ব্যাগ।",polyPricing:{...shared,adhesiveRate:0,blockRate:1,handleRate:2.5}}
];

export function validatePolyPricing(input,current){
  const rules=Object.fromEntries(Object.entries(polyRuleFields).map(([key,field])=>{
    const value=input[key];
    if(!Number.isFinite(value)||value<field.minimum||value>1000000||
       (field.integer&&!Number.isSafeInteger(value)))throw Error("Check "+field.label+".");
    return [key,value];
  }));
  const {thicknesses}=input;
  if(!Array.isArray(thicknesses)||thicknesses.length===0||thicknesses.length>24||
     thicknesses.some(value=>!Number.isFinite(value)||value<=0||value>1000)||
     new Set(thicknesses).size!==thicknesses.length)throw Error("Enter distinct thickness options between 0 and 1,000 mm.");
  const receiptPocket=current?.receiptPocket;
  if(!receiptPocket)return {...rules,thicknesses:[...thicknesses].sort((a,b)=>a-b)};
  const pocket=input.receiptPocket??receiptPocket;
  if(!Number.isFinite(pocket.thickness)||pocket.thickness<=0||pocket.thickness>1000||
     !Number.isFinite(pocket.poundPrice)||pocket.poundPrice<0||pocket.poundPrice>1000000)
    throw Error("Check receipt pocket thickness and price per pound.");
  return {...rules,thicknesses:[...thicknesses].sort((a,b)=>a-b),receiptPocket:{thickness:pocket.thickness,poundPrice:pocket.poundPrice}};
}

export function polyEstimate(rules,design){
  const {width,length,thickness,colors,quantity}=design;
  if(![width,length].every(value=>Number.isFinite(value)&&value>0&&value<=100))
    throw Error("Enter width and length greater than zero and at most 100 inches.");
  if(!rules.thicknesses.includes(thickness))throw Error("Choose an available poly thickness.");
  if(!Number.isSafeInteger(colors)||colors<0||colors>32)throw Error("Enter between 0 and 32 print colors.");
  if(!Number.isSafeInteger(quantity)||quantity<rules.minimum||quantity>1000000)
    throw Error("Choose a quantity between "+rules.minimum.toLocaleString()+" and 1,000,000.");
  const filmCost=(w,l,t,poundPrice)=>poundPrice/(rules.yieldConstant/(w*l*t));
  let pocketCost=0;
  const selected=[
    {group:"Dimensions",option:width+" × "+length+" in (W × L)"},
    {group:"Thickness",option:thickness+" mm"},
    {group:"Print colors",option:String(colors)}
  ];
  if(design.receiptPocket!==undefined){
    const pocket=design.receiptPocket;
    if(!rules.receiptPocket||!pocket||typeof pocket!=="object"||Array.isArray(pocket))
      throw Error("This product does not support a receipt pocket.");
    if(!Number.isFinite(pocket.width)||!Number.isFinite(pocket.length)||
       pocket.width<=0||pocket.length<=0||pocket.width>width||pocket.length>length)
      throw Error("Enter receipt pocket dimensions that fit the mailer.");
    const {thickness,poundPrice}=rules.receiptPocket;
    pocketCost=filmCost(pocket.width,pocket.length,thickness,poundPrice);
    selected.push({group:"Receipt pocket",option:pocket.width+" × "+pocket.length+" in (W × L), "+thickness+" mm"});
  }
  const unit=filmCost(width,length,thickness,rules.poundPrice)+pocketCost+colors*rules.printRate+
    width*rules.adhesiveRate+rules.blockRate+rules.handleRate+rules.sellingAddition;
  const total=Math.round(unit*quantity*100);
  if(!Number.isSafeInteger(total)||total<=0||total>1e9)throw Error("Contact us for a custom quote for this order.");
  return {total:total/100,perUnit:Math.round(total/quantity)/100,selected};
}

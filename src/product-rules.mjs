function integer(value,min=0,max=1000000000){
  return Number.isSafeInteger(value)&&value>=min&&value<=max;
}
const keyPattern=/^[a-z0-9-]{1,60}$/;
const labelOf=value=>typeof value==="string"?value.trim().slice(0,100):"";

export function validateProductRules(input){
  const {tiers,groups}=input;
  if(!Array.isArray(tiers)||tiers.length>16||!Array.isArray(groups)||groups.length>12)throw Error("Use up to 16 tiers and 12 option groups.");
  const minimums=new Set();
  const cleanTiers=tiers.map(tier=>{
    if(!tier||!integer(tier.minimum,1,1000000)||!integer(tier.unitPrice)||minimums.has(tier.minimum))throw Error("Each quantity tier needs a unique minimum and a valid rate.");
    minimums.add(tier.minimum);
    return {minimum:tier.minimum,unitPrice:tier.unitPrice};
  }).sort((a,b)=>a.minimum-b.minimum);
  const groupIds=new Set();
  const cleanGroups=groups.map(group=>{
    if(!group||typeof group.id!=="string"||!keyPattern.test(group.id)||groupIds.has(group.id)||!labelOf(group.name)||
      !Array.isArray(group.choices)||!group.choices.length||group.choices.length>24)throw Error("Each option group needs a unique identifier, a name, and at least one choice.");
    groupIds.add(group.id);
    const choiceIds=new Set();
    const choices=group.choices.map(choice=>{
      if(!choice||typeof choice.id!=="string"||!keyPattern.test(choice.id)||choiceIds.has(choice.id)||!labelOf(choice.name)||!integer(choice.extra)||
        !["unit","order"].includes(choice.basis))throw Error("Each choice needs a name and a valid surcharge.");
      choiceIds.add(choice.id);
      if(choice.sharedFinish!=null&&(!["foil","uv"].includes(choice.sharedFinish)||choice.basis!=="unit"))
        throw Error("Shared finish rates are available for per-unit foil and spot UV.");
      if(choice.constructionRate!=null&&(!/^[a-z0-9-]{1,60}:(inside|liner|foil|uv)$/.test(choice.constructionRate)||
        choice.sharedFinish||choice.basis!=="unit"))
        throw Error("Choose a valid construction rate.");
      return {id:choice.id,name:labelOf(choice.name),extra:choice.extra,basis:choice.basis,
        ...(choice.quoteOnly===true?{quoteOnly:true}:{}),
        ...(choice.constructionRate?{constructionRate:choice.constructionRate}:{}),
        ...(choice.sharedFinish?{sharedFinish:choice.sharedFinish}:{})};
    });
    return {id:group.id,name:labelOf(group.name),required:group.required===true,choices};
  });
  return {tiers:cleanTiers,groups:cleanGroups};
}

export function resolvePurchaseGroups(groups,rates,fixed=true,variants=[]){
  const multiplier=fixed?100+rates.markup:100;
  return groups.map(group=>({...group,choices:group.choices.map(({sharedFinish,constructionRate,quoteOnly,...choice})=>{
    if(quoteOnly)return {...choice,extra:0,quoteOnly:true};
    if(constructionRate){
      const [id,finish]=constructionRate.split(":");
      const variant=variants.find(item=>item.id===id);
      const rate=finish==="inside"?variant?.insidePrintRate:variant?.rates?.[finish]?.price;
      if(!Number.isFinite(rate))return {...choice,extra:0,quoteOnly:true};
      return {...choice,extra:Math.round(rate*multiplier),minimum:finish==="inside"?undefined:variant.rates[finish].minimum};
    }
    return {...choice,extra:sharedFinish?Math.round(rates[sharedFinish]*multiplier):choice.extra};
  })}));
}

export function configuredEstimate(product,design,markup=30,rates={}){
  const rule=product.pricing;
  const fixed=design.purchase==="fixed";
  if(!rule?.enabled||fixed!==(rule.fixed===true)|| (fixed&&rule.unitPrice<=0))
    throw Error("Online pricing is unavailable for this product.");
  const {quantity}=design;
  if(fixed&&rule.fixedQuantity&&quantity!==rule.minimum)throw Error(`This price is for exactly ${rule.minimum.toLocaleString("en-BD")} pieces per order.`);
  if(!integer(quantity,rule.minimum,1000000))throw Error("Choose a quantity between "+rule.minimum+" and 1,000,000.");
  if(fixed&&(quantity-rule.minimum)%(rule.quantityStep??1)!==0)
    throw Error(`Choose a quantity in steps of ${rule.quantityStep.toLocaleString("en-BD")} pieces.`);
  const inputs=design.selections??{},savedGroups=product.customization?.groups||[];
  const groups=resolvePurchaseGroups(savedGroups,rates,fixed,product.packaging?.variants);
  if(!inputs||typeof inputs!=="object"||Array.isArray(inputs)||Object.keys(inputs).some(id=>!groups.some(group=>group.id===id)))
    throw Error("Choose available customization options.");
  const tier=product.customization?.tiers?.filter(candidate=>candidate.minimum<=quantity).at(-1);
  let subtotal=(fixed?rule.unitPrice:(tier?.unitPrice??rule.unitPrice))*quantity+(fixed?0:rule.setup);
  const selected=[];
  for(const group of groups){
    if(!Object.hasOwn(inputs,group.id)&&!group.required)continue;
    const choice=group.choices.find(item=>item.id===inputs[group.id]);
    if(!choice)throw Error("Choose an option for "+group.name+".");
    if(choice.quoteOnly)throw Error(choice.name+" requires a custom quote.");
    if(choice.minimum&&quantity<choice.minimum)throw Error("The minimum quantity for "+choice.name+" is "+choice.minimum+".");
    subtotal+=choice.extra*(choice.basis==="unit"?quantity:1);
    selected.push({group:group.name,option:choice.name});
  }
  if(!fixed)subtotal=Math.round(subtotal*(1+markup/100));
  if(!integer(subtotal))throw Error("Contact us for high-value orders.");
  return {total:subtotal/100,perUnit:Math.round(subtotal/quantity)/100,selected};
}

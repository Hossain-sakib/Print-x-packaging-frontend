export const cartKey="printx-cart-v1";
export const checkoutPaths=new Set(["/cart","/checkout","/order-confirmation","/payment-result","/order-tracking"]);

export function readStored(key,fallback,storage){
  try{return JSON.parse(storage.getItem(key))||fallback;}
  catch{return fallback;}
}
export function readCart(){
  const items=readStored(cartKey,[],localStorage);
  return Array.isArray(items)?items.filter(item=>
    item&&typeof item.product==="string"&&item.design&&typeof item.design==="object"
  ):[];
}
export function addDesign(product,design){
  const items=readCart();
  if(items.length>=12)throw Error("Your cart is full. Remove a design before adding another.");
  localStorage.setItem(cartKey,JSON.stringify([...items,{product:product.id,name:product.name,design}]));
}


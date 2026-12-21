const cartKey="printx-cart-v1";
const receiptKey="printx-last-receipt";
export const checkoutPaths=new Set(["/cart","/checkout","/order-confirmation","/payment-result","/order-tracking"]);

function readStored(key,fallback,storage){
  try{return JSON.parse(storage.getItem(key))||fallback;}
  catch{return fallback;}
}
function readCart(){
  const items=readStored(cartKey,[],localStorage);
  return Array.isArray(items)?items:[];
}
export function addDesign(product,design){
  const items=readCart();
  if(items.length>=12)throw Error("Your cart is full. Remove a design before adding another.");
  localStorage.setItem(cartKey,JSON.stringify([...items,{product:product.id,name:product.name,design}]));
}

export async function checkoutPage({main,header,api,esc,bdt,message,preserveLanguage,rememberOrder}){
  const path=location.pathname;
  const money=value=>bdt(value/100);
  function page(title,content){
    main.classList.add("storefront");
    main.innerHTML=header()+`<section class="information-page checkout-page"><h1>${title}</h1>${content}</section>`;
  }
  const button=(href,text)=>`<a class="button btn btn-outline-secondary secondary" href="${href}">${text}</a>`;
  if(path==="/order-tracking"){
    page("Track your order",`<form class="checkout-card"><label>Order reference<input name="reference" maxlength="50" required></label>
      <label>Email used to order<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
      <div class="actions"><button class="btn btn-primary">Track order</button></div><p class="status" role="status"></p></form><div data-tracking></div>`);
    const form=main.querySelector("form"),status=form.querySelector(".status");
    form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector("button");
      button.disabled=true;
      main.querySelector("[data-tracking]").replaceChildren();
      message(status,"Looking up your order…");
      try{
        const order=await api("/api/checkout/track",Object.fromEntries(new FormData(form)));
        main.querySelector("[data-tracking]").innerHTML=`<dl class="checkout-card"><dt>Fulfillment</dt><dd>${esc(order.fulfillment)}</dd><dt>Payment</dt><dd>${esc(order.payment)}</dd>${order.tracking?`<dt>Tracking number</dt><dd>${esc(order.tracking)}</dd>`:""}</dl>`;
        message(status,"Order found.");
      }catch(error){message(status,error.message,true);}
      finally{button.disabled=false;}
    };
    return;
  }
  if(path==="/order-confirmation"||path==="/payment-result"){
    const receipt=readStored(receiptKey,null,sessionStorage);
    const isPayment=path==="/payment-result";
    page(isPayment?"Payment instructions":"Order confirmation",receipt?`<div class="checkout-card">
      <p>Reference <strong>${esc(receipt.id)}</strong></p><p>Total <strong>${money(receipt.subtotal+receipt.delivery-(receipt.discount||0))}</strong></p>
      <p>${esc(receipt.method)}</p>
      ${isPayment?`<p>Payment is pending until staff confirm it.</p>${receipt.receiving?`<p>${esc(receipt.receiving)}</p>`:""}${receipt.instructions?`<p>${esc(receipt.instructions)}</p>`:""}`:""}
      <div class="actions">${button(isPayment?"/order-tracking":"/payment-result",isPayment?"Track order":"Payment instructions")}${button("/shop","Browse products")}</div></div>`:
      `<p>Enter your reference and order email to check your order.</p><div class="actions">${button("/order-tracking","Track order")}</div>`);
    return;
  }
  const items=readCart();
  if(!items.length){
    page(path==="/cart"?"Your cart":"Checkout",`<p>Your cart is empty. Add a design from the Studio to get started.</p><div class="actions">${button("/studio","Open Design Studio")}</div>`);
    return;
  }
  const isCart=path==="/cart";
  let quote,error;
  try{quote=await api("/api/checkout/quote",{items});}catch(failure){error=failure.message;}
  const subtotal=quote?.lines.reduce((sum,line)=>sum+line.subtotal,0)||0;
  const lines=`<ul class="list-group checkout-lines">${items.map((item,index)=>`<li class="list-group-item">
    <div><strong>${esc(quote?.lines[index]?.name||item.name)}</strong><br>${esc(item.design.quantity)} units</div>
    ${quote?`<strong>${money(quote.lines[index].subtotal)}</strong>`:""}
    ${isCart?`<button class="btn btn-outline-secondary secondary" type="button" data-remove-cart="${index}">Remove</button>`:""}</li>`).join("")}</ul>`;
  if(isCart){
    page("Your cart",`${lines}${error?`<p class="status error" role="alert">${esc(error)}</p>`:`<p>Subtotal <strong>${money(subtotal)}</strong></p>`}
      <div class="actions">${button("/studio","Add another design")}${quote?button("/checkout","Checkout"):""}</div>`);
    for(const remove of main.querySelectorAll("[data-remove-cart]")){
      remove.onclick=()=>{items.splice(Number(remove.dataset.removeCart),1);localStorage.setItem(cartKey,JSON.stringify(items));location.reload();};
    }
    return;
  }
  if(!quote||!quote.shipping.length||!quote.payments.length){
    page("Checkout",`${lines}<p class="status error">${esc(error||"Online checkout is temporarily unavailable. Contact us to arrange your order.")}</p>
      <div class="actions">${button("/cart","Back to cart")}${button("/contact","Contact us")}</div>`);
    return;
  }
  const [customer,addresses]=await Promise.all([api("/api/customer/session").then(state=>state.customer).catch(()=>null),api("/api/customer/addresses").catch(()=>[])]);
  const options=rows=>rows.map(row=>`<option value="${esc(row.id)}">${esc(row.name)}${row.charge===undefined?"":` · ${money(row.charge)}`}</option>`).join("");
  page("Checkout",`${lines}<form class="checkout-card">
    <div class="fields"><label>Name<input name="name" value="${esc(customer?.name||"")}" maxlength="120" autocomplete="name" required></label>
      <label>Email<input type="email" name="email" value="${esc(customer?.email||"")}" maxlength="254" autocomplete="email" required></label>
      <label>Phone<input type="tel" name="phone" maxlength="24" autocomplete="tel" required></label>
      ${addresses.length?`<label>Saved address<select class="form-select" data-saved-address><option value="">Enter a new address</option>${options(addresses.map(address=>({id:address.id,name:address.label})))}</select></label>`:""}
      <label>Delivery address<textarea name="address" maxlength="500" autocomplete="street-address" required></textarea></label>
      <label>Delivery method<select class="form-select" name="shipping" required>${options(quote.shipping)}</select></label>
      <label>Payment method<select class="form-select" name="method" required>${options(quote.payments)}</select></label>
      <label>Promotion code<input name="code" maxlength="40"></label></div>
    <p data-checkout-total aria-live="polite"></p><div class="actions"><button class="btn btn-primary">Place order</button><button type="button" class="secondary" data-apply-code>Apply promotion</button>${button("/cart","Back to cart")}</div>
    <p class="status" role="status"></p></form>`);
  const form=main.querySelector("form"),status=form.querySelector(".status");
  const addressPicker=form.querySelector("[data-saved-address]");
  if(addressPicker)addressPicker.onchange=()=>{form.elements.address.value=addresses.find(item=>item.id===addressPicker.value)?.address||"";};
  const delivery=()=>quote.shipping.find(method=>method.id===form.elements.shipping.value).charge;
  let applied="",discount=0;
  const updateTotal=()=>main.querySelector("[data-checkout-total]").textContent=
    `Total ${money(subtotal+delivery()-discount)}${discount?` · Discount ${money(discount)}`:""}`;
  const resetDiscount=()=>{applied="";discount=0;updateTotal();};
  form.elements.shipping.onchange=resetDiscount;
  form.elements.code.oninput=resetDiscount;
  updateTotal();
  const apply=form.querySelector("[data-apply-code]");
  apply.onclick=async()=>{
    const code=form.elements.code.value.trim();
    const shipping=form.elements.shipping.value;
    apply.disabled=true;
    resetDiscount();
    try{
      const result=await api("/api/checkout/quote",{items,shipping,code});
      if(code!==form.elements.code.value.trim()||shipping!==form.elements.shipping.value)return;
      applied=code;discount=result.discount;updateTotal();
      message(status,code?"Promotion applied.":"Promotion removed.");
    }catch(error){message(status,error.message,true);}
    finally{apply.disabled=false;}
  };
  let key,previous;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(form.elements.code.value.trim()!==applied){message(status,"Apply the promotion code before placing your order.",true);return;}
    const input={...Object.fromEntries(new FormData(form)),expectedSubtotal:subtotal,expectedDelivery:delivery(),expectedDiscount:discount,items};
    const signature=JSON.stringify(input);
    if(signature!==previous){key=crypto.randomUUID();previous=signature;}
    const submit=form.querySelector("button");
    submit.disabled=true;message(status,"Placing your order…");
    try{
      const receipt=await api("/api/checkout/order",input,key);
      try{
        sessionStorage.setItem(receiptKey,JSON.stringify(receipt));
        localStorage.removeItem(cartKey);
        rememberOrder(receipt.id,quote.lines.map(line=>line.name).join(", "));
        location.href=preserveLanguage("/order-confirmation");
      }catch{
        message(status,`Order placed. Save your reference ${receipt.id}.`);
      }
    }catch(failure){message(status,failure.message,true);submit.disabled=false;}
  };
}

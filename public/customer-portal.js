import { icon } from "./icons.js?v=40";
export const accountLinks=[
  ["profile","Profile"],["addresses","Address book"],["orders","Order history"],
  ["designs","Saved designs"],["requests","Customization requests"],["quotations","Quotations"],["invoices","Invoices"],["wishlist","Wishlist"]
];

export async function customerPortal({main,header,api,esc,bdt,message,loadCatalog,studioLink,preserveLanguage,productLink}){
  const [, , section, detail]=location.pathname.split("/");
  const state=await api("/api/customer/session");
  if(!state.customer){location.replace(preserveLanguage("/login"));return;}
  const title=accountLinks.find(([key])=>key===section)?.[1]||"Account dashboard";
  const page=content=>{
    main.classList.add("storefront");
    main.innerHTML=header()+`<section class="information-page checkout-page"><h1>${title}</h1>
      <nav class="product-categories" aria-label="Account"><a href="/account">Dashboard</a>${accountLinks.map(([id,label])=>`<a href="/account/${id}" aria-label="${label}"${id===section?' aria-current="page"':""}>${id==="wishlist"?icon("heart"):label}</a>`).join("")}</nav>
      ${content}</section>`;
  };
  function bindForm(form,url){
    form.onsubmit=async event=>{
      event.preventDefault();
      const submit=form.querySelector("button"),status=form.querySelector(".status");
      submit.disabled=true;message(status,"Saving…");
      try{await api(url,Object.fromEntries(new FormData(form)));location.reload();}
      catch(error){message(status,error.message,true);submit.disabled=false;}
    };
  }
  if(section==="profile"){
    page(`<form class="checkout-card"><label>Name<input name="name" value="${esc(state.customer.name)}" maxlength="120" required></label>
      <label>Email<input type="email" value="${esc(state.customer.email)}" readonly></label>
      <div class="actions"><button class="btn btn-primary">Save profile</button><a class="button secondary" href="/forgot-password">Reset password</a></div><p class="status" role="status"></p></form>`);
    return bindForm(main.querySelector("form.checkout-card"),"/api/customer/profile");
  }
  if(section==="addresses"){
    const addresses=await api("/api/customer/addresses");
    const addressForm=({id="",label="",address=""}={})=>`<form class="checkout-card">
      ${id?`<input type="hidden" name="id" value="${esc(id)}">`:""}
      <label>Label<input name="label" value="${esc(label)}" maxlength="80" required></label>
      <label>Address<textarea name="address" maxlength="500" autocomplete="street-address" required>${esc(address)}</textarea></label>
      <div class="actions"><button class="btn btn-primary">${id?"Save changes":"Add address"}</button>
        ${id?`<button type="button" class="secondary" data-remove-address="${esc(id)}">Remove address</button>`:""}</div>
      <p class="status" role="status"></p></form>`;
    page(addresses.map(addressForm).join("")+addressForm());
    for(const form of main.querySelectorAll("form.checkout-card"))bindForm(form,"/api/customer/addresses");
    for(const button of main.querySelectorAll("[data-remove-address]")){
      button.onclick=async()=>{
        if(!confirm("Remove this saved address?"))return;
        try{await api("/api/customer/addresses",{id:button.dataset.removeAddress,remove:true});location.reload();}
        catch(error){message(button.closest("form").querySelector(".status"),error.message,true);}
      };
    }
    return;
  }
  if(section==="designs"||section==="wishlist"){
    const catalog=await loadCatalog();
    const ids=section==="designs"?state.drafts.map(draft=>draft.product):await api("/api/customer/wishlist");
    const available=ids.flatMap(id=>catalog.products.filter(product=>product.id===id));
    page(available.length?`<ul class="list-group checkout-lines">${available.map(product=>`<li class="list-group-item">
      <a href="${section==="designs"?studioLink(product.id):productLink(product.id)}">${esc(product.name)}</a>
      ${section==="wishlist"?`<button type="button" class="secondary" data-remove-wish="${esc(product.id)}">Remove</button>`:""}</li>`).join("")}</ul><p class="status" role="status"></p>`:
      `<p>${section==="wishlist"?"Your wishlist is empty.":"You have no saved designs."}</p>`);
    for(const button of main.querySelectorAll("[data-remove-wish]")){
      button.onclick=async()=>{
        try{await api("/api/customer/wishlist",{product:button.dataset.removeWish,remove:true});location.reload();}
        catch(error){message(main.querySelector(".status"),error.message,true);}
      };
    }
    return;
  }
  if(section==="requests"){
    const [requests,catalog]=await Promise.all([api("/api/customer/requests"),loadCatalog()]);
    const requested=new URLSearchParams(location.search).get("product");
    page(`<form class="checkout-card"><label>Product<select class="form-select" name="product" required>
      ${catalog.products.map(product=>`<option value="${esc(product.id)}"${product.id===requested?" selected":""}>${esc(product.name)}</option>`).join("")}</select></label>
      <label>Quantity<input name="quantity" type="number" min="1" max="1000000" required></label>
      <label>Requirements<textarea name="brief" maxlength="1000" required></textarea></label>
      <div class="actions"><button class="btn btn-primary">Send request</button></div><p class="status" role="status"></p></form>
      ${requests.length?`<ul class="list-group checkout-lines">${requests.map(request=>`<li class="list-group-item">
        <div><strong>${esc(request.product)}</strong><p>${esc(request.brief)}</p></div><span>${esc(request.status)}</span></li>`).join("")}</ul>`:""}`);
    const form=main.querySelector("form.checkout-card"),status=form.querySelector(".status");
    let previous,key;
    form.onsubmit=async event=>{
      event.preventDefault();
      const input=Object.fromEntries(new FormData(form));
      input.quantity=Number(input.quantity);
      const signature=JSON.stringify(input);
      if(signature!==previous){previous=signature;key=crypto.randomUUID();}
      const submit=form.querySelector("button");
      submit.disabled=true;
      try{await api("/api/customer/requests",input,key);location.reload();}
      catch(error){message(status,error.message,true);submit.disabled=false;}
    };
    return;
  }
  if(section==="quotations"){
    const quotes=await api("/api/customer/quotations");
    page(quotes.length?`<ul class="list-group checkout-lines">${quotes.map(quote=>`<li class="list-group-item">
      <strong>${esc(quote.product)}</strong><span>${esc(quote.status)}</span><span>${bdt(quote.subtotal/100)}</span></li>`).join("")}</ul>`:"<p>You have no quotations yet.</p>");
    return;
  }
  const orders=await api("/api/customer/orders");
  const visible=section==="invoices"?orders.filter(order=>order.payment==="Paid"):orders;
  const money=order=>bdt((order.subtotal+(order.delivery||0)-(order.discount||0))/100);
  if(detail){
    const order=visible.find(item=>item.id===detail);
    page(order?`<article class="checkout-card"><h2>${section==="invoices"?"Invoice":"Order details"}</h2><p>Reference ${esc(order.id)}</p>
      <p>${esc(order.product)} · ${esc(order.quantity)} units</p><p>Total <strong>${money(order)}</strong></p>
      <p>Fulfillment: ${esc(order.fulfillment)} · Payment: ${esc(order.payment)}</p>
      ${order.tracking?`<p>Tracking number: ${esc(order.tracking)}</p>`:""}
      ${section==="invoices"?'<div class="actions"><button type="button" class="btn btn-primary" data-print-invoice>Print invoice</button></div>':""}</article>`:"<p>This record is unavailable.</p>");
    const print=main.querySelector("[data-print-invoice]");
    if(print)print.onclick=()=>window.print();
    return;
  }
  page(visible.length?`<ul class="list-group checkout-lines">${visible.map(order=>`<li class="list-group-item">
    <a href="/account/${section}/${esc(order.id)}">${esc(order.product)}</a><span>${esc(order.payment)}</span><strong>${money(order)}</strong></li>`).join("")}</ul>`:
    `<p>${section==="invoices"?"Paid invoices will appear here.":"Orders placed while signed in appear here."}</p>`);
}

export function passwordPage({main,header,api,message,preserveLanguage}){
  const reset=location.pathname==="/reset-password";
  const token=new URLSearchParams(location.search).get("token");
  if(token)history.replaceState(null,"",preserveLanguage("/reset-password"));
  main.classList.add("storefront");
  main.innerHTML=header()+`<section class="information-page checkout-page"><h1>${reset?"Reset password":"Forgot password"}</h1>
    <form class="checkout-card">${reset?'<label>New password<input type="password" name="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>':'<label>Email<input name="email" type="email" maxlength="254" autocomplete="email" required></label>'}
      <div class="actions"><button class="btn btn-primary">${reset?"Set new password":"Send reset link"}</button><a class="button secondary" href="/login">Back to sign in</a></div>
      <p class="status" role="status"></p></form></section>`;
  const form=main.querySelector("form.checkout-card"),status=form.querySelector(".status");
  form.onsubmit=async event=>{
    event.preventDefault();
    const submit=form.querySelector("button");
    submit.disabled=true;
    try{
      await api(reset?"/api/customer/reset":"/api/customer/forgot",{...Object.fromEntries(new FormData(form)),token});
      if(reset)location.href=preserveLanguage("/login");
      else message(status,"If an account exists for this email, you’ll receive a reset link.");
    }catch(error){message(status,error.message,true);}
    finally{submit.disabled=false;}
  };
}

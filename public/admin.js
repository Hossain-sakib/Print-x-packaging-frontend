import { icon } from "./icons.js?v=40";
import { workflows, columns } from "./definitions.js?v=30";

export function openAdmin({main,esc,bdt,total,header,api,message,popup,confirmAction,notify}){
const sections=[["overview","Overview"],["orders","Orders & customers"],["inventory","Inventory & suppliers"],["wholesale","Wholesale"],["promotions","Promotions"],["payments","Payments & shipping"],["reports","Reports & staff access"],["catalog","Catalog & customization"]];
const sectionIcons={overview:"overview",orders:"orders",inventory:"inventory",wholesale:"wholesale",promotions:"tag",payments:"card",reports:"chart",catalog:"storefront"};
const sectionRoles={overview:["orders","inventory","finance","marketing"],orders:["orders","finance"],inventory:["inventory"],wholesale:["orders"],promotions:["marketing"],payments:["finance"],reports:["orders","inventory","finance","marketing"],catalog:["marketing","orders"]};

function field(field,data,preset={}){
  const [key,label,type]=field; const value=preset[key]??"";
  if(Array.isArray(type))return `<label>${label}<select class="form-select" name="${key}">${type.map(v=>`<option${v===value?" selected":""}>${esc(v)}</option>`).join("")}</select></label>`;
  if(type?.startsWith("@")){
    const group=type.slice(1);
    let entries=data[group]??[];
    if(group==="methods"&&data.cod)entries=[{id:"cod",name:"Cash on delivery"},...entries];
    return `<label>${label}<select class="form-select" name="${key}" data-collection="${group}"><option value="">Select</option>${entries.map(row=>`<option value="${esc(row.id)}"${row.id===value?" selected":""}>${esc(row.name||row.title||row.reference||row.code||row.customer||[row.sku,row.location].join(" · "))}</option>`).join("")}</select></label>`;
  }
  if(type==="textarea")return `<label class="editor-textarea">${label}<textarea name="${key}" rows="3" maxlength="${key==="body"?16000:1500}">${esc(value)}</textarea></label>`;
  if(type==="checkbox")return `<label><input name="${key}" type="checkbox"${value===true?" checked":""}>${label}</label>`;
  return `<label>${label}<input name="${key}" type="${type==="money"?"number":type||"text"}" value="${esc(type==="money"&&value!==""?value/100:value)}"${type==="money"?' step=".01"':""}></label>`;
}
function table(title,items,cols,{report=false,invoices=false,orders=false,edit=null,editStock=null}={}){
  const host=document.createElement("section");host.className="panel";
  host.innerHTML=`<h2>${esc(title)}</h2><div class="filters"><label>Search<input type="search" placeholder="Search records"></label>${report||orders?'<label>From<input type="date" name="from"></label><label>To<input type="date" name="to"></label>':""}${orders?'<label>Fulfillment<select class="form-select" name="fulfillment"><option value="">All</option><option>Pending</option><option>Packed</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option><option>Returned</option></select></label><label>Payment<select class="form-select" name="payment"><option value="">All</option><option>Unpaid</option><option>Paid</option><option>Refunded</option></select></label>':""}${report?'<button class="secondary" type="button" data-csv>Export CSV</button>':""}</div><div class="table-wrap table-responsive" tabindex="0" aria-label="${esc(title)}"></div>
    <nav class="table-pagination" aria-label="${esc(title)} pages" hidden>
      <button type="button" class="secondary" data-previous>Previous</button>
      <span role="status" data-page-status></span>
      <button type="button" class="secondary" data-next-page>Next</button>
    </nav>`;
  const cell=(row,key)=> ({total:()=>bdt(total(row)/100),available:()=>row.onHand-row.reserved,due:()=>row.quantity-row.received,
    subtotal:()=>bdt(row.subtotal/100),price:()=>bdt(row.price/100),charge:()=>bdt(row.charge/100),
    verified:()=>row.verified?"Verified":"Saved · verification pending",date:()=>row.date?.slice(0,10)})[key]?.() ??
    (typeof row[key]==="boolean"?row[key]?"Yes":"No":row[key]??"");
  const pagination=host.querySelector(".table-pagination");
  const previous=pagination.querySelector("[data-previous]");
  const next=pagination.querySelector("[data-next-page]");
  const pageSize=25;
  let result=[],page=0;
  function draw(){
    const term=host.querySelector("input[type=search]").value.trim().toLowerCase();
    const selector=name=>host.querySelector(`[name="${name}"]`)?.value||"";
    const from=selector("from"),to=selector("to"),fulfillment=selector("fulfillment"),payment=selector("payment");
    result=items.filter(row=>{const d=(row.date||"").slice(0,10);return(!from||d>=from)&&(!to||d<=to)&&(!fulfillment||row.fulfillment===fulfillment)&&(!payment||row.payment===payment)&&cols.some(([key])=>String(cell(row,key)).toLowerCase().includes(term));});
    const start=page*pageSize;
    const visible=result.slice(start,start+pageSize);
    pagination.hidden=result.length<=pageSize;
    previous.disabled=page===0;
    next.disabled=start+visible.length>=result.length;
    pagination.querySelector("[data-page-status]").textContent=`${start+1}–${start+visible.length} of ${result.length}`;
    host.querySelector(".table-wrap").innerHTML=result.length?`<table class="table align-middle"><thead><tr>${cols.map(([,label])=>`<th scope="col">${label}</th>`).join("")}${invoices?"<th>Invoice</th>":edit?"<th>Actions</th>":""}</tr></thead><tbody>${visible.map((row,i)=>`<tr>${cols.map(([key])=>`<td>${key==="onHand"&&editStock?`<button type="button" class="secondary" data-stock-row="${i}" aria-label="Edit on hand for ${esc(row.sku)} at ${esc(row.location)}">${esc(row.onHand)}</button>`:esc(cell(row,key))}</td>`).join("")}${invoices?`<td><button class="secondary" data-invoice="${i}">View</button></td>`:edit?`<td><button class="secondary" data-edit-row="${i}">Edit</button></td>`:""}</tr>`).join("")}</tbody></table>`:"<p>No records match.</p>";
    for(const button of host.querySelectorAll("[data-edit-row]"))button.onclick=()=>edit(visible[Number(button.dataset.editRow)]);
    for(const button of host.querySelectorAll("[data-stock-row]")){
      button.onclick=()=>{
        const index=Number(button.dataset.stockRow),row=visible[index],editor=document.createElement("form");
        editor.className="stock-row-editor";
        editor.innerHTML=`<label>On hand<input name="quantity" type="number" min="${row.reserved}" max="1000000000" step="1" value="${row.onHand}" required></label>
          <label>Reason<input name="reason" maxlength="1500" required></label>
          <div class="actions"><button type="submit">Save</button><button type="button" class="secondary">Cancel</button></div>
          <p class="status" role="status"></p>`;
        button.replaceWith(editor);
        const [save,cancel]=editor.querySelectorAll("button");
        const status=editor.querySelector(".status");
        cancel.onclick=()=>{editor.replaceWith(button);button.focus();notify("cancelled","No stock changes were made.");};
        editor.elements.quantity.focus();
        let key,payload;
        editor.onsubmit=async event=>{
          event.preventDefault();
          if(save.disabled)return;
          const values={id:row.id,expectedOnHand:row.onHand,targetOnHand:editor.elements.quantity.valueAsNumber,reason:editor.elements.reason.value.trim()};
          const nextPayload=JSON.stringify(values);
          if(payload!==nextPayload){payload=nextPayload;key=crypto.randomUUID();}
          save.disabled=cancel.disabled=true;
          message(status,"Saving…");
          try{
            const updated=await editStock(values,key);
            Object.assign(row,updated);
            draw();
            host.querySelector(`[data-stock-row="${index}"]`)?.focus({preventScroll:true});
          }catch(error){message(status,error.message,true);}
          finally{save.disabled=cancel.disabled=false;}
        };
      };
    }
    host.querySelectorAll("[data-invoice]").forEach(btn=>btn.onclick=()=>{
      const row=visible[btn.dataset.invoice];
      const dialog=popup("Print X Packaging invoice",`<p>${esc(row.id)}</p><p>${esc(row.customer)} · ${esc(row.email)}</p><p>${esc(row.product)} × ${row.quantity}</p>${row.phone?`<p>${esc(row.phone)}</p>`:""}${row.design?`<p>${esc(row.design.h)} × ${esc(row.design.w)} × ${esc(row.design.f)} in · ${esc(row.design.paper)} · ${esc(row.design.handle)} · ${esc(row.design.colors)} colors · ${esc(row.design.lamination)} lamination</p><p>${esc([row.design.foil&&"Foil",row.design.uv&&"Spot UV",row.design.autolock&&"Autolock",...row.design.extras].filter(Boolean).join(", "))}</p>`:""}${row.requirements?`<p>${esc(row.requirements)}</p>`:""}${row.address?`<p>${esc(row.address)}</p>`:""}
        ${row.lines?.length?`<ul>${row.lines.map(line=>`<li><strong>${esc(line.name)} × ${esc(line.quantity)}</strong>
        <p>${esc(line.specifications?.join(" · ")||"")}</p></li>`).join("")}</ul>`:""}<p>Subtotal ${bdt(row.subtotal/100)} · Shipping ${bdt(row.delivery/100)} · Discount ${bdt(row.discount/100)}</p><p><strong>Total ${bdt(total(row)/100)}</strong></p><button id="print-invoice">Print invoice</button>`,"invoice");
      dialog.querySelector("#print-invoice").onclick=()=>window.print();
    });
  }
  host.querySelector(".filters").addEventListener("input",()=>{page=0;draw();});
  previous.onclick=()=>{page--;draw();};
  next.onclick=()=>{page++;draw();};
  draw();
  host.querySelector("[data-csv]")?.addEventListener("click",()=>{
    const q=value=>{ const raw=String(value);return '"'+(/^[\s]*[=+@\-]/.test(raw)?"'":"")+raw.replaceAll('"','""')+'"';};
    const csv=[cols.map(([,label])=>q(label)),...result.map(row=>cols.map(([key])=>q(cell(row,key))))].map(row=>row.join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})), link=document.createElement("a");
    link.href=url;link.download=title.toLowerCase().replaceAll(" ","-")+".csv";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  return host;
}

async function admin(){
  main.classList.add("staff-area");
  let user;
  try{user=await api("/api/session");}catch{
    main.innerHTML=header()+`<section class="panel login"><h1>Staff sign in</h1><form id="login"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button>Sign in</button><p class="status" role="status"></p></form></section>`;
    document.querySelector("#login").onsubmit=async event=>{
      event.preventDefault();const form=event.currentTarget;
      try{await api("/api/login",Object.fromEntries(new FormData(form)));await admin();}
      catch(error){message(form.querySelector(".status"),error.message,true);}
    };return;
  }
  const scope=sections.filter(([key])=>user.role==="admin"||sectionRoles[key].includes(user.role));
  let active=scope.some(([key])=>key===location.hash.slice(1))?location.hash.slice(1):"overview";
  let data,selectedProductId="";
  try{data=await api("/api/admin");}catch(error){main.innerHTML=header()+`<p class="shell">${esc(error.message)}</p>`;return;}
  const sectionButtons=scope.map(([key,title])=>`<button type="button" data-section="${key}">${icon(sectionIcons[key])}<span>${title}</span></button>`).join("");
  main.innerHTML=header(true)+`<div class="dashboard"><aside class="sidebar"><div class="staff-identity"><span aria-hidden="true">${esc((user.name||user.email).slice(0,1).toUpperCase())}</span><div><strong>${esc(user.name||user.email)}</strong><small>${esc(user.role)}</small></div></div><nav aria-label="Staff dashboard">${sectionButtons}</nav></aside>
  <section class="workspace"><details class="mobile-dashboard-menu"><summary>${icon("sliders")} <span data-dashboard-section-name>Overview</span></summary><nav class="mobile-dashboard-tabs" aria-label="Dashboard sections">${sectionButtons}</nav></details><div id="section"></div></section></div>`;
  document.querySelector("#logout").onclick=async()=>{await api("/api/logout",{});await admin();};
  const section=document.querySelector("#section");
  document.querySelectorAll("[data-section]").forEach(button=>button.onclick=()=>render(button.dataset.section));
  function append(title,group,settings={}){
    section.append(table(title,data[group]??[],columns[group],settings));
  }
  function workflow(entry,container){
    const [action,title,fields,confirm]=entry, element=document.createElement("details");
    element.dataset.workflow=action;
    element.innerHTML=`<summary>${title}</summary><form><div class="fields">${fields.map(f=>field(f,data,action==="contact"?data.contact:action==="site"?data.site:action==="products"?{visible:false}:action==="profile"?user:action==="cod"?{enabled:data.cod}:{})).join("")}</div><button>Save</button>${action==="banner"?'<button type="button" class="secondary" data-preview>Preview</button>':""}<p class="status" role="status"></p></form>`;
    const form=element.querySelector("form"),status=form.querySelector(".status"),button=form.querySelector("button");
    const existing=form.querySelector("select[name=id]");
    if(action==="productPricing"&&existing){
      const dedicated=new Set(data.products.filter(item=>item.polyPricing||item.id==="shopping-bag").map(item=>item.id));
      for(const option of [...existing.options])if(dedicated.has(option.value))option.remove();
    }
    existing?.addEventListener("change",()=>{
      const selected=(data[existing.dataset.collection]||[]).find(row=>row.id===existing.value);
      const match=action==="productPricing"?{minimum:1,quantityStep:1,unitPrice:0,setup:0,enabled:false,fixed:false,fixedQuantity:false,...selected?.pricing}:selected;
      if(!match){form.reset();return;}
      for(const [key,,type] of fields){
        if(key==="id")continue;
        if(action==="products"&&key==="visible"){form.elements[key].checked=match.visible!==false;continue;}
        if(action==="products"&&key==="catalogHidden"){form.elements[key].checked=match.catalogHidden===true;continue;}
        if(!(key in match))continue;
        if(type==="checkbox")form.elements[key].checked=Boolean(match[key]);
        else form.elements[key].value=type==="money"?match[key]/100:match[key];
      }
    });
    form.querySelector("[data-preview]")?.addEventListener("click",()=>popup(form.elements.title.value||"Banner preview",`<p>${esc(form.elements.message.value)}</p>`));
    let retry={payload:"",key:""};
    form.onsubmit=async event=>{
      event.preventDefault();
      if(confirm&&!confirmAction(title+"?"))return;
      const values=Object.fromEntries(fields.map(([key,,type])=>{
        const input=form.elements[key];
        return [key,type==="checkbox"?input.checked:type==="money"?(action==="discount"&&key==="value"&&form.elements.kind.value==="percent"?Number(input.value):Math.round(Number(input.value)*100)):type==="number"?Number(input.value):input.value];
      }));
      const endpoint={profile:"/api/profile",password:"/api/profile",staff:"/api/staff",integrations:"/api/integrations"}[action]||"/api/admin";
      const payload=endpoint==="/api/admin"?{action,values}:values;
      const signature=JSON.stringify(payload);
      if(signature!==retry.payload)retry={payload:signature,key:crypto.randomUUID()};
      button.disabled=true;message(status,"Saving…");
      try{
        const result=await api(endpoint,payload,retry.key);
        if(action==="products")selectedProductId=result.id;
        retry={payload:"",key:""};
        if(action==="password"){await admin();return;}
        data=await api("/api/admin");render(active);
        const notice=document.createElement("p");notice.className="status";notice.setAttribute("role","status");notice.textContent="Saved.";section.prepend(notice);
      }catch(error){message(status,error.message,true);}
      finally{button.disabled=false;}
    };
    container.append(element);
  }
  function render(tab){
    active=tab;history.replaceState(null,"","#"+tab);
    const menu=main.querySelector(".mobile-dashboard-menu");
    section.dataset.activeSection=tab;
    menu.open=false;
    menu.querySelector("[data-dashboard-section-name]").textContent=sections.find(([key])=>key===tab)[1];
    document.querySelectorAll("[data-section]").forEach(button=>button.setAttribute("aria-current",String(button.dataset.section===tab)));
    section.innerHTML=`<header class="section-heading"><div class="workspace-title"><span aria-hidden="true">${icon(sectionIcons[tab])}</span><h1>${esc(sections.find(([key])=>key===tab)[1])}</h1></div><a class="button btn btn-outline-secondary secondary" href="/" target="_blank" rel="noopener">View storefront</a></header>`;
    if(data.rules&&["overview","catalog"].includes(tab)){
      const tools=document.createElement("section");tools.className="panel catalog-workspace";
      tools.innerHTML=`<div><h2>Manage your catalog</h2><p>Create a draft product, add photos and pricing, then publish when it’s ready.</p></div>
        <div class="actions"><button type="button" data-start="product">${icon("boxPlus")} Add product</button><button type="button" class="secondary" data-start="rules">${icon("sliders")} Add pricing rules</button><button type="button" class="secondary" data-start="photos">${icon("image")} Upload photos</button><button type="button" class="secondary" data-start="site">${icon("storefront")} Edit homepage</button></div>`;
      section.append(tools);
      tools.querySelectorAll("[data-start]").forEach(button=>button.onclick=()=>{
        const action=button.dataset.start;
        if(active!=="catalog")render("catalog");
        const target=section.querySelector({product:'[data-workflow="products"]',rules:".product-rules",photos:".portfolio-admin",site:'[data-workflow="site"]'}[action]);
        if(!target)return;
        if(target instanceof HTMLDetailsElement){target.hidden=false;target.open=true;}
        target.scrollIntoView({block:"start"});
        if(action==="product"){target.querySelector("form").reset();target.querySelector("[name=name]").focus({preventScroll:true});}
        else {
          const field=target.querySelector(action==="photos"?'[name="product"]':"select,input");
          if((action==="rules"||action==="photos")&&selectedProductId&&[...field.options].some(option=>option.value===selectedProductId)){
            field.value=selectedProductId;field.dispatchEvent(new Event("change"));
          }
          field?.focus({preventScroll:true});
        }
      });
    }
    const list={"orders":"orders","inventory":"inventory","wholesale":"wholesale","promotions":"promotions","payments":"payments","reports":"staff","catalog":"catalog"}[tab];
    if(list){
      const block=document.createElement("div");block.className="forms";
      const tools=document.createElement("section");tools.className="panel workflow-tools";
      tools.innerHTML='<div class="workflow-heading"><h2>Actions</h2><label>Find an action<input type="search" placeholder="Search available actions"></label></div><p class="workflow-no-match" hidden>No actions match.</p>';
      tools.append(block);section.append(tools);
      const filter=tools.querySelector("input");
      filter.oninput=()=>{
        const query=filter.value.trim().toLowerCase();
        let matches=0;
        for(const item of block.children){
          item.hidden=!item.querySelector("summary").textContent.toLowerCase().includes(query);
          if(!item.hidden)matches++;
        }
        tools.querySelector(".workflow-no-match").hidden=matches>0;
      };
      for(const entry of workflows[list]){
        if(user.role!=="admin"&&(["staff","integrations","products","site","productPricing"].includes(entry[0])||
          (user.role==="finance"&&["order","fulfillment"].includes(entry[0]))||(user.role==="orders"&&entry[0]==="payment")))continue;
        workflow(entry,block);
      }
      if(user.role==="admin"&&tab==="payments")workflow(workflows.staff.find(row=>row[0]==="integrations"),block);
    }
    const paid=data.orders.filter(r=>r.payment==="Paid"), low=data.stock.filter(r=>r.onHand-r.reserved<=r.threshold);
    if(tab==="overview"){
      const metrics=document.createElement("div");metrics.className="metric-grid";
      metrics.innerHTML=`<article class="metric"><header>${icon("card")} Confirmed sales</header><strong>${bdt(paid.reduce((sum,row)=>sum+total(row),0)/100)}</strong></article><article class="metric"><header>${icon("orders")} Orders</header><strong>${data.orders.length}</strong></article><article class="metric"><header>${icon("alert")} Low-stock alerts</header><strong>${low.length}</strong></article>`;section.querySelector(".section-heading").after(metrics);
      const trend={};for(const row of paid){const date=row.paidAt.slice(0,10);trend[date]=(trend[date]||0)+total(row);}
      const bars=Object.entries(trend).sort().slice(-7),peak=Math.max(1,...bars.map(([,amount])=>amount));
      const chart=document.createElement("div");chart.className="panel sales-overview";
      chart.innerHTML=`<h2>Recent sales trend</h2>${bars.length?`<div class="sales-bars">${bars.map(([date,amount])=>`<div><span>${date}</span><i style="width:${amount/peak*100}%" aria-hidden="true"></i><strong>${bdt(amount/100)}</strong></div>`).join("")}</div>`:"<p>Confirmed payments will appear here.</p>"}`;section.append(chart);
      const shortcuts=document.createElement("div");shortcuts.className="actions quick";scope.filter(([key])=>key!=="overview").slice(0,4).forEach(([key,title])=>{const button=document.createElement("button");button.className="secondary";button.textContent=title;button.onclick=()=>render(key);shortcuts.append(button);});section.append(shortcuts);
      section.append(table("Recent orders",data.orders.slice(-8).reverse(),columns.orders),table("Low-stock alerts",low,columns.stock));
    }
    if(tab==="orders")append("Orders and customer history","orders",{invoices:true,orders:true});
    if(tab==="inventory"){
      let movements=table("Movement history",data.movements,columns.movements,{report:true});
      const editStock=async(values,key)=>{
        await api("/api/admin",{action:"adjustment",values},key);
        data=await api("/api/admin");
        const updated=table("Movement history",data.movements,columns.movements,{report:true});
        movements.replaceWith(updated);
        movements=updated;
        return data.stock.find(row=>row.id===values.id);
      };
      append("Stock by location","stock",{editStock});
      section.append(movements);
      append("Suppliers","suppliers");
      append("Purchase orders","purchases");
    }
    if(tab==="wholesale"){append("Buyer applications","buyers");append("Wholesale price list","priceList");append("Quotes","quotes");}
    if(tab==="promotions"){append("Published and draft banners","banners");append("Discount codes","discounts");}
    if(tab==="orders")append("Customization requests","customRequests");
    if(tab==="promotions")append("Blog and policy pages","articles");
    if(tab==="payments"){append("Shipping methods","shipping");append("Manual payment methods","methods");if(user.role==="admin")append("Gateway and courier status","integrations");}
    if(tab==="reports"){
      if(["admin","orders","finance"].includes(user.role)){section.append(table("Sales",paid.map(row=>({...row,date:row.paidAt})),columns.orders,{report:true}),table("Receivables",data.orders.filter(row=>row.payment==="Unpaid"&&!["Cancelled","Returned"].includes(row.fulfillment)),columns.orders,{report:true}));}
      if(["admin","inventory"].includes(user.role)){append("Inventory","stock",{report:true});append("Inventory movements","movements",{report:true});}
      if(["admin","orders"].includes(user.role))append("Wholesale","quotes",{report:true});
      if(user.role==="admin"){append("Staff roles","staff");append("Audit log","audit",{report:true});}
    }
    if(tab==="catalog"&&data.rules){
      append("Products","products",{edit:product=>{
        selectedProductId=product.id;
        const editor=section.querySelector('[data-workflow="products"]');
        if(!editor)return;
        const search=section.querySelector(".workflow-heading input");
        search.value="";search.dispatchEvent(new Event("input"));
        editor.open=true;
        const pick=editor.querySelector("select[name=id]");
        pick.value=product.id;
        pick.dispatchEvent(new Event("change"));
        editor.querySelector("input[name=name]").focus();
      }});
      const rulesPanel=document.createElement("section");
      rulesPanel.className="panel product-rules";
      rulesPanel.innerHTML=`<h2>Product pricing tiers and options</h2><p><button type="button" class="secondary" data-bag-pricing>${icon("bags")} Edit Shopping Bag formula</button></p><p class="hint">Under Actions, enter a selling price and enable fixed purchase for ready-to-order products. Configure foil, UV and other add-ons below. Set a product-specific selling price, link a shared or construction rate, or mark the option as quote required. Quantity tiers, setup fees and markup apply only to production estimates.</p>
        <form><label>Product<select class="form-select" name="product" required><option value="">Choose a product</option>${data.products.filter(product=>product.id!=="shopping-bag"&&!product.polyPricing).map(product=>`<option value="${esc(product.id)}">${esc(product.name)}</option>`).join("")}</select></label>
        <fieldset class="rule-sections" disabled>
          <h3>Quantity tiers</h3><div data-tiers></div><button type="button" class="secondary" data-add-tier>Add tier</button>
          <h3>Customization options</h3><div data-groups></div><button type="button" class="secondary" data-add-group>Add option group</button>
          <div class="actions rule-save"><button>Save product rules</button></div>
        </fieldset><p class="status" role="status"></p></form>`;
      const ruleForm=rulesPanel.querySelector("form"), productSelect=ruleForm.elements.product;
      const tierList=ruleForm.querySelector("[data-tiers]"),groupList=ruleForm.querySelector("[data-groups]");
      const removeButton='<button class="secondary" type="button" data-remove>Remove</button>';
      function addTier(tier={minimum:1,quantityStep:1,unitPrice:0}){
        const row=document.createElement("div");row.className="fields rule-row rule-tier";
        row.innerHTML=`<label>From quantity<input name="minimum" type="number" min="1" max="1000000" required value="${tier.minimum}"></label><label>Unit rate (BDT)<input name="unitPrice" type="number" min="0" step=".01" required value="${tier.unitPrice/100}"></label>${removeButton}`;
        row.querySelector("[data-remove]").onclick=()=>row.remove();
        tierList.append(row);
      }
      function addGroup(group={id:crypto.randomUUID(),name:"",required:false,choices:[]}){
        const row=document.createElement("section");row.className="rule-group";row.dataset.id=group.id;
        row.innerHTML=`<div class="fields rule-row rule-group-heading"><label>Option name<input name="groupName" maxlength="100" required value="${esc(group.name)}"></label><label><input type="checkbox" name="required" ${group.required?"checked":""}> Required</label>${removeButton}</div><div class="rule-choices"></div><button type="button" class="secondary" data-add-choice>Add choice</button>`;
        const choiceList=row.querySelector(".rule-choices");
        function addChoice(choice={id:crypto.randomUUID(),name:"",extra:0,basis:"unit"}){
          const item=document.createElement("div");item.className="fields rule-row rule-choice";item.dataset.id=choice.id;
          const variants=data.products.find(product=>product.id===productSelect.value)?.packaging?.variants||[];
          const finishNames={inside:"Inside print",liner:"Inner liner",foil:"Foil print",uv:"Spot UV"};
          const constructionRates=variants.map(variant=>`<optgroup label="${esc(variant.name)}">${Object.entries(finishNames).map(([key,label])=>
            `<option value="${esc(variant.id)}:${key}">${label}</option>`).join("")}</optgroup>`).join("");
          item.innerHTML=`<label>Choice<input name="choiceName" maxlength="100" required value="${esc(choice.name)}"></label><label>Surcharge (BDT)<input name="extra" type="number" min="0" step=".01" required value="${choice.extra/100}"></label><label>Pricing rule<select class="form-select" name="basis"><option value="unit">Per unit</option><option value="order">Per order</option><option value="foil">Shared foil per unit</option><option value="uv">Shared spot UV per unit</option><option value="quote">Quote required</option>${constructionRates}</select></label>${removeButton}`;
          const source=item.querySelector("[name=basis]");
          source.value=choice.quoteOnly?"quote":choice.constructionRate||choice.sharedFinish||choice.basis;
          if(!source.value)source.value="quote";
          function syncRate(){
            item.querySelector("[name=extra]").disabled=!["unit","order"].includes(source.value);
          }
          source.oninput=syncRate;
          syncRate();
          item.querySelector("[data-remove]").onclick=()=>item.remove();
          choiceList.append(item);
        }
        row.querySelector("[data-remove]").onclick=()=>row.remove();
        row.querySelector("[data-add-choice]").onclick=()=>addChoice();
        group.choices.length?group.choices.forEach(addChoice):addChoice();
        groupList.append(row);
      }
      productSelect.onchange=()=>{
        tierList.replaceChildren();groupList.replaceChildren();
        const product=data.products.find(item=>item.id===productSelect.value);
        ruleForm.querySelector("fieldset").disabled=!product;
        product?.customization?.tiers.forEach(addTier);
        product?.customization?.groups.forEach(addGroup);
        message(ruleForm.querySelector(".status"),"");
      };
      ruleForm.querySelector("[data-add-tier]").onclick=()=>addTier();
      ruleForm.querySelector("[data-add-group]").onclick=()=>addGroup();
      ruleForm.onsubmit=async event=>{
        event.preventDefault();
        const status=ruleForm.querySelector(".status"),button=ruleForm.querySelector("button:not([type])");
        const number=(element,name)=>element.querySelector('[name="'+name+'"]').valueAsNumber;
        const tiers=[...tierList.children].map(row=>({minimum:number(row,"minimum"),unitPrice:Math.round(number(row,"unitPrice")*100)}));
        const groups=[...groupList.children].map(row=>({id:row.dataset.id,name:row.querySelector("[name=groupName]").value,
          required:row.querySelector("[name=required]").checked,choices:[...row.querySelector(".rule-choices").children].map(item=>({
            id:item.dataset.id,name:item.querySelector("[name=choiceName]").value,extra:Math.round(number(item,"extra")*100),
            basis:item.querySelector("[name=basis]").value==="order"?"order":"unit",
            sharedFinish:["foil","uv"].includes(item.querySelector("[name=basis]").value)?item.querySelector("[name=basis]").value:undefined,
            quoteOnly:item.querySelector("[name=basis]").value==="quote",
            constructionRate:item.querySelector("[name=basis]").value.includes(":")?item.querySelector("[name=basis]").value:undefined
          }))}));
        button.disabled=true;
        try{
          await api("/api/admin",{action:"productRules",values:{id:productSelect.value,tiers,groups}},crypto.randomUUID());
          data=await api("/api/admin");
          message(status,"Product rules saved.");
        }catch(error){message(status,error.message,true);}
        finally{button.disabled=false;}
      };
      rulesPanel.querySelector("[data-bag-pricing]").onclick=()=>section.querySelector(".bag-pricing")?.scrollIntoView({block:"start"});
      section.append(rulesPanel);
      const modelsPanel=document.createElement("section");
      modelsPanel.className="panel";
      const finishFields=[["foil","Foil print"],["uv","Spot UV"],["liner","Inner liner"]];
      modelsPanel.innerHTML=`<h2>3D models and production rules</h2>
        <form><label>Product<select class="form-select" name="product" required><option value="">Choose a product</option>${data.products.filter(item=>item.id!=="shopping-bag"&&!item.polyPricing).map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("")}</select></label>
        <fieldset disabled>
          <label>Production notes<textarea name="notes" rows="5" maxlength="12000"></textarea></label>
          <label>Drawer deduction per magnetic box (BDT)<input name="drawerDeduction" type="number" min="0" max="100000" step=".01" placeholder="Leave blank to disable drawer conversion"></label>
          <p class="hint" data-construction-pricing-status></p>
          <div class="fields" data-variant-quick-edit>
            <label>Construction<select class="form-select" name="quickVariant"></select></label>
            <label>Minimum order<input name="quickMinimum" type="number" min="1" max="1000000" step="1"></label>
            <label><input type="checkbox" name="quickApproximate"> Approximate rate (confirm before ordering)</label>
            <label>Base cost (BDT per box)<input name="quickBaseRate" type="number" min=".01" max="100000" step=".01" placeholder="Quote required"></label>
            <label>Inside print cost (BDT per box)<input name="quickInsideRate" type="number" min="0" max="100000" step=".01" placeholder="Quote required"></label>
          </div>
          <p class="hint" data-shared-apparel hidden>Shirt, Panjabi and Saree boxes share pricing for matching constructions.</p>
          <details><summary>Finish rates</summary><div class="fields">${finishFields.map(([key,label])=>
            `<label>${label} cost (BDT per box)<input name="quick-${key}-price" type="number" min="0" max="100000" step=".01"></label>
            <label>${label} minimum<input name="quick-${key}-minimum" type="number" min="1" max="1000000" step="1"></label>`).join("")}</div>
            <p class="hint">Blank cost disables the finish. Production formulas use the shared foil and UV rates.</p>
          </details>
          <details><summary>Construction details and pricing rules</summary>          <label>Model variants and rates<textarea class="font-monospace" name="variants" rows="14" spellcheck="false" required></textarea></label></details>
          <details><summary>Variant fields</summary><p>Dimensions are length, width and height in inches. Styles: hinged, two-part, handled, window, carton, magnetic, drawer. Papers: swedish, duplex, kraft, rigid. Cavities is the number of insert slots. Set insertColumns for a grid of slots. Set insidePrintRate to the internal BDT cost per box for optional inside printing. Leave it blank or null to request a quote for inside printing. Set sleeveBack to open or closed for the drawer sleeve. Set minimum to the minimum order quantity for the construction. Finish-specific minimums apply when that finish is selected.</p>
            <p>For each sheet axis enter coefficients in H, L, W, allowance order. Set perBox to the sheets per box and provisional to true for unconfirmed formulas. Use null for cutSheet when unknown.</p>
            <p>Rates are internal BDT per unit at the listed dimensions. Approximate rates scale by box surface area until you confirm the unit cost. A rates object contains base and liner, foil and uv. Each option has price and minimum fields, or null. Use rates: null for quote-only models, production calculations, or models using the existing product pricing tiers.</p>
            <p>For confirmed sheet-based estimates, add a production object with minimum, extraSheets, materials and charges. Each material has paper, rate, basis, maxColors and a lamination array. Each charge has name, rate and basis, with optional paper, after and through fields for quantity bands. Bases: order, unit, sheet, sheet-area, area-per-100-sheets, area-per-250-sheets, per-100-sheets, per-1000-sheets, per-1000-units. Add separate charges for production steps. Keep preliminary set to true until all costs are confirmed. The shared press, lamination, foil, UV and markup rates are in the Shopping Bag pricing editor.</p></details>
          <div class="actions"><button>Save model settings</button><button type="button" class="secondary" data-model-example>Add sample variant</button></div>
        </fieldset><p class="status" role="status"></p></form>`;
      const modelForm=modelsPanel.querySelector("form");
      const modelStatus=modelForm.querySelector(".status");
      const modelFields=modelForm.elements;
      const pricingStatus=modelsPanel.querySelector("[data-construction-pricing-status]");
      function showConstructionPricing(variant){
        pricingStatus.textContent=!variant?"":variant.production?.preliminary?"Preliminary subtotal · production charges need confirmation":variant.production?"Online estimate · production rules":
          variant.approximate?"Approximate rate · request a quote":variant.rates?.base>0?"Online estimate · base cost configured":
          "Quote required · add a base cost or confirm production pricing rules.";
      }
      function syncQuickVariant(){
        const id=modelFields.quickVariant.value;
        let variants;
        try{variants=JSON.parse(modelFields.variants.value);}catch{variants=[];}
        if(!Array.isArray(variants))variants=[];
        modelFields.quickVariant.replaceChildren(...variants.filter(item=>item?.id).map(item=>new Option(item.name||item.id,item.id)));
        if(variants.some(item=>item?.id===id))modelFields.quickVariant.value=id;
        const variant=variants.find(item=>item?.id===modelFields.quickVariant.value);
        showConstructionPricing(variant);
        modelFields.quickMinimum.value=variant?.minimum??variant?.production?.minimum??"";
        modelFields.quickInsideRate.value=variant?.insidePrintRate??"";
        modelFields.quickBaseRate.value=variant?.rates?.base??"";
        modelFields.quickApproximate.checked=variant?.approximate===true;
        modelFields.quickApproximate.disabled=!variant||!!variant.production;
        modelFields.quickBaseRate.disabled=!variant||!!variant.production;
        modelFields.quickMinimum.disabled=modelFields.quickInsideRate.disabled=!variant;
        for(const [key] of finishFields){
          const price=modelFields.namedItem("quick-"+key+"-price");
          const minimum=modelFields.namedItem("quick-"+key+"-minimum");
          price.value=variant?.rates?.[key]?.price??"";
          minimum.value=variant?.rates?.[key]?.minimum??variant?.minimum??600;
          price.disabled=minimum.disabled=!variant||!!variant.production;
        }
      }
      function updateQuickVariant(){
        const variants=JSON.parse(modelFields.variants.value);
        const variant=variants.find(item=>item.id===modelFields.quickVariant.value);
        if(!variant)return;
        variant.minimum=modelFields.quickMinimum.valueAsNumber||null;
        variant.insidePrintRate=modelFields.quickInsideRate.value===""?null:modelFields.quickInsideRate.valueAsNumber;
        if(!variant.production){
          variant.rates=modelFields.quickBaseRate.value===""?null:{
            liner:null,foil:null,uv:null,...variant.rates,base:modelFields.quickBaseRate.valueAsNumber
          };
        }
        if(variant.rates){
          for(const [key] of finishFields){
            const price=modelFields.namedItem("quick-"+key+"-price").value;
            const minimum=modelFields.namedItem("quick-"+key+"-minimum").valueAsNumber;
            variant.rates[key]=price===""?null:{price:Number(price),minimum};
          }
        }
        variant.approximate=!!variant.rates&&modelFields.quickApproximate.checked;
        if(variant.rates||variant.production)variant.quoteOnly=false;
        modelFields.variants.value=JSON.stringify(variants,null,2);
        showConstructionPricing(variant);
      }
      modelFields.quickVariant.oninput=syncQuickVariant;
      modelFields.quickMinimum.oninput=updateQuickVariant;
      modelFields.quickInsideRate.oninput=updateQuickVariant;
      modelFields.quickBaseRate.oninput=updateQuickVariant;
      modelFields.quickApproximate.oninput=updateQuickVariant;
      for(const [key] of finishFields){
        for(const suffix of ["price","minimum"])modelFields.namedItem("quick-"+key+"-"+suffix).oninput=updateQuickVariant;
      }
      modelFields.variants.oninput=syncQuickVariant;
      function showModelSettings(){
        const item=data.products.find(product=>product.id===modelFields.product.value);
        modelForm.querySelector("fieldset").disabled=!item;
        modelsPanel.querySelector("[data-shared-apparel]").hidden=!["shirt-box","panjabi-box","sharee-combo-box"].includes(item?.id);
        modelFields.notes.value=item?.packaging?.notes||"";
        modelFields.drawerDeduction.value=item?.packaging?.drawerDeduction??"";
        modelFields.variants.value=JSON.stringify(item?.packaging?.variants||[],null,2);
        syncQuickVariant();
        message(modelStatus,"");
      }
      modelFields.product.onchange=showModelSettings;
      modelForm.querySelector("[data-model-example]").onclick=()=>{
        try{
          const variants=JSON.parse(modelFields.variants.value);
          variants.push({id:crypto.randomUUID(),name:"New box",style:"hinged",dimensions:[10,8,3],papers:["kraft"],cavities:0,cutSheet:null,rates:null});
          modelFields.variants.value=JSON.stringify(variants,null,2);
          syncQuickVariant();
          modelFields.variants.closest("details").open=true;
          modelFields.variants.focus();
        }catch{message(modelStatus,"Check the variant JSON before adding another item.",true);}
      };
      modelForm.onsubmit=async event=>{
        event.preventDefault();
        const button=modelForm.querySelector("button:not([type])");
        button.disabled=true;
        try{
          await api("/api/admin",{action:"packaging",values:{
            id:modelFields.product.value,notes:modelFields.notes.value,
            drawerDeduction:modelFields.drawerDeduction.value===""?null:modelFields.drawerDeduction.valueAsNumber,
            variants:JSON.parse(modelFields.variants.value)
          }},crypto.randomUUID());
          data=await api("/api/admin");
          message(modelStatus,"3D model and production rules saved.");
        }catch(error){message(modelStatus,error.message,true);}
        finally{button.disabled=false;}
      };
      section.append(modelsPanel);
      const polyItems=data.products.filter(item=>item.polyPricing);
      if(polyItems.length&&data.polyRuleFields){
        const polyPanel=document.createElement("section");
        polyPanel.className="panel";
        const fields=Object.entries(data.polyRuleFields);
        polyPanel.innerHTML=`<h2>Poly Packaging pricing</h2>
          <p class="hint">Width and length are entered in inches. Thickness uses the listed mm values. The calculator adds the selling price addition per piece.</p>
          <form><label>Product<select class="form-select" name="product" required><option value="">Choose a product</option>${polyItems.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("")}</select></label>
          <fieldset disabled><div class="fields">${fields.map(([key,field])=>`<label>${esc(field.label)}<input name="${esc(key)}" type="number" min="${field.minimum}" max="1000000" step="${field.integer?"1":"any"}" required></label>`).join("")}
          <label>Thickness options (mm)<input name="thicknesses" maxlength="150" placeholder="10, 12, 14, 16, 18" required></label></div>
          <fieldset data-pocket-rates hidden disabled><legend>Receipt pocket rates</legend><div class="fields">
            <label>Pocket thickness (mm)<input name="pocketThickness" type="number" min=".01" max="1000" step="any" required></label>
            <label>Pocket film price per pound (Tk)<input name="pocketPoundPrice" type="number" min="0" max="1000000" step="any" required></label>
          </div></fieldset>
          <div class="actions"><button>Save poly pricing</button></div>
          </fieldset><p class="status" role="status"></p></form>`;
        const form=polyPanel.querySelector("form"),status=form.querySelector(".status");
        const button=form.querySelector("button");
        form.elements.product.onchange=()=>{
          const settings=data.products.find(item=>item.id===form.elements.product.value)?.polyPricing;
          const pocketFields=form.querySelector("[data-pocket-rates]");
          pocketFields.disabled=pocketFields.hidden=!settings?.receiptPocket;
          form.elements.pocketThickness.value=settings?.receiptPocket?.thickness??"";
          form.elements.pocketPoundPrice.value=settings?.receiptPocket?.poundPrice??"";
          form.querySelector("fieldset").disabled=!settings;
          for(const [key] of fields)form.elements[key].value=settings?.[key]??"";
          form.elements.thicknesses.value=settings?.thicknesses.join(", ")??"";
          message(status,"");
        };
        form.onsubmit=async event=>{
          event.preventDefault();
          button.disabled=true;
          const thicknesses=form.elements.thicknesses.value.split(",").map(value=>Number(value.trim()));
          const values=Object.fromEntries(fields.map(([key])=>[key,form.elements[key].valueAsNumber]));
          if(!form.querySelector("[data-pocket-rates]").disabled)values.receiptPocket={
            thickness:form.elements.pocketThickness.valueAsNumber,
            poundPrice:form.elements.pocketPoundPrice.valueAsNumber
          };
          try{
            const id=form.elements.product.value;
            await api("/api/admin",{action:"polyPricing",values:{...values,id,thicknesses}},crypto.randomUUID());
            data=await api("/api/admin");
            message(status,"Poly pricing saved.");
          }catch(error){message(status,error.message,true);}
          finally{button.disabled=false;}
        };
        section.append(polyPanel);
      }

      const branding=document.createElement("section");branding.className="panel";
      branding.innerHTML='<h2>Logo and homepage banners</h2><form><div class="fields"><label>Image placement<select class="form-select" name="kind"><option value="logo">Website logo</option><option value="hero">First homepage banner</option><option value="collection-apparel">Bags and apparel banner</option><option value="collection-care">Fragrance and personal care banner</option><option value="collection-gifting">Food and gifting banner</option></select></label><label>Upload image<input name="file" type="file" accept="image/jpeg,image/png,image/webp"></label></div><div class="actions"><button>Save image</button><button type="button" class="secondary" data-reset-image>Restore default</button></div><p class="hint">A custom banner image takes priority over the featured product photo.</p><p class="status" role="status"></p></form>';
      const brandForm=branding.querySelector("form");
      async function saveBrandImage(reset){
        const status=brandForm.querySelector(".status"),file=brandForm.elements.file.files[0],kind=brandForm.elements.kind.value;
        const buttons=[...brandForm.querySelectorAll("button")];
        buttons.forEach(button=>button.disabled=true);
        message(status,"Saving…");
        try{
          let image=null;
          if(!reset){
            if(!file||file.size>12e6)throw Error("Choose an image under 12 MB.");
            const bitmap=await createImageBitmap(file);
            try{
              const canvas=document.createElement("canvas"),scale=Math.min(1,(kind==="logo"?512:1440)/Math.max(bitmap.width,bitmap.height));
              canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
              canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
              image=canvas.toDataURL("image/webp",.87).split(",")[1];
            }finally{bitmap.close();}
          }
          await api("/api/site-assets",{kind,image});
          message(status,reset?"Default image restored.":"Image updated.");
          brandForm.elements.file.value="";
        }catch(error){message(status,error.message,true);}
        finally{buttons.forEach(button=>button.disabled=false);}
      }
      brandForm.onsubmit=event=>{event.preventDefault();saveBrandImage(false);};
      branding.querySelector("[data-reset-image]").onclick=()=>{if(confirmAction("Restore the default image?"))saveBrandImage(true);};
      section.append(branding);
      const portfolio=document.createElement("section");portfolio.className="panel";
      portfolio.innerHTML=`<h2>Product photos</h2><form><div class="fields">${field(["id","Edit photo collection","@portfolio"],data)}${field(["product","Product type","@products"],data)}<label>Collection title<input name="name" maxlength="120" required></label><label>Caption<textarea name="description" maxlength="1500"></textarea></label><label>Product photos<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>${field(["published","Published","checkbox"],data)}</div><p class="hint">Upload up to four photos. When editing, new uploads replace the gallery. Leave the field empty to retain the photos.</p><button>Save photos</button><p class="status" role="status"></p></form>`;
      const form=portfolio.querySelector("form");
      form.elements.id.onchange=()=>{
        const post=data.portfolio.find(item=>item.id===form.elements.id.value);
        for(const name of ["name","description","product"]) form.elements[name].value=post?.[name]||"";
        form.elements.published.checked=post?.published||false;
        form.elements.photos.value="";
      };
      form.onsubmit=async event=>{
        event.preventDefault();
        const button=form.querySelector("button"),status=form.querySelector(".status");
        button.disabled=true;message(status,"Optimizing photos…");
        try{
          const files=[...form.elements.photos.files];
          if(files.length>4)throw Error("Choose up to four photos.");
          const photos=[];
          for(const file of files){
            if(file.size>12e6)throw Error("Choose photos under 12 MB.");
            const bitmap=await createImageBitmap(file),canvas=document.createElement("canvas");
            try{
              const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
              canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
              const context=canvas.getContext("2d");context.fillStyle="#fff";context.fillRect(0,0,canvas.width,canvas.height);
              context.drawImage(bitmap,0,0,canvas.width,canvas.height);
              photos.push(canvas.toDataURL("image/jpeg",.82).split(",")[1]);
            }finally{bitmap.close();}
          }
          const values=Object.fromEntries(new FormData(form));
          const {id}=await api("/api/portfolio",{...values,photos,published:form.elements.published.checked});
          data=await api("/api/admin");render(active);
          const updated=section.querySelector('.portfolio-admin form');
          updated.elements.id.value=id;updated.elements.id.onchange();
          message(updated.querySelector(".status"),"Photos saved.");
        }catch(error){message(status,error.message,true);button.disabled=false;}
      };
      portfolio.classList.add("portfolio-admin");section.append(portfolio);
      const pricing=document.createElement("section");pricing.className="panel bag-pricing";
      pricing.innerHTML='<h2>Shopping Bag and shared pricing rules</h2><p class="hint">Machine rates, shared finishes and markup also apply to sheet-based box estimates. Enable Override Print on a press to set its own batch size, per-color billing or finished-unit billing.</p><form><div class="pricing-groups"></div><button>Save pricing rules</button><p class="status" role="status"></p></form>';
      const groups=pricing.querySelector(".pricing-groups");
      const draft=structuredClone(data.rules);
      draft.machines=draft.machines.map(row=>({
        ...row,overridePrint:row.overridePrint??false,printByColor:row.printByColor??false,
        printByUnit:row.printByUnit??false,machinePrintBatch:row.machinePrintBatch??draft.policy.printBatch
      }));
      const labels={sheet:"Sheet formula",machines:"Printing machines",papers:"Paper stocks",handles:"Handles",extras:"Extra charges",artwork:"Artwork color detection",rates:"Production costs and markup",policy:"Pricing policies"};
      const extra={name:"",rate:0,basis:"bag",active:true};
      const choices={basis:["flat","bag","sheet"],machine:["smallest","first","lowest-cost"]};
      const labelFor=key=>key.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,letter=>letter.toUpperCase());
      function editor(row) {
        const fields=document.createElement("div");
        fields.className="pricing-fields";
        for(const [key,value] of Object.entries(row)){
          const label=document.createElement("label");
          label.textContent=labelFor(key);
          const input=document.createElement(choices[key]?"select":"input");
          if(choices[key]){
            for(const value of choices[key])input.add(new Option(labelFor(value),value));
          }else if(typeof value==="boolean"){
            input.type="checkbox";
            input.checked=value;
          }else if(typeof value==="number"){
            input.type="number";
            input.min="0";
            input.step="any";
            input.required=true;
          }else input.required=true;
          input.value=value;
          input.addEventListener("input",()=>{row[key]=typeof value==="boolean"?input.checked:typeof value==="number"?input.valueAsNumber:input.value;});
          label.append(input);fields.append(label);
        }
        return fields;
      }
      function renderPricing(){
        groups.replaceChildren();
        for(const [key,value] of Object.entries(draft)){
          const group=document.createElement("details");
          const title=document.createElement("summary");
          title.textContent=labels[key];
          group.append(title);
          if(Array.isArray(value)){
            const add=document.createElement("button");
            add.type="button";add.className="secondary";add.textContent="Add "+({machines:"machine",papers:"paper",handles:"handle",extras:"charge"}[key]);
            add.onclick=()=>{
              value.push({...value[0] ?? extra,name:""});
              const open=[...groups.children].filter(group=>group.open).map(group=>group.dataset.key);
              renderPricing();
              for(const group of groups.children)group.open=open.includes(group.dataset.key);
            };
            value.forEach((row,index)=>{
              const card=document.createElement("div");card.className="pricing-row";
              card.append(editor(row));
              const remove=document.createElement("button");
              remove.type="button";remove.className="secondary";remove.textContent="Remove";
              remove.disabled=key!=="extras"&&value.length===1;
              remove.onclick=()=>{
                if(!confirmAction("Remove this option from the pricing rules?"))return;
                value.splice(index,1);
                const open=[...groups.children].filter(group=>group.open).map(group=>group.dataset.key);
                renderPricing();
                for(const group of groups.children)group.open=open.includes(group.dataset.key);
              };
              card.append(remove);group.append(card);
            });
            group.append(add);
          }else group.append(editor(value));
          group.dataset.key=key;groups.append(group);
        }
      }
      renderPricing();
      pricing.querySelector("form").addEventListener("invalid",event=>{event.target.closest("details").open=true;},true);
      pricing.querySelector("form").onsubmit=async event=>{
        event.preventDefault();const status=pricing.querySelector(".status");message(status,"Saving…");
        try{await api("/api/admin",{action:"pricing",values:draft},crypto.randomUUID());data=await api("/api/admin");message(status,"Pricing rules saved.");}
        catch(error){message(status,error.message,true);}
      };section.append(pricing);
    }
  }
  render(active);
}

return admin();
}

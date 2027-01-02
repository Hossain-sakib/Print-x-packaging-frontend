const stocks={swedish:"Swedish board",duplex:"Duplex",kraft:"Brown kraft",rigid:"Rigid board"};
const constructions={hinged:"Hinged / corrugated","two-part":"Two-part",handled:"Carry box with handle",window:"Window carry box",carton:"Folding carton",magnetic:"Magnetic",drawer:"Sliding drawer"};
const bases={order:"Per order",unit:"Per box",sheet:"Per sheet","sheet-area":"Per square inch of sheet","area-per-100-sheets":"Sheet area × batches of 100","area-per-250-sheets":"Sheet area × batches of 250","per-100-sheets":"Per 100 sheets","per-1000-sheets":"Per 1,000 sheets","per-1000-units":"Per 1,000 boxes"};
const finishes={liner:"Inner liner",foil:"Foil print",uv:"Spot UV"};
const standardBox=()=>({id:crypto.randomUUID(),name:"New box",style:"hinged",dimensions:[10,8,3],papers:["kraft"],cavities:0,minimum:600,rates:null,production:null,cutSheet:null,quoteOnly:true});
const defaultSheet=()=>({axes:[[0,0,0,0],[0,0,0,0]],perBox:1,provisional:false});
const defaultMaterial=paper=>({paper,rate:0,basis:"sheet",maxColors:paper==="kraft"?1:4,lamination:[]});
const defaultCharge=()=>({name:"",rate:0,basis:"order",paper:null,after:0,through:1000000});

export function boxPricingPanel({products,esc,save,message,confirmAction}){
  const panel=document.createElement("section");
  panel.className="panel box-pricing-editor";
  panel.innerHTML=`<h2>Box construction pricing</h2><form>
    <div class="fields"><label>Product<select class="form-select" name="product" required><option value="">Choose a product</option>${products.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("")}</select></label>
    <label>Construction<select class="form-select" name="construction"></select></label></div>
    <fieldset disabled><div data-box-fields></div>
    <details><summary>Product-wide settings</summary><div class="fields"><label>Production notes<textarea name="notes" rows="3" maxlength="12000"></textarea></label><label>Drawer deduction from magnetic base cost (BDT)<input name="drawerDeduction" type="number" min="0" step=".01"></label></div></details>
    <div class="actions"><button type="submit">Save box rules</button><button type="button" class="secondary" data-add-box>Add construction</button></div></fieldset>
    <p class="status" role="status"></p></form>`;
  const form=panel.querySelector("form"), picker=form.elements.construction;
  const host=form.querySelector("[data-box-fields]"), status=form.querySelector(".status");
  const editors=new Map();
  let variants=[];
  const control=(label,value,write,options={})=>{
    const id="box-field-"+editors.size;
    const {choices,type="text",optional=false,redraw=false}=options;
    editors.set(id,input=>{
      const next=type==="checkbox"?input.checked:type==="number"?(input.value===""&&optional?null:input.valueAsNumber):input.value;
      write(next);
      if(redraw)draw();
    });
    const markup=choices?`<select class="form-select" id="${id}">${Object.entries(choices).map(([key,title])=>`<option value="${esc(key)}"${key===String(value??"")?" selected":""}>${esc(title)}</option>`).join("")}</select>`:
      `<input id="${id}" type="${type}" ${type==="checkbox"?(value?"checked":""):`value="${esc(value??"")}"`} ${type==="number"?'step="any"':""}>`;
    return type==="checkbox"?`<label>${markup} ${label}</label>`:`<label>${label}${markup}</label>`;
  };
  const num=(label,obj,key,optional=false)=>control(label,obj[key],value=>{obj[key]=value;},{type:"number",optional});
  const check=(label,obj,key)=>control(label,obj[key],value=>{obj[key]=value;},{type:"checkbox"});
  const text=(label,obj,key)=>control(label,obj[key],value=>{obj[key]=value;if(key==="name")picker.selectedOptions[0].text=value||"Unnamed construction";});
  const select=(label,obj,key,choices)=>control(label,obj[key],value=>{obj[key]=value||null;},{choices,type:"select"});
  const group=(key,label,contents)=>`<details data-box-group="${key}"><summary>${label}</summary>${contents}</details>`;
  const fields=markup=>`<div class="fields">${markup}</div>`;
  function draw(){
    const opened=new Set([...host.querySelectorAll("details[open]")].map(details=>details.dataset.boxGroup));
    const variant=variants.find(item=>item.id===picker.value);
    editors.clear();
    host.innerHTML="";
    if(!variant)return;
    const mode=variant.production?"production":variant.rates?(variant.approximate?"approximate":"fixed"):variant.quoteOnly?"quote":"tiers";
    const pricing=control("How should this box be priced?",mode,value=>{
      const production=value==="production",fixed=["fixed","approximate"].includes(value);
      variant.production=production?(variant.production||{minimum:variant.minimum,extraSheets:0,materials:variant.papers.map(defaultMaterial),charges:[],preliminary:true}):null;
      if(production)variant.cutSheet={...(variant.cutSheet||defaultSheet()),provisional:false};
      variant.rates=fixed?(variant.rates||{base:null,liner:null,foil:null,uv:null}):null;
      variant.approximate=value==="approximate";
      variant.quoteOnly=value==="quote";
    },{choices:{fixed:"Confirmed cost per box",approximate:"Approximate cost per box",production:"Sheet and production formula",tiers:"Use product price tiers",quote:"Request a quote"},redraw:true});
    const materialChecks=Object.entries(stocks).map(([key,label])=>control(label,variant.papers.includes(key),enabled=>{
      if(enabled&&!variant.papers.includes(key))variant.papers.push(key);
      if(!enabled&&variant.papers.length>1)variant.papers=variant.papers.filter(paper=>paper!==key);
      if(variant.production)variant.production.materials=variant.papers.map(paper=>variant.production.materials.find(item=>item.paper===paper)||defaultMaterial(paper));
    },{type:"checkbox",redraw:true})).join("");
    const finishEditor=variant.rates?group("finishes","Finishes and minimum quantities",Object.entries(finishes).map(([key,label])=>{
      const enabled=control("Offer "+label,!!variant.rates[key],checked=>{variant.rates[key]=checked?{price:0,minimum:variant.minimum||600}:null;},{type:"checkbox",redraw:true});
      return fields(enabled+(variant.rates[key]?num("Cost per box (BDT)",variant.rates[key],"price")+num("Minimum quantity",variant.rates[key],"minimum"):""));
    }).join("")):"";
    const sheet=variant.cutSheet;
    const sheetEditor=group("sheet","Sheet size formula",control("Use a sheet formula",!!sheet,enabled=>{variant.cutSheet=enabled?defaultSheet():null;},{type:"checkbox",redraw:true})+(sheet?
      fields(num("Sheets per box",sheet,"perBox")+check("Formula still needs confirmation",sheet,"provisional"))+
      sheet.axes.map((axis,i)=>`<fieldset><legend>Sheet ${i?"width":"length"}</legend>${fields(["Height ×","Length ×","Width ×","Extra inches"].map((label,j)=>num(label,axis,j)).join(""))}</fieldset>`).join(""):""));
    const production=variant.production;
    const productionEditor=production?group("production","Paper and production charges",
      fields(num("Production minimum quantity",production,"minimum")+num("Extra sheets for waste",production,"extraSheets")+check("Estimate still needs confirmation",production,"preliminary"))+
      `<h3>Paper rates</h3>`+production.materials.map(row=>`<fieldset><legend>${stocks[row.paper]}</legend>${fields(num("Paper rate (BDT)",row,"rate")+select("Charge basis",row,"basis",bases)+num("Maximum print colors",row,"maxColors")+
        (row.paper==="kraft"?"":["matte","glossy"].map(finish=>control(finish==="matte"?"Allow matte lamination":"Allow glossy lamination",row.lamination.includes(finish),checked=>{
          row.lamination=checked?[...new Set([...row.lamination,finish])]:row.lamination.filter(item=>item!==finish);
        },{type:"checkbox"})).join("")))}</fieldset>`).join("")+
      `<h3>Other production charges</h3>`+production.charges.map((row,i)=>`<fieldset><legend>Charge ${i+1}</legend>${fields(control("Charge name",row.name,value=>{row.name=value;})+num("Rate (BDT)",row,"rate")+select("Charge basis",row,"basis",bases)+
        select("Paper",row,"paper",{"":"All allowed papers",...Object.fromEntries(variant.papers.map(key=>[key,stocks[key]]))})+num("Applies above quantity",row,"after")+num("Applies through quantity",row,"through"))}<button type="button" class="secondary" data-remove-charge="${i}">Remove charge</button></fieldset>`).join("")+
      '<button type="button" class="secondary" data-add-charge>Add production charge</button>'):"";
    host.innerHTML=`${["shirt-box","panjabi-box","sharee-combo-box"].includes(form.elements.product.value)?'<p class="hint">Shirt, Panjabi and Saree boxes share pricing for matching constructions.</p>':""}
      ${fields(text("Construction name",variant,"name")+select("Box style",variant,"style",constructions)+pricing+num("Minimum order",variant,"minimum")+num("Inside print per box (BDT)",variant,"insidePrintRate",true)+(variant.rates?num("Base cost per box (BDT)",variant.rates,"base"):""))}
      ${finishEditor}${group("model","Dimensions, board and 3D preview",fields(["Length (in)","Width (in)","Height (in)"].map((label,i)=>num(label,variant.dimensions,i)).join("")+num("Insert slots",variant,"cavities")+num("Insert columns",variant,"insertColumns",true)+text("Preview color (optional hex)",variant,"previewColor")+select("Drawer sleeve",variant,"sleeveBack",{"":"Default",closed:"Closed back",open:"Open back"}))+`<fieldset><legend>Allowed boards</legend>${fields(materialChecks)}</fieldset>`)}
      ${sheetEditor}${productionEditor}<button type="button" class="secondary" data-delete-box>Remove construction</button>`;
    for(const details of host.querySelectorAll("details"))details.open=opened.has(details.dataset.boxGroup);
  }
  function selectVariant(id){
    picker.replaceChildren(...variants.map(item=>new Option(item.name,item.id)));
    picker.disabled=!variants.length;
    if(id)picker.value=id;
    draw();
  }
  form.elements.product.onchange=()=>{
    const product=products.find(item=>item.id===form.elements.product.value);
    form.querySelector("fieldset").disabled=!product;
    variants=structuredClone(product?.packaging?.variants||[]);
    form.elements.notes.value=product?.packaging?.notes||"";
    form.elements.drawerDeduction.value=product?.packaging?.drawerDeduction??"";
    selectVariant();
    message(status,"");
  };
  picker.onchange=draw;
  host.oninput=event=>editors.get(event.target.id)?.(event.target);
  host.onclick=event=>{
    const button=event.target.closest("button");
    if(!button)return;
    const variant=variants.find(item=>item.id===picker.value);
    if(button.hasAttribute("data-add-charge"))variant.production.charges.push(defaultCharge());
    else if(button.hasAttribute("data-remove-charge"))variant.production.charges.splice(Number(button.dataset.removeCharge),1);
    else if(button.hasAttribute("data-delete-box")){
      if(!confirmAction("Remove this construction?"))return;
      variants=variants.filter(item=>item!==variant);
      selectVariant();
      return;
    }
    draw();
  };
  form.querySelector("[data-add-box]").onclick=()=>{
    const variant=standardBox();
    variants.push(variant);
    selectVariant(variant.id);
    host.querySelector("input")?.focus();
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('[type="submit"]');
    button.disabled=true;
    try{
      for(const variant of variants)if(variant.previewColor==="")variant.previewColor=null;
      const saved=await save({id:form.elements.product.value,notes:form.elements.notes.value,
        drawerDeduction:form.elements.drawerDeduction.value===""?null:form.elements.drawerDeduction.valueAsNumber,variants});
      for(const product of products){
        const updated=saved.find(item=>item.id===product.id);
        if(updated)product.packaging=updated.packaging;
      }
      message(status,"Box rules saved.");
    }catch(error){message(status,error.message,true);}
    finally{button.disabled=false;}
  };
  return panel;
}

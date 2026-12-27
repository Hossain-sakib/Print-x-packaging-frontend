const materials={
  swedish:["#eee5d4","#fff5e7","#c9b799"],
  duplex:["#ddd4c8","#f8f4ed","#9e9488"],
  kraft:["#af8052","#d8a976","#94704d"],
  rigid:["#193b44","#336272","#b9a388"]
};

export function packagingPreview(variants,escape){
  const first=variants[0];
  return {
    viewer:previewMarkup(true),
    sizeFields:`${variants.some(item=>item.style==="magnetic")&&variants.some(item=>item.style!=="magnetic")?
      '<div class="studio-picks mb-3" role="group" aria-label="Box material"><button type="button" class="secondary" data-model-family="paper">Paper box</button><button type="button" class="secondary" data-model-family="magnetic">Rigid magnetic box</button></div>':""}<div class="fields">
      <label>Construction<select class="form-select" name="variant">${variants.map(item=>`<option value="${escape(item.id)}">${escape(item.name)}</option>`).join("")}</select></label>
      <label data-box-type hidden>Box type<select class="form-select" name="boxType"><option value="magnetic">Magnetic</option><option value="drawer">Drawer</option></select></label>
      ${["Length","Width","Height"].map((name,index)=>`<label>${name} (in)<input type="number" name="model${name}" min=".1" max="100" step="any" value="${first.dimensions[index]}" required></label>`).join("")}</div>`,
    materialFields:`<div class="fields"><label>Paper<select class="form-select" name="modelPaper"></select></label></div>
      <div class="fields mt-3" data-production-choices hidden>
        <label>Print colors<input type="number" name="modelColors" min="0" max="32" value="0" required></label>
        <label>Lamination<select class="form-select" name="modelLamination"></select></label>
      </div>
      <div class="studio-picks my-3" data-model-finishes></div>
      <p class="hint">Dimensions are in inches. Fixed-price fragrance variants use sample dimensions. Confirm final measurements with staff.</p>`
  };
}

function previewMarkup(openView){
  return `<div class="studio-preview-top"><h2 class="studio-preview-heading">3D preview</h2>
      <div class="studio-scenes" role="group" aria-label="Preview background">
        <button type="button" data-model-scene="light" aria-pressed="true">Light</button>
        <button type="button" data-model-scene="dark" aria-pressed="false">Dark</button>
      </div></div>
      <canvas class="box-model-preview" width="950" height="650" tabindex="0" aria-label="3D packaging preview. Drag or use the arrow keys to rotate."></canvas>
      <div class="fields mt-3"><label>Rotation<input type="range" min="0" max="359" value="337" data-box-angle></label>
      ${openView?'<label class="align-self-center"><input type="checkbox" data-box-open checked> Open view</label>':""}</div>
      <p class="hint mt-2 mb-0" data-box-sheet></p>`;
}

export function polyPreview(){
  return previewMarkup(false);
}

function previewControls(viewer,render){
  const canvas=viewer.querySelector("canvas"),angle=viewer.querySelector("[data-box-angle]");
  const refresh=()=>render(canvas,Number(angle.value));
  angle.oninput=refresh;
  const rotate=offset=>{angle.value=(Number(angle.value)+offset+360)%360;refresh();};
  canvas.onkeydown=event=>{
    if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();rotate(event.key==="ArrowLeft"?-8:8);
  };
  let start;
  canvas.onpointerdown=event=>{start=event.clientX;canvas.setPointerCapture(event.pointerId);};
  canvas.onpointermove=event=>{
    if(start===undefined)return;
    const delta=Math.round(event.clientX-start);
    if(delta){rotate(delta);start=event.clientX;}
  };
  canvas.onlostpointercapture=()=>{start=undefined;};
  for(const button of viewer.querySelectorAll("[data-model-scene]")){
    button.onclick=()=>{
      canvas.dataset.scene=button.dataset.modelScene;
      for(const option of viewer.querySelectorAll("[data-model-scene]"))
        option.setAttribute("aria-pressed",String(option===button));
      refresh();
    };
  }
  return refresh;
}

export function mountPolyPreview(form,viewer,product){
  const sheet=viewer.querySelector("[data-box-sheet]");
  const input=name=>{
    const value=form.elements[name]?.valueAsNumber;
    return value>=.01&&value<=100?value:undefined;
  };
  const refresh=previewControls(viewer,(canvas,angle)=>{
    const width=input("width")||10,length=input("length")||13,scale=1/Math.max(width,length);
    const w=width*scale,h=length*scale;
    const film=Math.max(.012,Number(form.elements.thickness.value)*.0014);
    const mailer=product.id==="mailer-poly",dieCut=product.id==="die-cut-poly-bag";
    const body=mailer?"#d6dce0":dieCut?"#cf426a":"#33878c";
    const seam=mailer?"#b8c2c9":dieCut?"#9f2d50":"#28656d";
    const parts=[];
    const add=(position,size,color)=>parts.push({position,size,color});
    const gap=dieCut?h*.09:0,base=h-gap;
    const pocket=mailer&&form.elements.hasReceiptPocket?.checked;
    if(dieCut){
      add([0,h-gap/2+gap*.32,0],[w,gap*.36,film],body);
      add([0,(base+gap*.22)/2,0],[w,base+gap*.22,film],body);
      for(const side of [-1,1])add([side*w*.36,base+gap*.46,0],[w*.28,gap*.48,film],body);
    }else if(!pocket)add([0,h/2,0],[w,h,film],body);
    add([0,h*.021,film*.16],[w*.995,h*.027,film*1.13],seam);
    for(const side of [-1,1])add([side*w*.49,base/2,0],[w*.018,base,film*1.1],seam);
    if(mailer){
      add([0,h*.935,film*.54],[w*.99,h*.125,film*.32],"#b9c6cd");
      add([0,h*.892,film*.72],[w*.94,h*.021,film*.11],"#ebeff1");
      if(pocket){
        const pw=Math.min(w*.96,(input("pocketWidth")||width*.6)*scale);
        const ph=Math.min(h*.87,(input("pocketLength")||length*.44)*scale);
        const z=film*.52,sy=Math.max(ph*.5,h*.47);
        const bottom=sy-ph/2,top=h-sy-ph/2,side=(w-pw)/2;
        add([0,bottom/2,0],[w,bottom,film],body);
        add([0,h-top/2,0],[w,top,film],body);
        for(const sign of [-1,1])add([sign*(pw+side)/2,sy,0],[side,ph,film],body);
        add([0,sy,z*.35],[pw,ph,film*1.36],"#b4c9d3");
        for(const sign of [-1,1]){
          add([sign*pw*.487,sy,z+film*.45],[pw*.022,ph,film*.1],"#90a8b3");
          add([0,sy+sign*ph*.485,z+film*.45],[pw,ph*.023,film*.1],"#e3eef0");
        }
      }
    }else if(!dieCut){
      const radius=Math.min(w*.26,h*.23);
      const segments=36;
      for(let i=0;i<=segments;i++){
        const a=i*Math.PI/segments;
        for(const side of [-1,1])add([Math.cos(a)*radius,h-.025+Math.sin(a)*radius,side*film*.64],[radius*.13,radius*.13,film*.56],seam);
      }
    }
    draw(canvas,parts,angle);
    sheet.textContent=input("width")&&input("length")?
      `Bag · ${input("width")} × ${input("length")} in (W × L)`:"Enter a width and length to update the sample.";
  });
  form.addEventListener("input",refresh);
  refresh();
  return refresh;
}

function modelParts(variant,dimensions,paper,open){
  const [length,width,height]=dimensions, scale=1/Math.max(...dimensions);
  const [l,w,h]=[length*scale,width*scale,height*scale];
  const thickness=Math.min(.035,h*.16,w*.1,l*.1);
  const [outer,top,inner]=materials[paper]||materials.swedish;
  const parts=[];
  const add=(position,size,color=outer,transform)=>parts.push({position,size,color,transform});
  const tray=(x,y,z,a,b,c,window=false)=>{
    add([x,y+thickness/2,z],[a,thickness,b],inner);
    const wallY=y+c/2;
    const sideX=(a-thickness)/2,sideZ=(b-thickness)/2;
    add([x-sideX,wallY,z],[thickness,c,b]);
    add([x+sideX,wallY,z],[thickness,c,b]);
    add([x,wallY,z-sideZ],[a-thickness*2,c,thickness]);
    if(window){
      add([x,wallY+c*.38,z+sideZ],[a,c*.24,thickness]);
      add([x,wallY-c*.38,z+sideZ],[a,c*.24,thickness]);
      for(const side of [-1,1])add([x+side*a*.4,wallY,z+sideZ],[a*.2,c*.56,thickness]);
      add([x,wallY,z+sideZ-thickness],[a*.6,c*.56,thickness/5],"#737f7d");
    } else add([x,wallY,z+sideZ],[a-thickness*2,c,thickness]);
  };
  const lid=(x,y,z,a,b,c,transform)=>{
    add([x,y+c-thickness/2,z],[a,thickness,b],top,transform);
    add([x,y+c/2,z-(b-thickness)/2],[a,c,thickness],outer,transform);
    add([x,y+c/2,z+(b-thickness)/2],[a,c,thickness],outer,transform);
    for(const side of [-1,1])add([x+side*(a-thickness)/2,y+c/2,z],[thickness,c,b],outer,transform);
  };
  const handle=(y,z)=>{
    const radius=Math.min(l*.23,h*.48), rope=Math.min(thickness*.75,.026);
    for(let i=0;i<=20;i++){
      const a=i*Math.PI/20;
      add([Math.cos(a)*radius,y+Math.sin(a)*radius,z],[rope,rope,rope],"#a0794d");
    }
  };
  if(variant.style==="carton"){
    add([0,h/2,0],[l,h,w]);
    add([0,h-thickness/2,0],[l*.98,thickness,w*.98],top);
    if(open)add([0,h+thickness*2,-w*.38],[l*.94,w*.16,thickness],top);
    return parts;
  }
  function insert(z,baseHeight){
    if(!variant.cavities||!open)return;
    const length=l-thickness*2,width=w-thickness*2,cell=length/variant.cavities;
    const insertY=baseHeight*.79,depth=width*.55,rail=(width-depth)/2;
    const foam="#81716e";
    for(const side of [-1,1])add([0,insertY,z+side*(width-rail)/2],[length,thickness,rail],foam);
    for(let i=0;i<variant.cavities;i++){
      const x=-length/2+(i+.5)*cell;
      add([x,insertY-thickness,z],[cell*.7,thickness*.4,depth],"#3a3031");
      for(const side of [-1,1])add([x+side*cell*.425,insertY,z],[cell*.15,thickness,depth],foam);
    }
  }
  if(variant.style==="drawer"){
    const shift=open?w*.6:0;
    tray(0,0,shift,l-thickness*2,w,h*.81);
    insert(shift,h*.81);
    const shellY=h/2;
    for(const side of [-1,1])add([side*(l-thickness)/2,shellY,0],[thickness,h,w]);
    add([0,h-thickness/2,0],[l,thickness,w],top);
    add([0,thickness/2,0],[l,thickness,w],inner);
    add([0,h*.36,shift+w/2],[l*.23,thickness*1.4,thickness],"#bc9a62");
    return parts;
  }
  const baseH=h*(variant.style==="two-part"?.76:1);
  tray(0,0,0,l,w,baseH,variant.style==="window");
  insert(0,baseH);
  if(variant.style==="two-part"){
    lid(open?l*.36:0,open?baseH*.83:baseH-h*.09,open?-w*.58:0,l*1.025,w*1.025,h*.28);
  }else{
    const pivot=-w/2, opening=open&&["hinged","magnetic"].includes(variant.style)?1.68:0;
    const swing=([x,y,z])=>[x,baseH+(y-baseH)*Math.cos(opening)+(z-pivot)*Math.sin(opening),
      pivot+(z-pivot)*Math.cos(opening)-(y-baseH)*Math.sin(opening)];
    add([0,baseH+thickness/2,0],[l,thickness,w],top,swing);
    if(variant.style==="magnetic"){
      add([0,baseH-thickness,w*.5],[l*.9,thickness*2,thickness],outer,swing);
      if(open)for(const side of [-1,1])
        add([side*l*.28,baseH-thickness*.16,w*.42],[thickness*.85,thickness*.2,thickness*.85],"#b9a388",swing);
    }
    if(["handled","window"].includes(variant.style))handle(baseH+thickness,w*.17);
  }
  return parts;
}

const faces=[
  [[4,5,7,6],1],[[1,0,2,3],.65],[[5,1,3,7],.79],
  [[0,4,6,2],.88],[[6,7,3,2],1.13],[[0,1,5,4],.7]
];
function draw(canvas,parts,angle){
  const ctx=canvas.getContext("2d");
  if(!ctx)return;
  const {width,height}=canvas;
  const yaw=-angle*Math.PI/180, pitch=.42;
  function project([x,y,z]){
    const horizontal=x*Math.cos(yaw)-z*Math.sin(yaw);
    const depth=x*Math.sin(yaw)+z*Math.cos(yaw);
    return [horizontal,y*Math.cos(pitch)-depth*Math.sin(pitch),y*Math.sin(pitch)+depth*Math.cos(pitch)];
  }
  const polygons=parts.flatMap(({position,size,color,transform})=>{
    const corners=Array.from({length:8},(_,i)=>{
      const pt=position.map((v,axis)=>v+size[axis]*((i&(1<<axis))?.5:-.5));
      return project(transform?transform(pt):pt);
    });
    return faces.flatMap(([indices,light])=>{
      const points=indices.map(i=>corners[i]),[a,b,c]=points;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      return area<=0?[]:[{points,depth:points.reduce((sum,pt)=>sum+pt[2],0)/4,color,light}];
    });
  }).sort((a,b)=>a.depth-b.depth);
  const points=polygons.flatMap(face=>face.points);
  const minX=Math.min(...points.map(pt=>pt[0])),maxX=Math.max(...points.map(pt=>pt[0]));
  const minY=Math.min(...points.map(pt=>pt[1])),maxY=Math.max(...points.map(pt=>pt[1]));
  const zoom=Math.min(width*.78/(maxX-minX),height*.73/(maxY-minY));
  const x=width/2-(minX+maxX)*zoom/2,y=height/2+(minY+maxY)*zoom/2;
  ctx.clearRect(0,0,width,height);
  const ground=Math.min(height*.94,y-minY*zoom+height*.025);
  const shadow=ctx.createRadialGradient(width/2,ground,4,width/2,ground,Math.max(30,(maxX-minX)*zoom*.69));
  shadow.addColorStop(0,canvas.dataset.scene==="dark"?"#000b":"#25344550");shadow.addColorStop(1,"#26384000");
  ctx.save();
  ctx.translate(0,ground);ctx.scale(1,.15);ctx.translate(0,-ground);
  ctx.fillStyle=shadow;ctx.fillRect(0,0,width,height*2);ctx.restore();
  for(const face of polygons){
    ctx.beginPath();
    face.points.forEach(([px,py],i)=>ctx[i?"lineTo":"moveTo"](x+px*zoom,y-py*zoom));
    ctx.closePath();
    const rgb=face.color.slice(1).match(/../g).map(channel=>Math.min(255,Math.round(parseInt(channel,16)*face.light)));
    const tone=factor=>`rgb(${rgb.map(channel=>Math.min(255,Math.round(channel*factor))).join(",")})`;
    const finish=ctx.createLinearGradient(x+minX*zoom,y-maxY*zoom,x+maxX*zoom,y-minY*zoom);
    finish.addColorStop(0,tone(1.08));
    finish.addColorStop(.47,tone(1.015));
    finish.addColorStop(1,tone(.86));
    ctx.fillStyle=finish;ctx.fill();
    ctx.strokeStyle="#151a252d";ctx.lineWidth=.7;ctx.stroke();
  }
}

const paperNames={swedish:"Swedish board",duplex:"Duplex",kraft:"Brown kraft",rigid:"24 oz rigid board"};
const finishNames={liner:"Inner liner",foil:"Foil print",uv:"Spot UV"};

export function mountPackagingPreview(form,viewer,variants){
  const open=viewer.querySelector("[data-box-open]"),sheet=viewer.querySelector("[data-box-sheet]");
  const variantField=form.elements.variant,paperField=form.elements.modelPaper;
  const boxType=form.elements.boxType;
  const dims=["modelLength","modelWidth","modelHeight"].map(name=>form.elements[name]);
  const productionFields=form.querySelector("[data-production-choices]");
  const colors=form.elements.modelColors,lamination=form.elements.modelLamination;
  const finishPanel=form.querySelector("[data-model-finishes]");
  function selected(){return variants.find(item=>item.id===variantField.value)||variants[0];}
  const refresh=previewControls(viewer,(canvas,angle)=>{
    const variant=selected(),input=dims.map(item=>item.valueAsNumber);
    const dimensions=input.every(n=>n>=.1&&n<=100)?input:variant.dimensions;
    draw(canvas,modelParts(!boxType.disabled&&boxType.value==="drawer"?{...variant,style:"drawer"}:variant,dimensions,paperField.value,open.checked),angle);
    const [l,w,h]=dimensions;
    const cut=variant.cutSheet;
    const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
    sheet.textContent=cut?
      `${cut.provisional?"Provisional sheet size":"Sheet size"} · ${cut.axes.map(([a,b,c,d])=>format.format(a*h+b*l+c*w+d)).join(" × ")} in · ${cut.perBox} sheet${cut.perBox===1?"":"s"} per box`:
      "Production sheet size is confirmed with your quote.";
  });
  function setVariant(saved={}){
    const variant=selected();
    for(const button of form.querySelectorAll("[data-model-family]")){
      const family=variant.style==="magnetic"?"magnetic":"paper";
      button.setAttribute("aria-pressed",String(button.dataset.modelFamily===family));
    }
    boxType.disabled=!variant.drawer;
    boxType.closest("label").hidden=boxType.disabled;
    boxType.value=saved.boxType==="drawer"?"drawer":"magnetic";
    const paper=saved.modelPaper??paperField.value;
    paperField.replaceChildren(...variant.papers.map(key=>new Option(paperNames[key],key)));
    paperField.value=variant.papers.includes(paper)?paper:variant.papers[0];
    dims.forEach((item,i)=>{
      const value=saved[item.name];
      item.value=(!variant.priced||variant.production)&&Number(value)>=.1&&Number(value)<=100?value:variant.dimensions[i];
      item.readOnly=variant.priced&&!variant.production;
    });
    const finishRules=variant.production||!variant.priced?{foil:null,uv:null}:variant.finishes||{};
    finishPanel.replaceChildren(...Object.entries(finishRules).map(([key,min])=>{
      const label=document.createElement("label"),input=document.createElement("input");
      label.className="finish-option";
      input.type="checkbox";input.name="model-"+key;input.checked=saved[input.name]==="on";
      label.append(input,min===null?finishNames[key]:`${finishNames[key]} · min. ${min.toLocaleString()}`);
      return label;
    }));
    setMaterial(saved);
    open.disabled=variant.style==="handled"||variant.style==="window"||variant.style==="carton";
    open.closest("label").hidden=open.disabled;
    refresh();
  }
  function setMaterial(saved={}){
    const variant=selected();
    const material=variant.production?.materials.find(item=>item.paper===paperField.value)||
      (!variant.priced?{maxColors:paperField.value==="kraft"?1:32,lamination:paperField.value==="kraft"?[]:["glossy","matte"]}:null);
    productionFields.hidden=!material;
    colors.disabled=lamination.disabled=!material;
    if(!material)return;
    colors.max=material.maxColors;
    const ink=Number(saved.modelColors??colors.value);
    colors.value=Math.min(material.maxColors,Math.max(0,Number.isFinite(ink)?ink:0));
    const finish=saved.modelLamination??lamination.value;
    const choices=["none",...material.lamination];
    lamination.replaceChildren(...choices.map(key=>new Option(key[0].toUpperCase()+key.slice(1),key)));
    lamination.value=choices.includes(finish)?finish:"none";
  }
  paperField.addEventListener("input",()=>setMaterial());
  variantField.addEventListener("input",()=>setVariant());
  form.addEventListener("input",refresh);
  open.onchange=refresh;
  for(const button of form.querySelectorAll("[data-model-family]")){
    button.onclick=()=>{
      const magnetic=button.dataset.modelFamily==="magnetic";
      if((selected().style==="magnetic")===magnetic)return;
      variantField.value=variants.find(item=>(item.style==="magnetic")===magnetic).id;
      variantField.dispatchEvent(new Event("input",{bubbles:true}));
      variantField.dispatchEvent(new Event("change",{bubbles:true}));
    };
  }
  setVariant();
  return {
    restore:setVariant,
    variant:selected,
    details:()=>[
      `Construction: ${selected().name}${!boxType.disabled&&boxType.value==="drawer"?" (drawer)":""}`,
      `Preview dimensions (L × W × H): ${dims.map(item=>item.value).join(" × ")} in`,
      `Paper: ${paperField.selectedOptions[0]?.text||""}`,
      ...(selected().cutSheet?[sheet.textContent]:[]),
      ...(!colors.disabled?[`Print colors: ${colors.value}`,`Lamination: ${lamination.value}`]:[]),
      ...(!selected().priced?Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked).map(name=>finishNames[name]):[])
    ],
    production:()=>selected().production?{
      dimensions:dims.map(item=>item.valueAsNumber),paper:paperField.value,colors:colors.valueAsNumber,lamination:lamination.value
    }:{},
    boxType:()=>boxType.disabled?undefined:boxType.value,
    finishes:()=>Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked)
  };
}

import { bindPreviewArtwork, previewFaces } from "./preview-artwork.js?v=1";
const materials={
  swedish:["#eee5d4","#fff5e7","#c9b799"],
  duplex:["#ddd4c8","#f8f4ed","#9e9488"],
  kraft:["#af8052","#d8a976","#94704d"],
  rigid:["#193b44","#336272","#b9a388"]
};

export const previewInches=input=>input.valueAsNumber/(input.form.elements.measurement?.value==="cm"?2.54:1);

export function packagingPreview(variants,escape){
  const first=variants[0];
  return {
    viewer:previewMarkup(true),
    sizeFields:`${variants.some(item=>item.style==="magnetic")&&variants.some(item=>item.style!=="magnetic")?
      '<div class="studio-picks mb-3" role="group" aria-label="Box material"><button type="button" class="secondary" data-model-family="paper">Paper box</button><button type="button" class="secondary" data-model-family="magnetic">Rigid magnetic box</button></div>':""}<div class="fields">
      <label>Construction<select class="form-select" name="variant">${variants.map(item=>`<option value="${escape(item.id)}">${escape(item.name)}</option>`).join("")}</select></label>
      <label data-box-type hidden>Box type<select class="form-select" name="boxType"><option value="magnetic">Magnetic</option><option value="drawer">Drawer</option></select></label>
      ${["Length","Width","Height"].map((name,index)=>`<label>${name} (<span data-preview-unit>in</span>)<input type="number" data-preview-dimension=".1" name="model${name}" min=".1" max="100" step="any" value="${first.dimensions[index]}" required></label>`).join("")}</div>`,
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
      <div class="viewer-toolbar mt-2"><div class="viewer-views" aria-label="Preview angles">
        <button type="button" class="secondary" data-model-angle="337">Angled</button>
        <button type="button" class="secondary" data-model-angle="0">Front</button>
        <button type="button" class="secondary" data-model-angle="90">Side</button>
        <button type="button" class="secondary" data-model-angle="180">Back</button>
      </div><button type="button" class="secondary" data-model-spin aria-pressed="false">Play 360°</button></div>
      <div class="fields mt-3"><label>Zoom<input type="range" min="75" max="140" value="100" data-box-zoom></label><label>Rotation<input type="range" min="0" max="359" value="337" data-box-angle></label>
      ${openView?'<label class="align-self-center"><input type="checkbox" data-box-open checked> Open view</label>':""}
      <button type="button" class="secondary align-self-center" data-model-reset>Reset view</button></div>
      <p class="hint mt-2 mb-0" data-box-sheet></p>`;
}

export function polyPreview(){
  return previewMarkup(false);
}

function previewControls(viewer,render){
  const canvas=viewer.querySelector("canvas"),angle=viewer.querySelector("[data-box-angle]"),zoom=viewer.querySelector("[data-box-zoom]");
  const angles=[...viewer.querySelectorAll("[data-model-angle]")];
  const spin=viewer.querySelector("[data-model-spin]");
  let frame,last,pitch=.55;
  const refresh=()=>{
    for(const button of angles)button.setAttribute("aria-pressed",String(button.dataset.modelAngle===angle.value));
    render(canvas,Number(angle.value),Number(zoom.value)/100,pitch);
  };
  function stop(){
    cancelAnimationFrame(frame);
    frame=undefined;
    spin.setAttribute("aria-pressed","false");
    spin.textContent="Play 360°";
  }
  function face(value){stop();angle.value=value;refresh();}
  angle.oninput=()=>face(angle.value);
  zoom.oninput=refresh;
  viewer.querySelector("[data-model-reset]").onclick=()=>{zoom.value=100;pitch=.55;face(337);};
  for(const button of angles)button.onclick=()=>face(button.dataset.modelAngle);
  spin.onclick=()=>{
    if(frame!==undefined){stop();return;}
    last=undefined;
    spin.setAttribute("aria-pressed","true");
    spin.textContent="Pause 360°";
    const tick=time=>{
      if(!viewer.isConnected)return stop();
      if(last===undefined)last=time;
      if(time-last>=32){rotate(2);last=time;}
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  };
  const rotate=offset=>{angle.value=(Number(angle.value)+offset+360)%360;refresh();};
  canvas.onkeydown=event=>{
    if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();stop();rotate(event.key==="ArrowLeft"?-8:8);
  };
  let start;
  canvas.onpointerdown=event=>{stop();start=[event.clientX,event.clientY];canvas.setPointerCapture(event.pointerId);};
  canvas.onpointermove=event=>{
    if(start===undefined)return;
    const delta=Math.round(event.clientX-start[0]), tilt=event.clientY-start[1];
    if(event.pointerType==="mouse")pitch=Math.max(.12,Math.min(.92,pitch+tilt*.008));
    if(delta||tilt)rotate(delta);
    start=[event.clientX,event.clientY];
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
  return {refresh,face};
}

export function mountPolyPreview(form,viewer,product,rules,t){
  let artwork;
  const sheet=viewer.querySelector("[data-box-sheet]");
  const input=name=>{
    const field=form.elements.namedItem(name);
    const value=field?previewInches(field):NaN;
    return value>=.01&&value<=100?value:undefined;
  };
  const camera=previewControls(viewer,(canvas,angle,zoom,pitch)=>{
    const width=input("width")||10,length=input("length")||13,scale=1/Math.max(width,length);
    const w=width*scale,h=length*scale;
    const film=Math.max(.012,Number(form.elements.thickness.value)*.0014);
    const mailer=product.id==="mailer-poly",dieCut=product.id==="die-cut-poly-bag";
    const body=artwork?.color||(mailer?"#d6dce0":dieCut?"#cf426a":"#33878c");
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
    const decals={front:[[0,h/2,film*.9],[w*.94,h*.85]],back:[[0,h/2,-film*.8],[w*.94,h*.88]]};
    draw(canvas,parts,angle,zoom,pitch,artwork,decals,true);
    sheet.textContent=input("width")&&input("length")?
      `Bag · ${input("width")} × ${input("length")} in (W × L)`:"Enter a width and length to update the sample.";
  });
  artwork=bindPreviewArtwork(form,camera,rules,t,previewFaces.slice(0,2));
  camera.refresh();
  return {notes:artwork.notes,refresh:camera.refresh};
}

function modelParts(variant,dimensions,paper,open,body){
  const [length,width,height]=dimensions, scale=1/Math.max(...dimensions);
  const [l,w,h]=[length*scale,width*scale,height*scale];
  const thickness=Math.min(.035,h*.16,w*.1,l*.1);
  const [base,baseTop,inner]=materials[paper]||materials.swedish;
  const sample=body||variant.previewColor;
  const outer=sample||base;
  const top=sample||baseTop;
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
    const length=l-thickness*2,width=w-thickness*2;
    const columns=variant.insertColumns||variant.cavities,rows=Math.ceil(variant.cavities/columns);
    const cell=length/columns,depth=width/rows,insertY=baseHeight*.79;
    const foam=variant.insertColumns?"#e5dccf":"#81716e";
    for(let i=0;i<variant.cavities;i++){
      const x=-length/2+(i%columns+.5)*cell;
      const y=z-width/2+(Math.floor(i/columns)+.5)*depth;
      add([x,insertY-thickness,y],[cell*.72,thickness*.4,depth*.72],variant.insertColumns?"#bdb1a2":"#3a3031");
      for(const side of [-1,1]){
        add([x+side*cell*.43,insertY,y],[cell*.14,thickness,depth],foam);
        add([x,insertY,y+side*depth*.43],[cell*.72,thickness,depth*.14],foam);
      }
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
    if(open){
      for(const part of parts)part.position[0]+=l*.55;
      lid(-l*.55,0,-w*.09,l*1.025,w*1.025,h*.28);
    }else lid(0,baseH-h*.09,0,l*1.025,w*1.025,h*.28);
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
function draw(canvas,parts,angle,magnification,pitch,artwork,decals,film=false){
  const ctx=canvas.getContext("2d");
  if(!ctx)return;
  const {width,height}=canvas;
  const yaw=-angle*Math.PI/180;
  function project([x,y,z]){
    const horizontal=x*Math.cos(yaw)-z*Math.sin(yaw);
    const depth=x*Math.sin(yaw)+z*Math.cos(yaw);
    return [horizontal,y*Math.cos(pitch)-depth*Math.sin(pitch),y*Math.sin(pitch)+depth*Math.cos(pitch)];
  }
  const artworkTargets=new Map();
  const sideNames=["front","back","right","left"];
  const polygons=parts.flatMap(({position,size,color,transform})=>{
    const corners=Array.from({length:8},(_,i)=>{
      const pt=position.map((v,axis)=>v+size[axis]*((i&(1<<axis))?.5:-.5));
      return project(transform?transform(pt):pt);
    });
    return faces.flatMap(([indices,light],index)=>{
      const points=indices.map(i=>corners[i]),[a,b,c]=points;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(area<=0)return [];
      const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
      const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
      const diffuse=Math.max(0,(-.36*nx+.69*ny+.62*area)/Math.hypot(nx,ny,area));
      const ratio=index<2?size[0]/size[1]:index<4?size[2]/size[1]:size[0]/size[2];
      const face={points,ratio,depth:points.reduce((sum,pt)=>sum+pt[2],0)/4,color,light:light*(.86+.23*diffuse)};
      const key=!transform&&sideNames[index];
      const score=index<2?size[0]*size[1]:size[1]*size[2];
      if(!decals&&key&&score>(artworkTargets.get(key)?.score||0))artworkTargets.set(key,{face,score});
      return [face];
    });
  }).sort((a,b)=>a.depth-b.depth);
  const points=polygons.flatMap(face=>face.points);
  const minX=Math.min(...points.map(pt=>pt[0])),maxX=Math.max(...points.map(pt=>pt[0]));
  const minY=Math.min(...points.map(pt=>pt[1])),maxY=Math.max(...points.map(pt=>pt[1]));
  const zoom=Math.min(width*.78/(maxX-minX),height*.73/(maxY-minY))*magnification;
  const x=width/2-(minX+maxX)*zoom/2,y=height/2+(minY+maxY)*zoom/2;
  ctx.clearRect(0,0,width,height);
  const ground=Math.min(height*.94,y-minY*zoom+height*.025);
  const shadow=ctx.createRadialGradient(width/2,ground,4,width/2,ground,Math.max(30,(maxX-minX)*zoom*.69));
  shadow.addColorStop(0,canvas.dataset.scene==="dark"?"#000b":"#25344550");shadow.addColorStop(1,"#26384000");
  ctx.save();
  ctx.translate(0,ground);ctx.scale(1,.15);ctx.translate(0,-ground);
  ctx.fillStyle=shadow;ctx.fillRect(0,0,width,height*2);ctx.restore();
  const screen=([px,py])=>[x+px*zoom,y-py*zoom];
  const mapped=new Map([...artworkTargets].map(([key,value])=>[value.face,key]));
  function texture(points,art,surfaceRatio){
    if(!art)return;
    const [origin,right,,upper]=points.map(screen);
    const dx=[right[0]-origin[0],right[1]-origin[1]];
    const dy=[origin[0]-upper[0],origin[1]-upper[1]];
    const imageRatio=art.image.naturalWidth/art.image.naturalHeight;
    const w=art.size*Math.min(1,imageRatio/surfaceRatio);
    const h=art.size*Math.min(1,surfaceRatio/imageRatio);
    ctx.save();
    ctx.setTransform(dx[0],dx[1],dy[0],dy[1],upper[0],upper[1]);
    ctx.beginPath();ctx.rect(0,0,1,1);ctx.clip();
    ctx.drawImage(art.image,(1-w)/2+art.x,(1-h)/2+art.y,w,h);
    ctx.restore();
  }
  for(const face of polygons){
    ctx.beginPath();
    face.points.forEach(([px,py],i)=>ctx[i?"lineTo":"moveTo"](x+px*zoom,y-py*zoom));
    ctx.closePath();
    const rgb=face.color.slice(1).match(/../g).map(channel=>Math.min(255,Math.round(parseInt(channel,16)*face.light)));
    const tone=factor=>`rgb(${rgb.map(channel=>Math.min(255,Math.round(channel*factor))).join(",")})`;
    const finish=ctx.createLinearGradient(x+minX*zoom,y-maxY*zoom,x+maxX*zoom,y-minY*zoom);
    finish.addColorStop(0,tone(1.08));
    finish.addColorStop(.47,tone(1.015));
    if(film){
      finish.addColorStop(.65,tone(.88));
      finish.addColorStop(.72,tone(1.12));
    }
    finish.addColorStop(1,tone(.86));
    ctx.fillStyle=finish;ctx.fill();
    if(mapped.has(face))texture(face.points,artwork?.face(mapped.get(face)),face.ratio);
    ctx.strokeStyle="#151a252d";ctx.lineWidth=.7;ctx.stroke();
  }
  for(const [key,[[cx,cy,cz],[w,h]]] of Object.entries(decals||{})){
    const side=key==="back"?-1:1;
    if(side*Math.cos(yaw)<=.10)continue;
    texture([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([u,v])=>project([cx+u*side,cy+v,cz])),artwork?.face(key),w/h);
  }
}

const paperNames={swedish:"Swedish board",duplex:"Duplex",kraft:"Brown kraft",rigid:"24 oz rigid board"};
const finishNames={liner:"Inner liner",foil:"Foil print",uv:"Spot UV"};

export function mountPackagingPreview(form,viewer,variants,rules,t){
  let artwork;
  const open=viewer.querySelector("[data-box-open]"),sheet=viewer.querySelector("[data-box-sheet]");
  const variantField=form.elements.variant,paperField=form.elements.modelPaper;
  const boxType=form.elements.boxType;
  const dims=["modelLength","modelWidth","modelHeight"].map(name=>form.elements[name]);
  const productionFields=form.querySelector("[data-production-choices]");
  const colors=form.elements.modelColors,lamination=form.elements.modelLamination;
  const finishPanel=form.querySelector("[data-model-finishes]");
  function selected(){return variants.find(item=>item.id===variantField.value)||variants[0];}
  const camera=previewControls(viewer,(canvas,angle,zoom,pitch)=>{
    const variant=selected(),input=dims.map(previewInches);
    const dimensions=input.every(n=>n>=.1&&n<=100)?input:variant.dimensions;
    const glossy=lamination.value==="glossy";
    draw(canvas,modelParts(!boxType.disabled&&boxType.value==="drawer"?{...variant,style:"drawer"}:variant,dimensions,paperField.value,open.checked,artwork?.color),angle,zoom,pitch,artwork,undefined,glossy);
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
    const ratio=form.elements.measurement?.value==="cm"?2.54:1;
    dims.forEach((item,i)=>{
      const value=Number(saved[item.name]);
      item.value=(!variant.priced||variant.production)&&value>=.1*ratio&&value<=100*ratio?value:Number((variant.dimensions[i]*ratio).toFixed(6));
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
    camera.refresh();
  }
  function setMaterial(saved={}){
    const variant=selected();
    const kraft=paperField.value==="kraft";
    const material=variant.production?.materials.find(item=>item.paper===paperField.value)||
      {maxColors:kraft?1:32,lamination:kraft||variant.priced?[]:["glossy","matte"]};
    productionFields.hidden=false;
    colors.disabled=false;
    lamination.disabled=!material.lamination.length;
    lamination.closest("label").hidden=lamination.disabled;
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
  artwork=bindPreviewArtwork(form,camera,rules,t);
  open.onchange=camera.refresh;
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
    restore:setVariant,refresh:camera.refresh,
    variant:selected,
    details:()=>[
      `Construction: ${selected().name}${!boxType.disabled&&boxType.value==="drawer"?" (drawer)":""}`,
      `Preview dimensions (L × W × H): ${dims.map(item=>item.value).join(" × ")} ${form.elements.measurement?.value||"in"}`,
      `Paper: ${paperField.selectedOptions[0]?.text||""}`,
      ...artwork.notes(),
      ...(selected().cutSheet?[sheet.textContent]:[]),
      `Print colors: ${colors.value}`,
      ...(!lamination.disabled?[`Lamination: ${lamination.value}`]:[]),
      ...(!selected().priced?Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked).map(name=>finishNames[name]):[])
    ],
    production:()=>selected().production?{
      dimensions:dims.map(previewInches),paper:paperField.value,colors:colors.valueAsNumber,lamination:lamination.value
    }:{},
    boxType:()=>boxType.disabled?undefined:boxType.value,
    finishes:()=>Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked)
  };
}

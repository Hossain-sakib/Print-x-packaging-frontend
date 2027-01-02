import { constructionChoices } from "./catalog-content.js?v=47";
import { baseInkCount, totalInkCount, whiteBase } from "./artwork-colors.js?v=3";
import { bindPreviewArtwork, previewFaces } from "./preview-artwork.js?v=5";
const boxArtworkFaces=[...previewFaces,["inside","Inside",337]];
const linerColors={swedish:"#f4f2ed",duplex:"#e0ddd4",kraft:"#c9aa81",rigid:"#f2efe9"};

export const previewInches=input=>input.valueAsNumber/(input.form.elements.measurement?.value==="cm"?2.54:1);

export function packagingPreview(variants,escape){
  const first=variants[0],choices=constructionChoices(variants);
  return {
    viewer:previewMarkup(true),
    sizeFields:`<div class="fields">
      <label>Construction<select class="form-select" name="variant">${choices.map(item=>`<option value="${escape(item.value)}">${escape(item.name)}</option>`).join("")}</select></label>
      <label hidden>Sleeve back<select class="form-select" name="sleeveBack"><option value="closed">Closed back</option><option value="open">Open back</option></select></label>
      </div><div class="fields studio-dimensions">
      ${["Length","Width","Height"].map((name,index)=>`<label><span>${name} (<span data-preview-unit>in</span>)</span><input type="number" data-preview-dimension=".1" name="model${name}" min=".1" max="100" step="any" value="${first.dimensions[index]}" required></label>`).join("")}</div>`,
    materialFields:`<div class="fields">
        <label>Paper<select class="form-select" name="modelPaper"></select></label>
        <label>Lamination<select class="form-select" name="modelLamination"></select></label>
      </div>
      <div class="studio-picks studio-finishes mt-2" data-model-finishes></div>
      <label class="finish-option"><input type="checkbox" name="insidePrint">Inside print (optional)</label>`,
    artworkFaces:boxArtworkFaces,
    inkField:'<label>Artwork ink colors<input type="number" name="modelColors" min="0" max="32" value="0" required></label>'
  };
}

function previewMarkup(openView){
  return `<p class="studio-orbit-hint">Drag to rotate the model</p>
      <div class="model-stage" data-model-loading aria-busy="true"><p class="studio-loading-status" role="status">Loading 3D preview…</p><canvas class="box-model-preview" width="950" height="650" tabindex="0" aria-label="3D packaging preview. Drag or use the arrow keys to rotate."></canvas></div>
      <div class="viewer-toolbar mt-2"><div class="viewer-views" aria-label="Preview angles">
        <button type="button" class="secondary" data-model-angle="337">Angled</button>
        <button type="button" class="secondary" data-model-angle="0">Front</button>
        <button type="button" class="secondary" data-model-angle="90">Left</button>
        <button type="button" class="secondary" data-model-angle="270">Right</button>
        <button type="button" class="secondary" data-model-angle="180">Back</button>
      </div><button type="button" class="secondary" data-model-spin aria-pressed="false">Play 360°</button></div>
      ${openView?'<label class="studio-open-control"><input type="checkbox" data-box-open checked> <span data-inside-label>Show inside</span></label>':""}
      <details class="viewer-settings" open><summary>View controls</summary><div class="viewer-settings-body">
      <div class="studio-scenes" role="group" aria-label="Preview background"><button type="button" data-model-scene="light" aria-pressed="true">Light</button>
      <button type="button" data-model-scene="dark" aria-pressed="false">Dark</button></div><div class="fields mt-2"><label>Zoom<input type="range" min="75" max="140" value="100" data-box-zoom></label><label><span>Rotation <output data-model-degrees>337°</output></span><input type="range" min="0" max="360" value="337" data-box-angle></label>
      <label>Elevation<input type="range" min="-80" max="80" value="32" data-model-elevation></label><button type="button" class="secondary align-self-center" data-model-reset>Reset view</button></div></div></details>
      <p class="hint mt-2 mb-0" data-box-sheet></p>`;
}

export function polyPreview(){
  return previewMarkup(false);
}

const boxViews={
  hinged:{angle:336,elevation:35},
  magnetic:{angle:337,elevation:38},
  drawer:{angle:327,elevation:42},
  "two-part":{angle:348,elevation:44},
  carton:{angle:337,elevation:48}
};
const standardView={angle:337,elevation:32};

function previewControls(viewer,render){
  const canvas=viewer.querySelector("canvas"),angle=viewer.querySelector("[data-box-angle]"),zoom=viewer.querySelector("[data-box-zoom]");
  const elevation=viewer.querySelector("[data-model-elevation]");
  const angles=[...viewer.querySelectorAll("[data-model-angle]")];
  const spin=viewer.querySelector("[data-model-spin]"),degrees=viewer.querySelector("[data-model-degrees]");
  let frame,last,spinAngle,pitch=.55,renderModel,preferredView=standardView;
  const refresh=()=>{
    elevation.value=Math.round(pitch*180/Math.PI);
    degrees.value=angle.value+"°";
    angle.setAttribute("aria-valuetext",angle.value+" degrees");
    for(const button of angles)button.setAttribute("aria-pressed",String(Number(button.dataset.modelAngle)===Number(angle.value)%360));
    render(canvas,Number(angle.value),Number(zoom.value)/100,pitch,renderModel);
    if(stage.dataset.modelRenderer==="webgl")previewReady();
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
  elevation.oninput=()=>{stop();pitch=elevation.valueAsNumber*Math.PI/180;refresh();};
  const showPreferred=()=>{
    pitch=preferredView.elevation*Math.PI/180;
    face(preferredView.angle);
  };
  viewer.querySelector("[data-model-reset]").onclick=()=>{zoom.value=100;showPreferred();};
  for(const button of angles)button.onclick=()=>{
    if(button===angles[0])showPreferred();
    else{pitch=.55;face(button.dataset.modelAngle);}
  };
  spin.onclick=()=>{
    if(frame!==undefined){stop();return;}
    last=undefined;
    spinAngle=Number(angle.value);
    spin.setAttribute("aria-pressed","true");
    spin.textContent="Pause 360°";
    const tick=time=>{
      if(!viewer.isConnected||document.hidden)return stop();
      if(last===undefined)last=time;
      if(time-last>=26){
        spinAngle=(spinAngle+Math.min(time-last,150)*.06)%360;
        angle.value=Math.round(spinAngle)%360;
        refresh();
        last=time;
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  };
  const rotate=offset=>{angle.value=(Number(angle.value)+offset+360)%360;refresh();};
  canvas.onkeydown=event=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))return;
    event.preventDefault();stop();
    if(event.key==="ArrowUp"||event.key==="ArrowDown"){
      elevation.value=elevation.valueAsNumber+(event.key==="ArrowUp"?8:-8);
      elevation.oninput();
    }else rotate(event.key==="ArrowLeft"?-8:8);
  };
  let start;
  canvas.onpointerdown=event=>{stop();start=[event.clientX,event.clientY];canvas.setPointerCapture(event.pointerId);};
  canvas.onpointermove=event=>{
    if(start===undefined)return;
    const delta=Math.round(event.clientX-start[0]), tilt=event.clientY-start[1];
    if(event.pointerType==="mouse")pitch=Math.max(-1.39,Math.min(1.39,pitch+tilt*.008));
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
  const stage=canvas.closest(".model-stage");
  function previewReady(){
    delete stage.dataset.modelLoading;
    stage.removeAttribute("aria-busy");
  }
  import("./studio-renderer.js?v=5").then(({createProductRenderer})=>{
    if(!stage.isConnected)return;
    renderModel=createProductRenderer(stage,()=>{
      renderModel=undefined;
      previewReady();
      refresh();
    });
    if(!renderModel){previewReady();return;}
    if("ResizeObserver" in window)new ResizeObserver(refresh).observe(stage);
    refresh();
  }).catch(previewReady);
  return {refresh,face,setPreferred(view){
    preferredView=view;
    angles[0].dataset.modelAngle=view.angle;
    showPreferred();
  }};
}

function renderPreview(canvas,renderModel,parts,angle,zoom,pitch,artwork,decals,film){
  const dark=canvas.dataset.scene==="dark";
  if(renderModel?.({parts,angle,zoom,pitch,artwork,decals,film,dark}))return;
  draw(canvas,parts.filter(part=>!part.rope),angle,zoom,pitch,artwork,decals,film);
}

export function mountPolyPreview(form,viewer,product,rules,t){
  let artwork;
  const sheet=viewer.querySelector("[data-box-sheet]");
  const input=name=>{
    const field=form.elements.namedItem(name);
    const value=field?previewInches(field):NaN;
    return value>=.01&&value<=100?value:undefined;
  };
  const camera=previewControls(viewer,(canvas,angle,zoom,pitch,renderModel)=>{
    const width=input("width")||10,length=input("length")||13,scale=1/Math.max(width,length);
    const w=width*scale,h=length*scale;
    const film=Math.min(.005,Math.max(.0015,Number(form.elements.thickness.value)*.00023));
    const mailer=product.id==="mailer-poly",dieCut=product.id==="die-cut-poly-bag";
    const body=artwork?.color||whiteBase;
    const seam=shade(body,.91);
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
      add([0,h*.935,film*.54],[w*.99,h*.125,film*.32],shade(body,.95));
      add([0,h*.892,film*.72],[w*.94,h*.021,film*.11],shade(body,.99));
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
      const segments=24;
      for(const side of [-1,1]){
        const points=Array.from({length:segments+1},(_,i)=>{
          const angle=i*Math.PI/segments;
          return [Math.cos(angle)*radius,h-.025+Math.sin(angle)*radius,side*film*.64];
        });
        if(renderModel)parts.push({rope:{points,radius:radius*.06},color:seam});
        else for(const point of points)add(point,[radius*.13,radius*.13,film*.56],seam);
      }
    }
    const decals={front:[[0,h/2,film*.9],[w*.94,h*.85]],back:[[0,h/2,-film*.8],[w*.94,h*.88]]};
    renderPreview(canvas,renderModel,parts,angle,zoom,pitch,artwork,decals,true);
    sheet.textContent=input("width")&&input("length")?
      `Bag · ${input("width")} × ${input("length")} in (W × L)`:"Enter a width and length to update the sample.";
  });
  artwork=bindPreviewArtwork(form,camera,rules,t,previewFaces.slice(0,2));
  camera.refresh();
  return {notes:artwork.notes,refresh:camera.refresh};
}

function shade(color,intensity){
  return "#"+color.slice(1).match(/../g).map(value=>Math.round(parseInt(value,16)*intensity).toString(16).padStart(2,"0")).join("");
}
function modelParts(variant,dimensions,paper,open,body,upright,curvedHandle,closedBack,inspectInside){
  const [length,width,height]=upright?[dimensions[0],dimensions[2],dimensions[1]]:dimensions;
  const scale=1/Math.max(...dimensions);
  const [l,w,h]=[length*scale,width*scale,height*scale];
  const corrugated=variant.id.includes("corrugated")||variant.style==="hinged";
  const rigid=paper==="rigid"||variant.style==="magnetic"||variant.style==="drawer";
  // Stock is expressed in millimetres and scaled with the entered dimensions.
  const stockMm=corrugated?2.1:rigid?1.8:paper==="duplex"?.58:.46;
  const thickness=Math.min(stockMm/25.4*scale,h*.075,w*.045,l*.045);
  const inner=rigid?"#f1eee8":linerColors[paper]||linerColors.swedish;
  const outer=body||whiteBase;
  const top=outer;
  const fold=shade(inner,.94);
  const parts=[];
  const add=(position,size,color=outer,transform,surfaces,insideLid=false)=>parts.push({position,size,color,transform,surfaces,insideLid});
  const tray=(x,y,z,a,b,c,window=false)=>{
    add([x,y+thickness/2,z],[a,thickness,b],inner,undefined,variant.style==="magnetic"?[]:["inside"]);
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
    // The inward returns and locking corners are visible on the open mailer.
    if(corrugated&&!window){
      const returnHeight=c-thickness*2;
      for(const side of [-1,1]){
        add([x+side*(sideX-thickness),y+thickness+returnHeight/2,z],[thickness*.72,returnHeight,b-thickness*2],inner);
        add([x+side*(sideX-thickness*1.25),y+thickness+returnHeight/2,z+sideZ-thickness*2],
          [thickness*.4,returnHeight*.9,thickness*3],fold);
      }
      add([x,wallY,z+sideZ-thickness],[a-thickness*4,c-thickness*2,thickness*.65],inner);
      for(const side of [-1,1]){
        add([x+side*(sideX-thickness*2),y+thickness*1.18,z],[thickness*1.45,thickness*.27,b*.94],fold);
      }
    }
    if(!corrugated||window){
      const lining=thickness*.19;
      const linerHeight=Math.max(thickness,c-thickness*1.5);
      const linerY=y+thickness+linerHeight/2;
      for(const side of [-1,1]){
        add([x+side*(sideX-thickness*.6),linerY,z],
          [lining,linerHeight,b-thickness*2],inner);
        if(!window||side<0)add([x,linerY,z+side*(sideZ-thickness*.6)],
          [a-thickness*2,linerHeight,lining],inner);
      }
    }
    // Score marks and overlapping corners show where the inner panels fold.
    const creaseWidth=Math.min(thickness*.55,c*.035);
    for(const side of [-1,1]){
      add([x+side*(sideX-thickness*(corrugated?1.85:.8)),y+thickness+creaseWidth*.13,z],
        [creaseWidth,creaseWidth*.26,b-thickness*4],fold);
      if(!window)add([x,y+thickness+creaseWidth*.13,z+side*(sideZ-thickness*(corrugated?1.8:.8))],
        [a-thickness*4,creaseWidth*.26,creaseWidth],fold);
    }
    // Folded return edges expose the inner liner along the rim.
    const seam=Math.min(thickness*.25,c*.05);
    for(const side of [-1,1]){
      add([x+side*(sideX-thickness*.58),y+c-seam/2,z],[seam,seam,b-thickness*2],inner);
      if(!window||side<0){
        add([x,y+c-seam/2,z+side*(sideZ-thickness*.58)],[a-thickness*2,seam,seam],inner);
      }
    }
  };
  const lid=(x,y,z,a,b,c,transform)=>{
    add([x,y+c-thickness/2,z],[a,thickness,b],top,transform);
    add([x,y+c-thickness*1.09,z],[a-thickness*2,thickness*.18,b-thickness*2],inner,transform);
    add([x,y+c/2,z-(b-thickness)/2],[a,c,thickness],outer,transform);
    add([x,y+c/2,z+(b-thickness)/2],[a,c,thickness],outer,transform);
    for(const side of [-1,1]){
      add([x+side*(a-thickness)/2,y+c/2,z],[thickness,c,b],outer,transform);
      const edge=thickness*.19;
      add([x+side*(a/2-thickness-edge/2),y+c*.48,z],
        [edge,c-thickness,b-thickness*2],inner,transform);
      add([x,y+c*.48,z+side*(b/2-thickness-edge/2)],
        [a-thickness*2,c-thickness,edge],inner,transform);
    }
  };
  const handle=(y,z)=>{
    const radius=Math.min(l*.23,h*.48), cord=Math.min(.009,l*.022,h*.05);
    const points=Array.from({length:21},(_,index)=>{
      const angle=index*Math.PI/20;
      return [Math.cos(angle)*radius,y+Math.sin(angle)*radius,z];
    });
    if(curvedHandle)parts.push({rope:{points,radius:cord},color:"#d0c2a3"});
    else for(const point of points)add(point,[cord*2,cord*2,cord*2],"#d0c2a3");
  };
  if(variant.style==="carton"){
    const stock=thickness;
    const crease=shade(outer,.82);
    add([0,stock/2,0],[l,stock,w],inner,undefined,["inside"]);
    for(const side of [-1,1]){
      add([side*(l-stock)/2,h/2,0],[stock,h,w],outer);
      add([0,h/2,side*(w-stock)/2],[l-stock*2,h,stock],outer);
      add([side*(l-stock)/2,h-stock*1.9,0],[stock*1.06,stock*.19,w*.96],crease);
    }
    const tilt=open ? 1.68 : 0;
    const hinge=([x,y,z])=>[x,h+(y-h)*Math.cos(tilt)+(z+w/2)*Math.sin(tilt),
      -w/2+(z+w/2)*Math.cos(tilt)-(y-h)*Math.sin(tilt)];
    add([0,h-stock/2,0],[l*.98,stock,w*.985],top,hinge);
    const tuckDepth=Math.min(w*.24,h*.18);
    add([0,h-tuckDepth/2,w*.483],[l*.91,tuckDepth,stock],top,hinge);
    if(open){
      for(const side of [-1,1]){
        const flapWidth=Math.min(l*.18,w*.35);
        add([side*(l/2-flapWidth/2),h-stock,0],[flapWidth,stock,w*.81],inner);
      }
    }
    return parts;
  }
  function insert(z,baseHeight){
    if(!variant.cavities||!open||(inspectInside&&variant.style!=="magnetic"))return;
    const length=l-thickness*2,width=w-thickness*2;
    const columns=variant.insertColumns||variant.cavities,rows=Math.ceil(variant.cavities/columns);
    const cell=length/columns,depth=width/rows,insertY=baseHeight*.79;
    const foam=variant.insertColumns?"#ede8df":"#37383b";
    const well=variant.insertColumns?"#c9beb0":"#252629";
    add([0,insertY-thickness*1.65,z],[length,thickness*.76,width],well);
    for(let i=0;i<variant.cavities;i++){
      const x=-length/2+(i%columns+.5)*cell;
      const y=z-width/2+(Math.floor(i/columns)+.5)*depth;
      add([x,insertY-thickness,y],[cell*.72,thickness*.4,depth*.72],well);
      for(const side of [-1,1]){
        add([x+side*cell*.43,insertY,y],[cell*.14,thickness,depth],foam);
        add([x,insertY,y+side*depth*.43],[cell*.72,thickness,depth*.14],foam);
      }
    }
  }
  if(variant.style==="drawer"){
    const shift=open?w*.6:0;
    const clearance=thickness*.55;
    const trayWidth=l-2*(thickness+clearance);
    const trayHeight=h-thickness*2-clearance*2;
    const trayBottom=thickness+clearance;
    tray(0,trayBottom,shift,trayWidth,w-clearance*2,trayHeight);
    insert(shift,trayBottom+trayHeight);
    const shellY=h/2;
    for(const side of [-1,1])add([side*(l-thickness)/2,shellY,0],[thickness,h,w]);
    add([0,h-thickness/2,0],[l,thickness,w],top);
    add([0,thickness/2,0],[l,thickness,w],inner);
    const sleeveLiner=thickness*.16;
    for(const side of [-1,1])add([side*(l/2-thickness-sleeveLiner/2),shellY,0],
      [sleeveLiner,h-thickness*2,w-thickness*.75],inner);
    add([0,h-thickness-sleeveLiner/2,0],[l-thickness*2,sleeveLiner,w-thickness*.75],inner);
    if(closedBack)add([0,h/2,-(w-thickness)/2],[l-thickness*2,h-thickness*2,thickness],inner);
    const pullZ=shift+w/2;
    const ribbon=Math.min(l*.12,h*.28);
    add([0,trayBottom+trayHeight*.46,pullZ+thickness*2],[ribbon,thickness*.44,thickness*4.5],"#ae9a81");
    add([0,trayBottom+trayHeight*.46-thickness*.85,pullZ+thickness*3.9],[ribbon,thickness*1.7,thickness*.48],"#ae9a81");
    return parts;
  }
  const baseH=h*(variant.style==="two-part"?.91:1);
  tray(0,0,0,l,w,baseH,variant.style==="window");
  insert(0,baseH);
  if(variant.style==="two-part"){
    if(open){
      for(const part of parts)part.position[0]+=l*.55;
      lid(-l*.55,0,-w*.065,l+thickness*2.8,w+thickness*2.8,h*.34);
    }else lid(0,h-h*.34,0,l+thickness*2.8,w+thickness*2.8,h*.34);
  }else{
    const pivot=-w/2, opening=open&&["hinged","magnetic"].includes(variant.style)?1.68:0;
    const swing=([x,y,z])=>[x,baseH+(y-baseH)*Math.cos(opening)+(z-pivot)*Math.sin(opening),
      pivot+(z-pivot)*Math.cos(opening)-(y-baseH)*Math.sin(opening)];
    add([0,baseH+thickness/2,0],[l,thickness,w],top,swing);
    if(variant.style==="hinged"){
      // A crease hinges the lid. The dust wings fold inward when closed.
      const wing=Math.min(h*.42,w*.19);
      add([0,baseH-thickness*.13,0],[l-thickness*2,thickness*.25,w-thickness*2],inner,swing);
      add([0,baseH-thickness*.13,-w*.49],[l*.98,thickness*.3,thickness*.8],fold,swing);
      for(const side of [-1,1]){
        const wingDepth=w*.84;
        add([side*(l/2-thickness),baseH-wing*.5,-w*.025],[thickness,wing,wingDepth],outer,swing);
        if(open)add([side*(l/2-thickness*1.65),baseH-wing*.56,-w*.025],
          [thickness*.3,wing*.88,wingDepth*.94],inner,swing);
      }
      const tuck=Math.min(h*.46,w*.2);
      add([0,baseH-tuck/2,w*.489],[l*.9,tuck,thickness],outer,swing);
      for(const side of [-1,1])add([side*l*.452,baseH-tuck*.39,w*.489],[l*.065,tuck*.77,thickness],outer,swing);
    }
    if(variant.style==="magnetic"){
      const lip=Math.min(h*.43,w*.18);
      add([0,baseH-lip/2,w*.5+thickness*.5],[l*.97,lip,thickness],outer,swing);
      if(open)add([0,baseH-thickness*.18,0],[l*.96,thickness*.34,w*.96],inner,swing,["inside"],true);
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
  const cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw),cosPitch=Math.cos(pitch),sinPitch=Math.sin(pitch);
  const meshes=parts.map(part=>({
    ...part,corners:Array.from({length:8},(_,i)=>{
      const point=part.position.map((v,axis)=>v+part.size[axis]*((i&(1<<axis))?.5:-.5));
      return part.transform?part.transform(point):point;
    })
  }));
  const world=meshes.flatMap(part=>part.corners);
  const center=[0,1,2].map(axis=>{
    const values=world.map(point=>point[axis]);
    return (Math.min(...values)+Math.max(...values))/2;
  });
  const radius=Math.max(...world.map(([x,,z])=>Math.hypot(x-center[0],z-center[2])));
  const halfHeight=Math.max(...world.map(([,y])=>Math.abs(y-center[1])));
  function project(point){
    const [x,y,z]=point.map((value,axis)=>value-center[axis]);
    const horizontal=x*cosYaw-z*sinYaw;
    const depth=x*sinYaw+z*cosYaw;
    const vertical=y*cosPitch-depth*sinPitch;
    const distance=y*sinPitch+depth*cosPitch;
    const perspective=3.2/(3.2-distance);
    return [horizontal*perspective,vertical*perspective,distance];
  }
  const artworkTargets=new Map();
  const sideNames=["front","back","right","left"];
  const polygons=meshes.flatMap(({corners,size,color,transform,surfaces,insideLid})=>{
    const projected=corners.map(project);
    return faces.flatMap(([indices,light],index)=>{
      const points=indices.map(i=>projected[i]),[a,b,c]=points;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(area<=0)return [];
      const nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
      const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
      const diffuse=Math.max(0,(-.36*nx+.69*ny+.62*area)/Math.hypot(nx,ny,area));
      const ratio=index<2?size[0]/size[1]:index<4?size[2]/size[1]:size[0]/size[2];
      const face={points,ratio,depth:points.reduce((sum,pt)=>sum+pt[2],0)/4,color,light:light*(.86+.23*diffuse)};
      const key=surfaces?.includes("inside")&&index===(insideLid?5:4)?"inside":!surfaces&&!transform&&sideNames[index];
      const score=key==="inside"?size[0]*size[2]:index<2?size[0]*size[1]:size[1]*size[2];
      if(!decals&&key&&score>(artworkTargets.get(key)?.score||0))artworkTargets.set(key,{face,score});
      return [face];
    });
  }).sort((a,b)=>a.depth-b.depth);
  const maximumDepth=radius*cosPitch+halfHeight*sinPitch;
  const perspectiveCover=1/(1-maximumDepth/3.2);
  const zoom=Math.min(width*.46/radius,height*.43/(halfHeight*cosPitch+radius*sinPitch))
    *magnification/perspectiveCover;
  const x=width/2,y=height*.47;
  ctx.clearRect(0,0,width,height);
  const screen=([px,py])=>[x+px*zoom,y-py*zoom];
  const ground=Math.min(...world.map(point=>point[1]));
  const groups=new Map();
  for(const part of meshes){
    if(!part.corners.some(point=>point[1]<=ground+.04))continue;
    const group=part.position[0]<center[0]?"left":"right";
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push(...part.corners.filter(point=>point[1]<=ground+.04));
  }
  for(const points of groups.values()){
    const projected=points.map(point=>screen(project([point[0],ground,point[2]])));
    const xs=projected.map(point=>point[0]),ys=projected.map(point=>point[1]);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2+height*.012;
    const size=Math.max(24,(Math.max(...xs)-Math.min(...xs))*.68);
    const depth=Math.max(7,(Math.max(...ys)-Math.min(...ys))*.7);
    ctx.save();
    ctx.translate(cx,cy);ctx.scale(size,depth);
    const shadow=ctx.createRadialGradient(0,0,.1,0,0,1);
    shadow.addColorStop(0,canvas.dataset.scene==="dark"?"#0009":"#252b364b");
    shadow.addColorStop(1,"#26384000");
    ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  const mapped=new Map([...artworkTargets].map(([key,value])=>[value.face,key]));
  function texture(points,art,surfaceRatio){
    if(!art)return;
    const [bottomLeft,bottomRight,topRight,topLeft]=points.map(screen);
    const imageRatio=art.image.naturalWidth/art.image.naturalHeight;
    const w=art.full?1:art.size*Math.min(1,imageRatio/surfaceRatio);
    const h=art.full?1:art.size*Math.min(1,surfaceRatio/imageRatio);
    const left=(1-w)/2+art.x,top=(1-h)/2+art.y;
    if(!(w>0&&h>0))return;
    const projectUV=(u,v)=>topLeft.map((value,i)=>
      ((1-u)*value+u*topRight[i])*(1-v)+((1-u)*bottomLeft[i]+u*bottomRight[i])*v);
    ctx.save();
    ctx.beginPath();
    for(const [i,[px,py]] of [topLeft,topRight,bottomRight,bottomLeft].entries())ctx[i?"lineTo":"moveTo"](px,py);
    ctx.closePath();ctx.clip();
    for(let row=0;row<4;row++){
      const v0=row/4,v1=(row+1)/4;
      const a=projectUV(left,top+v0*h),b=projectUV(left+w,top+v0*h);
      const c=projectUV(left,top+v1*h),d=projectUV(left+w,top+v1*h);
      for(const tri of [[a,b,c],[d,c,b]]){
        const [origin,right,down]=tri,inverted=origin===d;
        ctx.save();
        ctx.beginPath();ctx.moveTo(...origin);ctx.lineTo(...right);ctx.lineTo(...down);ctx.closePath();ctx.clip();
        ctx.setTransform(right[0]-origin[0],right[1]-origin[1],down[0]-origin[0],down[1]-origin[1],origin[0],origin[1]);
        const height=art.image.naturalHeight||art.image.height;
        const width=art.image.naturalWidth||art.image.width;
        if(inverted){ctx.translate(1,1);ctx.scale(-1,-1);}
        ctx.drawImage(art.image,0,v0*height,width,(v1-v0)*height,0,0,1,1);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  for(const face of polygons){
    ctx.beginPath();
    face.points.forEach(([px,py],i)=>ctx[i?"lineTo":"moveTo"](x+px*zoom,y-py*zoom));
    ctx.closePath();
    const rgb=face.color.slice(1).match(/../g).map(channel=>Math.min(255,Math.round(parseInt(channel,16)*face.light)));
    const tone=factor=>`rgb(${rgb.map(channel=>Math.min(255,Math.round(channel*factor))).join(",")})`;
    const finish=ctx.createLinearGradient(width*.18,height*.14,width*.83,height*.86);
    finish.addColorStop(0,tone(1.08));
    finish.addColorStop(.47,tone(1.015));
    if(film){
      finish.addColorStop(.65,tone(.88));
      finish.addColorStop(.72,tone(1.12));
    }
    finish.addColorStop(1,tone(.86));
    ctx.fillStyle=finish;ctx.fill();
    const custom=mapped.has(face)?artwork?.face(mapped.get(face)):null;
    if(custom)texture(face.points,custom,face.ratio);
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

export function mountPackagingPreview(form,viewer,variants,rules,t,productId){
  let artwork;
  const open=viewer.querySelector("[data-box-open]"),sheet=viewer.querySelector("[data-box-sheet]");
  const variantField=form.elements.variant,paperField=form.elements.modelPaper;
  const choices=constructionChoices(variants);
  const sleeveBack=form.elements.sleeveBack;
  const dims=["modelLength","modelWidth","modelHeight"].map(name=>form.elements[name]);
  const colors=form.elements.modelColors,lamination=form.elements.modelLamination;
  const finishPanel=form.querySelector("[data-model-finishes]");
  const inside=form.elements.insidePrint;
  const insideTab=form.querySelector('[data-art-face="inside"]');
  const insidePrint=()=>!inside.disabled&&inside.checked;
  function selected(){return choices.find(item=>item.value===variantField.value)||choices[0];}
  const camera=previewControls(viewer,(canvas,angle,zoom,pitch,renderModel)=>{
    const variant=selected(),input=dims.map(previewInches);
    const dimensions=input.every(n=>n>=.1&&n<=100)?input:variant.dimensions;
    const glossy=lamination.value==="glossy";
    renderPreview(canvas,renderModel,modelParts(variant,dimensions,paperField.value,open.checked,artwork?.color,productId==="soap-box",Boolean(renderModel),sleeveBack.value==="closed",insidePrint()&&insideTab.getAttribute("aria-pressed")==="true"),angle,zoom,pitch,artwork,undefined,glossy);
    const [l,w,h]=dimensions;
    const cut=variant.cutSheet;
    const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
    sheet.textContent=cut?
      `${cut.provisional?"Provisional sheet size":"Sheet size"} · ${cut.axes.map(([a,b,c,d])=>format.format(a*h+b*l+c*w+d)).join(" × ")} in · ${cut.perBox} sheet${cut.perBox===1?"":"s"} per box`:
      "";
    sheet.hidden=!cut;
  });
  let previousVariant;
  function setVariant(saved={}){
    const variant=selected();
    sleeveBack.disabled=variant.style!=="drawer"||variant.priced;
    sleeveBack.closest("label").hidden=sleeveBack.disabled&&variant.style!=="drawer";
    sleeveBack.value=variant.priced?(variant.sleeveBack||"closed"):saved.sleeveBack||variant.sleeveBack||"closed";
    const paper=saved.modelPaper??paperField.value;
    paperField.replaceChildren(...variant.papers.map(key=>new Option(paperNames[key],key)));
    paperField.value=variant.papers.includes(paper)?paper:variant.papers[0];
    const ratio=form.elements.measurement?.value==="cm"?2.54:1;
    dims.forEach((item,i)=>{
      const value=Number(saved[item.name]);
      item.value=(!variant.priced||variant.production||variant.approximate)&&value>=.1*ratio&&value<=100*ratio?value:Number((variant.dimensions[i]*ratio).toFixed(6));
      item.readOnly=variant.priced&&!variant.production&&!variant.approximate;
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
    open.disabled=variant.style==="handled"||variant.style==="window";
    inside.disabled=open.disabled;
    inside.closest("label").hidden=inside.disabled;
    syncInsideArtwork();
    syncInsideLabel();
    open.closest("label").hidden=open.disabled;
    if(previousVariant!==variant.value){
      previousVariant=variant.value;
      open.checked=!open.disabled;
      camera.setPreferred(boxViews[variant.style]||standardView);
    }else camera.refresh();
  }
  function setMaterial(saved={}){
    const variant=selected();
    const kraft=paperField.value==="kraft";
    const material=variant.production?.materials.find(item=>item.paper===paperField.value)||
      {maxColors:kraft?1:32,lamination:kraft||variant.priced?[]:["glossy","matte"]};
    colors.disabled=false;
    lamination.disabled=!material.lamination.length;
    lamination.closest("label").hidden=lamination.disabled;
    colors.dataset.inkLimit=material.maxColors;
    colors.max=material.maxColors-baseInkCount(form.elements.color.value);
    const ink=Number(saved.modelColors??colors.value);
    colors.value=Number.isFinite(ink)?ink:0;
    const finish=saved.modelLamination??lamination.value;
    const choices=["none",...material.lamination];
    lamination.replaceChildren(...choices.map(key=>new Option(key[0].toUpperCase()+key.slice(1),key)));
    lamination.value=choices.includes(finish)?finish:"none";
  }
  paperField.addEventListener("input",()=>setMaterial());
  variantField.addEventListener("input",()=>{
    const compatible=Object.fromEntries([...new FormData(form)].filter(([,value])=>typeof value==="string"));
    // Sample dimensions from a fixed-size box should not carry into a made-to-size construction.
    for(const input of dims)if(input.readOnly)delete compatible[input.name];
    compatible.sleeveBack=sleeveBack.value;
    setVariant(compatible);
    const url=new URL(location.href);
    url.searchParams.set("construction",selected().value);
    history.replaceState(history.state,"",url);
  });
  form.elements.color.addEventListener("input",()=>{colors.max=Number(colors.dataset.inkLimit)-baseInkCount(form.elements.color.value);});
  artwork=bindPreviewArtwork(form,{...camera,face(angle,key){
    if(key==="inside")open.checked=true;
    camera.face(angle);
  }},rules,t,boxArtworkFaces);
  function syncInsideArtwork(){
    insideTab.hidden=!insidePrint();
    if(!insidePrint()&&insideTab.getAttribute("aria-pressed")==="true")form.querySelector('[data-art-face="front"]').click();
  }
  inside.addEventListener("input",()=>{
    syncInsideArtwork();
    if(insidePrint())open.checked=true;
    camera.refresh();
  });
  function syncInsideLabel(){
    const style=selected().style;
    viewer.querySelector("[data-inside-label]").textContent=t({
      drawer:"Slide tray out","two-part":"Separate lid and tray"
    }[style]||"Open lid");
  }
  open.onchange=camera.refresh;
  setVariant();
  return {
    restore(saved){
      const legacyDrawer=saved.boxType==="drawer"?choices.find(item=>item.value===saved.variant+":drawer"):undefined;
      if(legacyDrawer)variantField.value=legacyDrawer.value;
      else if(choices.some(item=>item.value===saved.variant))variantField.value=saved.variant;
      setVariant(saved);
    },refresh:camera.refresh,
    variant:selected,insidePrint,
    details:()=>[
      `Construction: ${selected().name}`,
      ...(selected().style==="drawer"?[`Sleeve back: ${sleeveBack.value}`]:[]),
      `Preview dimensions (L × W × H): ${dims.map(item=>item.value).join(" × ")} ${form.elements.measurement?.value||"in"}`,
      `Paper: ${paperField.selectedOptions[0]?.text||""}`,
      ...artwork.notes(),
      ...(insidePrint()?["Inside print"]:[]),
      ...(selected().cutSheet?[sheet.textContent]:[]),
      `Print colors: ${totalInkCount(form.elements.color.value,colors.valueAsNumber)}`,
      ...(!lamination.disabled?[`Lamination: ${lamination.value}`]:[]),
      ...(!selected().priced?Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked).map(name=>finishNames[name]):[])
    ],
    production:()=>selected().production?{
      dimensions:dims.map(previewInches),paper:paperField.value,colors:totalInkCount(form.elements.color.value,colors.valueAsNumber),baseColor:form.elements.color.value,artworkColors:colors.valueAsNumber,lamination:lamination.value
    }:selected().approximate?{dimensions:dims.map(previewInches)}:{},
    boxType:()=>selected().boxType,
    finishes:()=>Object.keys(finishNames).filter(name=>form.elements["model-"+name]?.checked)
  };
}

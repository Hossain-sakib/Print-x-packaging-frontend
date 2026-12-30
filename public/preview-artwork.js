import { baseInkCount, estimateInkColors, sampleArtwork, whiteBase } from "./artwork-colors.js?v=3";

export const previewFaces=[
  ["front","Front",0],["back","Back",180],["right","Right side",270],["left","Left side",90]
];
const swatches=[[whiteBase,"White"],["#d9aa80","Kraft"],["#f3eee4","Cream"],["#9d2334","Red"],["#29252a","Charcoal"]];

export function previewArtworkMarkup(t, faces=previewFaces, inkField=""){
  return `<div class="fields"><label>${t("Base color")}<input type="color" name="color" value="${whiteBase}"></label>
    <div class="paper-swatches" role="group" aria-label="${t("Base color")}">${swatches.map(([color,label])=>
      `<button type="button" data-color="${color}" aria-pressed="${color===whiteBase}"><span aria-hidden="true" style="--swatch:${color}"></span>${t(label)}</button>`).join("")}</div></div>
    <div class="fields">${inkField}</div>
    <div class="artwork-faces" role="group" aria-label="${t("Artwork face")}">${faces.map(([key,label])=>
      `<button type="button" class="secondary" data-art-face="${key}" ${key==="inside"?"hidden":""} aria-pressed="${key==="front"}">${t(label)}</button>`).join("")}</div>
    ${faces.map(([key,label])=>`<section class="artwork-face" data-art-panel="${key}" ${key==="front"?"":"hidden"}>
      <label class="studio-art-upload">${t(label)} · ${t("Artwork")}<input type="file" data-art-file accept="image/jpeg,image/png,image/webp"></label>
      <details class="studio-art-placement" hidden><summary>${t("Position and scale")}</summary><div class="fields">
        <label>${t("Artwork size")}<input name="art-${key}" type="range" min="15" max="95" value="60"></label>
        <label>${t("Horizontal position")}<input name="artX-${key}" type="range" min="-20" max="20" value="0"></label>
        <label>${t("Vertical position")}<input name="artY-${key}" type="range" min="-20" max="20" value="0"></label>
      </div></details>
      <button type="button" class="secondary" data-remove-art hidden>${t("Remove artwork")}</button>
      <p class="status" role="status" data-art-status></p>
    </section>`).join("")}
    <p class="hint">${t("White uses no ink. Choose a base color, then upload artwork or enter its color count.")} ${t("Artwork stays in this browser preview.")}</p>
    <p class="status" role="status" data-preview-ink></p>`;
}

export function bindPreviewArtwork(form,{refresh,face},rules,t,faces=previewFaces){
  const files=new Map(),tokens=new Map();
  const palette=form.elements.color;
  const colorButtons=[...form.querySelectorAll("[data-color]")];
  const ink=form.elements.colors||form.elements.modelColors;
  const inkStatus=form.querySelector("[data-preview-ink]");
  let manualInk=ink?.value;
  const exteriorFiles=()=>[...files].filter(([key])=>key!=="inside").map(([,item])=>item);
  const syncColor=()=>colorButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.color===palette.value)));
  syncColor();
  for(const button of colorButtons){
    button.onclick=()=>{
      palette.value=button.dataset.color;
      palette.dispatchEvent(new Event("input",{bubbles:true}));
    };
  }
  form.addEventListener("input",event=>{
    if(event.target===palette){syncColor();updateInk(false);}
    if(event.target===ink&&event.isTrusted){
      manualInk=ink.value;
      inkStatus.textContent=`${t("Base ink")}: ${baseInkCount(palette.value)} · ${t("Artwork inks")}: ${ink.value || 0}`;
    }
  });
  function updateInk(notify=true){
    if(ink&&!ink.disabled){
      if(!ink.dataset.inkLimit)ink.max=32-baseInkCount(palette.value);
      if(rules?.automaticColors&&exteriorFiles().length){
        ink.value=estimateInkColors(exteriorFiles().map(item=>item.histogram),rules,palette.value);
      }else if(notify)ink.value=manualInk;
      inkStatus.textContent=`${t("Base ink")}: ${baseInkCount(palette.value)} · ${t("Artwork inks")}: ${ink.value || 0}`;
      if(notify)ink.dispatchEvent(new Event("input",{bubbles:true}));
    }
    refresh();
  }
  for(const [key,,angle] of faces){
    const panel=form.querySelector(`[data-art-panel="${key}"]`);
    const button=form.querySelector(`[data-art-face="${key}"]`);
    const input=panel.querySelector("[data-art-file]"),remove=panel.querySelector("[data-remove-art]");
    const status=panel.querySelector("[data-art-status]");
    button.onclick=()=>{
      for(const tab of form.querySelectorAll("[data-art-face]"))tab.setAttribute("aria-pressed",String(tab===button));
      for(const section of form.querySelectorAll("[data-art-panel]"))section.hidden=section!==panel;
      face(angle,key);
    };
    remove.onclick=()=>{
      tokens.delete(key);
      files.delete(key);
      input.value="";
      remove.hidden=true;
      panel.querySelector(".studio-art-placement").hidden=true;
      status.textContent=t("Artwork removed.");
      if(key==="inside")refresh();else updateInk();
    };
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file)return;
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10e6){
        input.value="";
        status.textContent=t("Choose PNG, JPG or WebP up to 10 MB.");
        return;
      }
      const token=Symbol();
      tokens.set(key,token);
      const url=URL.createObjectURL(file),image=new Image();
      image.src=url;
      try{
        await image.decode();
        if(image.naturalWidth>4096||image.naturalHeight>4096)throw Error("Image dimensions");
        if(tokens.get(key)!==token)return;
        if(!exteriorFiles().length)manualInk=ink.value;
        files.set(key,{image,histogram:rules?.automaticColors?sampleArtwork(image):new Map()});
        remove.hidden=false;
        panel.querySelector(".studio-art-placement").hidden=false;
        status.textContent=file.name;
        if(key==="inside")refresh();else updateInk();
      }catch{
        if(tokens.get(key)!==token)return;
        input.value="";
        status.textContent=t("Use a readable image up to 4096 × 4096 pixels.");
      }finally{URL.revokeObjectURL(url);}
    };
  }
  return {
    get color(){syncColor();return palette.value;},
    face(key){
      if(key==="inside"&&(!form.elements.insidePrint?.checked||form.elements.insidePrint.disabled))return null;
      const file=files.get(key);
      if(!file)return null;
      return {image:file.image,size:Number(form.elements["art-"+key].value)/100,
        x:Number(form.elements["artX-"+key].value)/100,y:Number(form.elements["artY-"+key].value)/100};
    },
    notes(){
      const sides=[...files.keys()].filter(key=>key!=="inside"||(form.elements.insidePrint?.checked&&!form.elements.insidePrint.disabled));
      return [`Base color: ${palette.value}`,...(sides.length?[`Artwork sides: ${sides.join(", ")}`]:[])];
    }
  };
}

import { estimateInkColors, sampleArtwork } from "./artwork-colors.js?v=1";

export const previewFaces=[
  ["front","Front",0],["back","Back",180],["right","Right side",270],["left","Left side",90]
];
const swatches=[["#d9aa80","Kraft"],["#f3eee4","Cream"],["#9d2334","Red"],["#29252a","Charcoal"]];

export function previewArtworkMarkup(t, defaultColor, faces=previewFaces){
  return `<div class="fields"><label>${t("Preview color")}<input type="color" name="color" value="${defaultColor}"></label>
    <input type="hidden" name="previewTint"><div class="paper-swatches" role="group" aria-label="${t("Preview color")}">${swatches.map(([color,label])=>
      `<button type="button" data-color="${color}" aria-pressed="${color===defaultColor}"><span aria-hidden="true" style="--swatch:${color}"></span>${t(label)}</button>`).join("")}<button type="button" data-clear-color>${t("Material color")}</button></div></div>
    <div class="artwork-faces" role="group" aria-label="${t("Artwork face")}">${faces.map(([key,label])=>
      `<button type="button" class="secondary" data-art-face="${key}" aria-pressed="${key==="front"}">${t(label)}</button>`).join("")}</div>
    ${faces.map(([key,label])=>`<section class="artwork-face" data-art-panel="${key}" ${key==="front"?"":"hidden"}>
      <label class="studio-art-upload">${t(label)} · ${t("Artwork")}<input type="file" data-art-file accept="image/jpeg,image/png,image/webp"></label>
      <div class="fields">
        <label>${t("Artwork size")}<input name="art-${key}" type="range" min="15" max="95" value="60"></label>
        <label>${t("Horizontal position")}<input name="artX-${key}" type="range" min="-20" max="20" value="0"></label>
        <label>${t("Vertical position")}<input name="artY-${key}" type="range" min="-20" max="20" value="0"></label>
      </div>
      <button type="button" class="secondary" data-remove-art hidden>${t("Remove artwork")}</button>
      <p class="status" role="status" data-art-status></p>
    </section>`).join("")}
    <p class="hint">${t("Artwork stays in this browser preview.")}</p>
    <p class="status" role="status" data-preview-ink></p>`;
}

export function bindPreviewArtwork(form,{refresh,face},rules,t,faces=previewFaces){
  const files=new Map(),tokens=new Map();
  const palette=form.elements.color,tint=form.elements.previewTint;
  const colorButtons=[...form.querySelectorAll("[data-color]")];
  const ink=form.elements.colors||form.elements.modelColors;
  const inkStatus=form.querySelector("[data-preview-ink]");
  let manualInk=ink?.value;
  const syncColor=()=>colorButtons.forEach(button=>button.setAttribute("aria-pressed",String(tint.value==="custom"&&button.dataset.color===palette.value)));
  syncColor();
  for(const button of colorButtons){
    button.onclick=()=>{
      palette.value=button.dataset.color;
      palette.dispatchEvent(new Event("input",{bubbles:true}));
    };
  }
  form.addEventListener("input",event=>{
    if(event.target===palette){tint.value="custom";syncColor();}
    if(event.target===ink&&event.isTrusted){
      manualInk=ink.value;
      if(files.size)inkStatus.textContent=t("Using your print color count.");
    }
  });
  form.querySelector("[data-clear-color]").onclick=()=>{
    tint.value="";
    syncColor();
    tint.dispatchEvent(new Event("input",{bubbles:true}));
  };
  function updateInk(){
    if(rules?.automaticColors&&ink&&!ink.disabled){
      const count=estimateInkColors([...files.values()].map(item=>item.histogram),rules);
      const limit=ink.max===""?32:Number(ink.max);
      ink.value=files.size?Math.min(count,limit):manualInk;
      inkStatus.textContent=files.size?
        `${t("Estimated print colors")}: ${count}${count>limit?` · ${t("Selected material limit")}: ${limit}`:""}`:"";
      ink.dispatchEvent(new Event("input",{bubbles:true}));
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
      face(angle);
    };
    remove.onclick=()=>{
      tokens.delete(key);
      files.delete(key);
      input.value="";
      remove.hidden=true;
      status.textContent=t("Artwork removed.");
      updateInk();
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
        files.set(key,{image,histogram:rules?.automaticColors?sampleArtwork(image):new Map()});
        remove.hidden=false;
        status.textContent=file.name;
        updateInk();
      }catch{
        if(tokens.get(key)!==token)return;
        input.value="";
        status.textContent=t("Use a readable image up to 4096 × 4096 pixels.");
      }finally{URL.revokeObjectURL(url);}
    };
  }
  return {
    get color(){syncColor();return tint.value==="custom"?palette.value:undefined;},
    face(key){
      const file=files.get(key);
      if(!file)return null;
      return {image:file.image,size:Number(form.elements["art-"+key].value)/100,
        x:Number(form.elements["artX-"+key].value)/100,y:Number(form.elements["artY-"+key].value)/100};
    },
    notes(){
      return [...(tint.value==="custom"?[`Preview color: ${palette.value}`]:[]),...(files.size?[`Artwork sides: ${[...files.keys()].join(", ")}`]:[])];
    }
  };
}

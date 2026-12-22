let menuId=0;

function enhance(select){
  const label=select.getAttribute("aria-label")||Array.from(select.labels||[],element=>{
    const copy=element.cloneNode(true);
    copy.querySelectorAll("select").forEach(control=>control.remove());
    return copy.textContent.trim();
  }).join(" ");
  const trigger=document.createElement("span");
  const value=document.createElement("span");
  const list=document.createElement("div");
  trigger.setAttribute("role","button");
  trigger.className="select-trigger";
  list.className="select-menu";
  list.id=`select-menu-${++menuId}`;
  list.setAttribute("popover","auto");
  list.setAttribute("role","listbox");
  list.setAttribute("aria-label",label||"Options");
  trigger.setAttribute("aria-haspopup","listbox");
  trigger.setAttribute("aria-controls",list.id);
  trigger.setAttribute("aria-expanded","false");
  trigger.append(value);
  select.after(trigger);
  (select.closest("dialog")||select.closest("main")||document.body).append(list);
  select.classList.add("select-enhanced");
  select.tabIndex=-1;
  select.setAttribute("aria-hidden","true");

  function sync(){
    if(!trigger.isConnected)return;
    const text=select.selectedOptions[0]?.label||"Select";
    if(value.textContent!==text)value.textContent=text;
    trigger.setAttribute("aria-label",label?`${label}: ${text}`:text);
    const disabled=select.matches(":disabled");
    trigger.setAttribute("aria-disabled",String(disabled));
    trigger.tabIndex=disabled?-1:0;
  }
  function close(restoreFocus=false){
    if(list.matches(":popover-open"))list.hidePopover();
    if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
  }
  function place(){
    const box=trigger.getBoundingClientRect();
    const below=innerHeight-box.bottom-12;
    const above=box.top-12;
    const opensAbove=below<220&&above>below;
    list.style.width=`${box.width}px`;
    list.style.left=`${box.left}px`;
    list.style.maxHeight=`${Math.min(320,Math.max(80,opensAbove?above:below))}px`;
    list.style.top=opensAbove?"auto":`${box.bottom+5}px`;
    list.style.bottom=opensAbove?`${innerHeight-box.top+5}px`:"auto";
  }
  function open(direction){
    sync();
    if(select.matches(":disabled"))return;
    if(list.matches(":popover-open")){close(true);return;}
    list.replaceChildren(...Array.from(select.options,option=>{
      const button=document.createElement("button");
      button.type="button";
      button.className="select-option";
      button.setAttribute("role","option");
      button.setAttribute("aria-selected",String(option.selected));
      button.tabIndex=-1;
      button.textContent=option.label;
      button.disabled=option.matches(":disabled");
      button.onclick=()=>{
        if(!option.isConnected)return close(true);
        const changed=select.selectedIndex!==option.index;
        select.selectedIndex=option.index;
        trigger.removeAttribute("aria-invalid");
        sync();
        close(true);
        if(changed){
          select.dispatchEvent(new Event("input",{bubbles:true}));
          select.dispatchEvent(new Event("change",{bubbles:true}));
        }
      };
      return button;
    }));
    const host=select.closest("dialog")||select.closest("main")||document.body;
    if(list.parentElement!==host)host.append(list);
    place();
    list.showPopover();
    trigger.setAttribute("aria-expanded","true");
    const options=[...list.querySelectorAll("button:not(:disabled)")];
    (options.find(option=>option.getAttribute("aria-selected")==="true")||
      (direction==="ArrowUp"?options.at(-1):options[0]))?.focus();
  }
  trigger.onclick=event=>{event.preventDefault();open();};
  trigger.onkeydown=event=>{
    if(!["Enter"," ","ArrowDown","ArrowUp"].includes(event.key))return;
    event.preventDefault();
    open(event.key);
  };
  let search="",searchTime=0;
  list.onkeydown=event=>{
    if(event.key==="Escape"||event.key==="Tab"){
      if(event.key==="Escape")event.preventDefault();
      close(true);
      return;
    }
    const options=[...list.querySelectorAll("button:not(:disabled)")];
    const index=options.indexOf(document.activeElement);
    const targets={ArrowDown:Math.min(options.length-1,index+1),ArrowUp:Math.max(0,index-1),Home:0,End:options.length-1};
    if(Object.hasOwn(targets,event.key)){
      event.preventDefault();
      options[targets[event.key]]?.focus();
    }else if(event.key.length===1&&event.key.trim()&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      search=performance.now()-searchTime>650?event.key:search+event.key;
      searchTime=performance.now();
      options.find(option=>option.textContent.toLocaleLowerCase().startsWith(search.toLocaleLowerCase()))?.focus();
    }
  };
  list.addEventListener("toggle",()=>trigger.setAttribute("aria-expanded",String(list.matches(":popover-open"))));
  select.addEventListener("change",sync);
  select.addEventListener("focus",()=>trigger.focus());
  select.addEventListener("invalid",()=>{
    trigger.setAttribute("aria-invalid","true");
  });
  sync();
  return {sync,place,list};
}

export function initializeSelectMenus(root){
  if(typeof HTMLElement.prototype.showPopover!=="function")return;
  const controls=new Map();
  let frame;
  function refresh(){
    frame=undefined;
    for(const [select,{list}] of controls){
      if(root.contains(select))continue;
      list.remove();
      controls.delete(select);
    }
    for(const select of root.querySelectorAll("select:not([multiple])")){
      if(select.size>1)continue;
      if(!controls.has(select))controls.set(select,enhance(select));
      else controls.get(select).sync();
    }
  }
  function requestRefresh(){
    if(frame===undefined)frame=requestAnimationFrame(refresh);
  }
  const observer=new MutationObserver(requestRefresh);
  observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["disabled","selected","label"]});
  for(const event of ["click","input","change","reset"])root.addEventListener(event,requestRefresh);
  const reposition=()=>{
    for(const {list,place} of controls.values())if(list.matches(":popover-open"))place();
  };
  window.addEventListener("scroll",reposition,true);
  window.addEventListener("resize",reposition);
  refresh();
}

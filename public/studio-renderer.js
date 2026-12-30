import * as THREE from "/three.module.min.js";

const faceIndex={right:0,left:1,lid:2,inside:2,front:4,back:5};
const faceSize=(size,which)=>(which==="lid"||which==="inside")?[size[0],size[2]]:
  ["right","left"].includes(which)?[size[2],size[1]]:[size[0],size[1]];

// Repeatable relief maps give the stock and cord small-scale surface detail
// without baking lighting or texture into customer artwork.
function reliefTexture(rope){
  const size=128;
  const pixels=new Uint8Array(size*size*4);
  let seed=78;
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grain=(seed/2**32-.5)*38;
      const weave=rope
        ? Math.cos(2*Math.PI*(3*y+5*x)/size)*62
        : Math.sin(2*Math.PI*(7*x+13*y)/size)*6;
      const offset=(y*size+x)*4;
      pixels.fill(Math.round(128+grain+weave),offset,offset+3);
      pixels[offset+3]=255;
    }
  }
  const texture=new THREE.DataTexture(pixels,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.repeat.set(rope?3:2,rope?1:2);
  texture.needsUpdate=true;
  return texture;
}

export function createProductRenderer(host,onFallback){
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
  if(!gl)return null;
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.toneMapping=THREE.NeutralToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const paperRelief=reliefTexture(false),cordRelief=reliefTexture(true);
  canvas.className="studio-gl-surface";
  canvas.setAttribute("aria-hidden","true");
  host.prepend(canvas);

  const scene=new THREE.Scene(),objects=new THREE.Group();
  scene.add(objects,new THREE.HemisphereLight("#fff9ef","#6d7581",1.75));
  const camera=new THREE.PerspectiveCamera(34,1,.03,24);
  const key=new THREE.DirectionalLight("#fff2df",1.9);
  key.position.set(-1.8,5,2.4);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left=key.shadow.camera.bottom=-1.55;
  key.shadow.camera.right=key.shadow.camera.top=1.55;
  key.shadow.camera.far=12;
  key.shadow.normalBias=.0018;
  key.shadow.radius=3;
  key.shadow.bias=-.0002;
  scene.add(key);
  const fill=new THREE.DirectionalLight("#d5e9ff",.7);
  fill.position.set(2,1,-3);
  scene.add(fill);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(16,16),new THREE.ShadowMaterial({opacity:.18,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;
  ground.receiveShadow=true;
  scene.add(ground);

  const identities=new WeakMap();
  let serial=0,previous,extent=1,center=new THREE.Vector3(),w,h,active=true;
  function id(image){
    if(!identities.has(image))identities.set(image,++serial);
    return identities.get(image);
  }
  function clear(){
    for(const mesh of [...objects.children]){
      mesh.geometry.dispose();
      for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
        material.map?.dispose();material.dispose();
      }
      objects.remove(mesh);
    }
  }
  function finish(color,film,art,panel,rope=false){
    const material=new THREE.MeshStandardMaterial({
      color,roughness:rope ? .92 : film ? .34 : .8,
      bumpMap:rope?cordRelief:paperRelief,bumpScale:rope ? .006 : film ? .00035 : .0012
    });
    if(!art)return material;
    const surface=document.createElement("canvas");
    surface.width=512;
    surface.height=512;
    const ctx=surface.getContext("2d");
    ctx.fillStyle=color;ctx.fillRect(0,0,512,512);
    const ratio=panel[0]/panel[1],imageRatio=(art.image.naturalWidth||art.image.width)/(art.image.naturalHeight||art.image.height);
    const width=art.full?1:art.size*Math.min(1,imageRatio/ratio);
    const height=art.full?1:art.size*Math.min(1,ratio/imageRatio);
    ctx.drawImage(art.image,512*((1-width)/2+art.x),512*((1-height)/2+art.y),512*width,512*height);
    const map=new THREE.CanvasTexture(surface);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    material.map=map;
    material.color.set("white");
    return material;
  }
  function meshFor(part,film,assigned){
    const material=()=>{
      const faceMaterials=Array.from({length:6},()=>finish(part.color,film));
      for(const [which,art] of assigned){
        const index=which==="inside"&&part.insideLid?3:faceIndex[which];
        faceMaterials[index].dispose();
        faceMaterials[index]=finish(part.color,film,art,faceSize(part.size,which));
      }
      return faceMaterials;
    };
    let mesh;
    if(part.rope){
      const curve=new THREE.CatmullRomCurve3(part.rope.points.map(point=>new THREE.Vector3(...point)));
      mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,40,part.rope.radius,12,false),finish(part.color,false,undefined,undefined,true));
    }else{
      const geometry=new THREE.BoxGeometry(...part.size,1,part.gusset?2:1,part.gusset?2:1);
      if(part.gusset){
        const xyz=geometry.attributes.position;
        const [,height,depth]=part.size;
        for(let i=0;i<xyz.count;i++){
          const towardCenter=1-Math.abs(xyz.getZ(i))/(depth/2);
          const rise=Math.max(0,Math.min(1,(xyz.getY(i)/height+.5)*2.8));
          xyz.setX(i,xyz.getX(i)-part.gusset*towardCenter*rise);
        }
        geometry.computeVertexNormals();
      }
      mesh=new THREE.Mesh(geometry,assigned.size?material():finish(part.color,film));
      const position=part.transform?part.transform(part.position):part.position;
      mesh.position.set(...position);
      if(part.transform){
        const origin=new THREE.Vector3(...part.transform([0,0,0]));
        const axes=[[1,0,0],[0,1,0],[0,0,1]].map(vector=>new THREE.Vector3(...part.transform(vector)).sub(origin).normalize());
        mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...axes));
      }
    }
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
  function addPrintPlane(key,decal,art){
    const [[x,y,z],size]=decal;
    const material=finish("#fff",true,art,size);
    // Preserve transparent film where the artwork has no ink.
    const texture=material.map,ctx=texture.image.getContext("2d");
    const [width,height]=size;
    const ratio=width/height,imageRatio=art.image.naturalWidth/art.image.naturalHeight;
    const u=art.size*Math.min(1,imageRatio/ratio),v=art.size*Math.min(1,ratio/imageRatio);
    ctx.clearRect(0,0,512,512);
    ctx.drawImage(art.image,512*((1-u)/2+art.x),512*((1-v)/2+art.y),512*u,512*v);
    texture.needsUpdate=true;
    material.transparent=true;
    material.alphaTest=.025;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(...size),material);
    mesh.position.set(x,y,z);
    if(key==="back")mesh.rotation.y=Math.PI;
    objects.add(mesh);
  }
  function update({parts,angle,zoom,pitch,artwork,decals,film=false,dark=false}){
    if(!active||!host.isConnected)return false;
    const size=host.getBoundingClientRect();
    if(!size.width||!size.height)return true;
    if(w!==size.width||h!==size.height){
      w=size.width;h=size.height;
      // Cap backing pixels on Retina and wide desktop displays.
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(1250000/(w*h))));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    }
    const art=Object.fromEntries(Object.keys(faceIndex).map(key=>[key,artwork?.face(key)]));
    const signature=JSON.stringify([parts.map(({position,size,color,transform,surfaces,rope,gusset,insideLid})=>
      [position,size,color,transform?.([0,0,1]),surfaces,rope,gusset,insideLid]),decals,film,
      Object.values(art).map(item=>item&&[id(item.image),item.x,item.y,item.size])]);
    if(signature!==previous){
      previous=signature;
      clear();
      const assigned=parts.map(()=>new Map());
      for(const [which,value] of Object.entries(art)){
        if(!value||decals?.[which])continue;
        let best=-1,score=0;
        parts.forEach((part,index)=>{
          if(part.rope||(which==="inside"?!part.surfaces?.includes(which):part.surfaces&&!part.surfaces.includes(which)))return;
          const area=faceSize(part.size,which).reduce((a,b)=>a*b);
          if(area>score){best=index;score=area;}
        });
        if(best>=0)assigned[best].set(which,value);
      }
      parts.forEach((part,index)=>objects.add(meshFor(part,film,assigned[index])));
      for(const [key,decal] of Object.entries(decals||{}))
        if(art[key])addPrintPlane(key,decal,art[key]);
      const bounds=new THREE.Box3().setFromObject(objects);
      bounds.getCenter(center);
      const dimensions=bounds.getSize(new THREE.Vector3());
      extent=Math.hypot(dimensions.x,dimensions.y,dimensions.z);
      ground.position.set(center.x,bounds.min.y-.004,center.z);
      renderer.shadowMap.needsUpdate=true;
    }
    ground.material.opacity=dark ? .3 : .18;
    const distance=Math.max(.8,extent*1.72/Math.min(1,camera.aspect)/zoom);
    const yaw=-angle*Math.PI/180;
    camera.position.set(
      center.x+Math.sin(yaw)*Math.cos(pitch)*distance,
      center.y+Math.sin(pitch)*distance,
      center.z+Math.cos(yaw)*Math.cos(pitch)*distance
    );
    camera.lookAt(center);
    renderer.render(scene,camera);
    host.dataset.modelRenderer="webgl";
    return true;
  }
  function dispose(lost=false){
    if(!active)return;
    active=false;
    window.removeEventListener("pagehide",releaseOnNavigation);
    delete host.dataset.modelRenderer;
    clear();
    paperRelief.dispose();
    cordRelief.dispose();
    ground.geometry.dispose();
    ground.material.dispose();
    key.shadow.dispose();
    renderer.dispose();
    if(!lost)renderer.forceContextLoss();
    canvas.remove();
    if(lost)onFallback?.();
  }
  function releaseOnNavigation(event){
    if(!event.persisted)dispose();
  }
  window.addEventListener("pagehide",releaseOnNavigation);
  canvas.addEventListener("webglcontextlost",()=>dispose(true),{once:true});
  return update;
}

export function shoppingBagParts(dimensions,color,handle){
  const max=Math.max(dimensions.h,dimensions.w,dimensions.f);
  const [h,w,f]=[dimensions.h/max,dimensions.w/max,dimensions.f/max];
  const t=Math.min(.42/25.4/max,f*.023,h*.018);
  const frontZ=(f-t)/2;
  const parts=[
    {position:[0,h/2,frontZ],size:[w,h,t],color,surfaces:["front"]},
    {position:[0,h/2,-frontZ],size:[w,h,t],color,surfaces:["back"]},
    {position:[(w-t)/2,h/2,0],size:[t,h,f],color,surfaces:["right"],gusset:f*.21},
    {position:[-(w-t)/2,h/2,0],size:[t,h,f],color,surfaces:["left"],gusset:-f*.21},
    {position:[0,t/2,0],size:[w,t,f],color,surfaces:[]},
    {position:[0,h-t*2,frontZ-t],size:[w*.98,t*2.5,t],color,surfaces:[]},
    {position:[0,h-t*2,-frontZ+t],size:[w*.98,t*2.5,t],color,surfaces:[]}
  ];
  for(const side of [-1,1]){
    const x=side*(w-t)/2;
    parts.push({
      position:[x-side*f*.17,t*1.36,0],size:[f*.33,t*.65,f*.93],
      color,surfaces:[]
    });
  }
  const radius=Math.min(.014,.008+handle*.0016,w*.045);
  for(const side of [-1,1]){
    const z=frontZ*side;
    const points=[[-w*.23,h*.94,z+side*radius*.5],[-w*.22,h*1.1,z+side*radius],[-w*.14,h*1.25,z],
      [0,h*1.28,z],[w*.14,h*1.25,z],[w*.22,h*1.1,z+side*radius],[w*.23,h*.94,z+side*radius*.5]];
    parts.push({rope:{points,radius},color:color==="#252626"?"#262524":"#675745"});
  }
  return parts;
}

// Rectify the four photographed corners into a flat texture for the preview.
export async function loadSampleTexture(sample){
  const image=new Image();
  image.src=sample.source;
  await image.decode();

  const source=document.createElement("canvas");
  source.width=image.naturalWidth;
  source.height=image.naturalHeight;
  const reader=source.getContext("2d",{willReadFrequently:true});
  reader.drawImage(image,0,0);
  const pixels=reader.getImageData(0,0,source.width,source.height).data;

  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=sample.quad;
  const ax=x1-x2,ay=y1-y2,bx=x3-x2,by=y3-y2;
  const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3;
  const determinant=ax*by-bx*ay;
  if(Math.abs(determinant)<1e-8)throw Error("Invalid photo corners");
  const uScale=(dx*by-bx*dy)/determinant,vScale=(ax*dy-dx*ay)/determinant;
  const ux=x1-x0+uScale*x1,uy=y1-y0+uScale*y1;
  const vx=x3-x0+vScale*x3,vy=y3-y0+vScale*y3;

  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const ctx=canvas.getContext("2d");
  const texture=ctx.createImageData(canvas.width,canvas.height);
  for(let y=0;y<canvas.height;y++){
    const v=(y+.5)/canvas.height;
    for(let x=0;x<canvas.width;x++){
      const u=(x+.5)/canvas.width;
      const scale=1+uScale*u+vScale*v;
      const sx=Math.min(source.width-1,Math.max(0,Math.round(source.width*(x0+ux*u+vx*v)/scale)));
      const sy=Math.min(source.height-1,Math.max(0,Math.round(source.height*(y0+uy*u+vy*v)/scale)));
      const i=(y*canvas.width+x)*4,j=(sy*source.width+sx)*4;
      for(let channel=0;channel<4;channel++)texture.data[i+channel]=pixels[j+channel];
    }
  }
  ctx.putImageData(texture,0,0);
  return canvas;
}

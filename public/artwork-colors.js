export function sampleArtwork(image){
  const canvas=document.createElement("canvas");
  const ratio=Math.min(1,128/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const context=canvas.getContext("2d",{willReadFrequently:true});
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const {data}=context.getImageData(0,0,canvas.width,canvas.height);
  const histogram=new Map();
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128)continue;
    const key=(data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4);
    histogram.set(key,(histogram.get(key)||0)+1);
  }
  return histogram;
}

export function estimateInkColors(histograms,{colorTolerance,minimumCoverage}){
  const candidates=[];
  for(const histogram of histograms){
    const pixels=[...histogram.values()].reduce((total,count)=>total+count,0);
    const clusters=[];
    for(const [key,count] of [...histogram].sort((a,b)=>b[1]-a[1])){
      const color=[(key>>8)*16,((key>>4)&15)*16,(key&15)*16];
      const match=clusters.find(cluster=>Math.hypot(...cluster.color.map((channel,index)=>channel-color[index]))<=colorTolerance);
      if(match)match.count+=count;
      else clusters.push({color,count});
    }
    const prominent=clusters.filter(cluster=>cluster.count/pixels*100>=minimumCoverage);
    candidates.push(...(prominent.length?prominent:clusters.slice(0,1)));
  }
  const inks=[];
  for(const {color} of candidates.sort((a,b)=>b.count-a.count)){
    if(!inks.some(ink=>Math.hypot(...ink.map((channel,index)=>channel-color[index]))<=colorTolerance))inks.push(color);
    if(inks.length===32)break;
  }
  return inks.length;
}

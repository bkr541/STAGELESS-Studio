/** Exact squared Euclidean distance transform by separable lower envelopes.
 * Independent implementation of the standard algorithm; O(width*height).
 * Seeds and nearest-coordinate propagation are deterministic, including ties.
 */
export function contourEDT(mask:Uint8Array,width:number,height:number,feature:number){
 const size=width*height,dist=new Float64Array(size),nearest=new Int32Array(size)
 const rowD=new Float64Array(size),rowX=new Int32Array(size),max=Math.max(width,height)
 const f=new Float64Array(max),d=new Float64Array(max),site=new Int32Array(max),v=new Int32Array(max),z=new Float64Array(max+1)
 const transform=(n:number)=>{
  let k=-1
  for(let q=0;q<n;q++){
   if(!Number.isFinite(f[q]))continue
   let cut=-Infinity
   while(k>=0){const p=v[k]!;cut=((f[q]!+q*q)-(f[p]!+p*p))/(2*(q-p));if(cut>z[k]!)break;k--}
   k++;v[k]=q;z[k]=k===0?-Infinity:cut;z[k+1]=Infinity
  }
  if(k<0){for(let q=0;q<n;q++){d[q]=Infinity;site[q]=-1}return}
  let j=0;for(let q=0;q<n;q++){while(j<k&&z[j+1]!<q)j++;const p=v[j]!;d[q]=(q-p)*(q-p)+f[p]!;site[q]=p}
 }
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++)f[x]=mask[y*width+x]===feature?0:Infinity
  transform(width);for(let x=0;x<width;x++){rowD[y*width+x]=d[x]!;rowX[y*width+x]=site[x]!}
 }
 for(let x=0;x<width;x++){
  for(let y=0;y<height;y++)f[y]=rowD[y*width+x]!
  transform(height);for(let y=0;y<height;y++){const sy=site[y]!;dist[y*width+x]=d[y]!;nearest[y*width+x]=sy<0?-1:sy*width+rowX[sy*width+x]!}
 }
 return{dist,nearest}
}
export interface ContourFieldInput {pixels:Uint8ClampedArray;width:number;height:number;mask:'alpha'|'luminance'|'inverted'|'frame';threshold:number}
export interface ContourField {data:Float32Array;width:number;height:number;sourceWidth:number;sourceHeight:number;padding:number;hasBoundary:boolean;opaque:boolean;mask:string;preparationMs:number}
export function buildContourField(input:ContourFieldInput):ContourField{
 const start=performance.now(),sw=input.width,sh=input.height,short=Math.min(sw,sh),padding=Math.ceil(short*.52)+2,w=sw+2*padding,h=sh+2*padding
 const mask=new Uint8Array(w*h);let opaque=true,count=0
 for(let i=3;i<input.pixels.length;i+=4)if(input.pixels[i]!<254){opaque=false;break}
 const mode=input.mask==='alpha'&&opaque?'frame':input.mask
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=(y*sw+x)*4,a=input.pixels[i+3]!/255,luma=(input.pixels[i]!*.2126+input.pixels[i+1]!*.7152+input.pixels[i+2]!*.0722)/255
  const coverage=mode==='frame'?1:mode==='alpha'?a:a*(mode==='inverted'?1-luma:luma)
  const inside=coverage>0&&coverage>=input.threshold?1:0;mask[(y+padding)*w+x+padding]=inside;count+=inside
 }
 const inner=contourEDT(mask,w,h,1),outer=contourEDT(mask,w,h,0)
 // Flood only border-connected background; enclosed holes retain a distinct flag.
 const exterior=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=1;queue[0]=0;exterior[0]=1
 while(head<tail){const i=queue[head++]!,x=i%w,y=Math.floor(i/w);for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1])if(j>=0&&!mask[j]&&!exterior[j]){exterior[j]=1;queue[tail++]=j}}
 const data=new Float32Array(w*h*4)
 for(let i=0;i<w*h;i++){
  const inside=mask[i]===1,d=inside?Math.sqrt(outer.dist[i]!)-.5:-(Math.sqrt(inner.dist[i]!)-.5)
  let boundary=inside?inner.nearest[outer.nearest[i]!]!:inner.nearest[i]!
  if(boundary<0)boundary=0
  data[i*4]=Number.isFinite(d)?d/short:-2
  data[i*4+1]=((boundary%w-padding)+.5)/sw;data[i*4+2]=(Math.floor(boundary/w)-padding+.5)/sh
  data[i*4+3]=!inside&&!exterior[i]?1:0
 }
 return{data,width:w,height:h,sourceWidth:sw,sourceHeight:sh,padding,hasBoundary:count>0,opaque,mask:mode,preparationMs:performance.now()-start}
}

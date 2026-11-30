import type {InferenceSession} from 'onnxruntime-web'
import {resolveBackgroundRemovalWasmUrl} from '../../../../../features/media/backgroundRemoval/removeImageBackground'
import type {ContourField} from '../contour/ContourDistance'

/** A relative depth map: one value per texel in 0..1, 1 = nearest. Row 0 is the top of the image. */
export interface StrataDepthMap {data:Float32Array;width:number;height:number;method:'model'|'shape';preparationMs:number}

/** Depth Anything V2 Small (Apache-2.0), int8 ONNX, bundled under public/models/depth-estimation (see its NOTICE.txt). */
export const STRATA_DEPTH_MODEL_URL=`${import.meta.env.BASE_URL??'/'}models/depth-estimation/depth-anything-v2-small-int8.onnx`
const MODEL_EDGE=518,PATCH=14
const MEAN=[.485,.456,.406],STD=[.229,.224,.225]

let session:Promise<InferenceSession>|null=null
function getSession(){
 session??=import('onnxruntime-web/wasm').then(async ort=>{
  // Same runtime set-up as background removal: an explicit wasm URL and the proxy worker keep inference off the UI thread.
  ort.env.wasm.wasmPaths={wasm:resolveBackgroundRemovalWasmUrl()}
  ort.env.wasm.proxy=true
  return ort.InferenceSession.create(STRATA_DEPTH_MODEL_URL,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
 }).catch(error=>{session=null;throw error})
 return session
}

/** The model's input size for an image: aspect kept, long edge at most 518, both sides multiples of 14. */
export function strataModelSize(width:number,height:number){
 const scale=MODEL_EDGE/Math.max(1,width,height)
 return {width:Math.max(PATCH,Math.round(width*scale/PATCH)*PATCH),height:Math.max(PATCH,Math.round(height*scale/PATCH)*PATCH)}
}

/** RGBA pixels to the model's normalized CHW tensor data (alpha composited over black). */
export function strataModelInput(pixels:Uint8ClampedArray,width:number,height:number):Float32Array{
 const plane=width*height,out=new Float32Array(plane*3)
 for(let i=0;i<plane;i++){const a=pixels[i*4+3]!/255;for(let c=0;c<3;c++)out[c*plane+i]=(pixels[i*4+c]!/255*a-MEAN[c]!)/STD[c]!}
 return out
}

/**
 * The model predicts relative inverse depth (larger = nearer). Normalize between the 2nd and 98th percentiles so a few extreme pixels do
 * not compress the whole ramp; the result is 0 far .. 1 near.
 */
export function normalizeStrataDepth(raw:Float32Array):Float32Array{
 const sorted=Float32Array.from(raw).sort(),lo=sorted[Math.floor(sorted.length*.02)]??0,hi=sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.98))]??1
 const range=Math.max(1e-6,hi-lo),out=new Float32Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=Math.max(0,Math.min(1,(raw[i]!-lo)/range))
 return out
}

/** Depth for SVG and transparent media: distance inside the shape (from CONTOUR's exact field), rounded so shapes read as raised volumes. */
export function strataShapeDepth(field:ContourField):StrataDepthMap{
 const {sourceWidth:w,sourceHeight:h,padding,width:fw}=field,data=new Float32Array(w*h)
 let max=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=field.data[((y+padding)*fw+x+padding)*4]!;if(d>max)max=d}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=field.data[((y+padding)*fw+x+padding)*4]!;data[y*w+x]=d>0&&max>0?Math.sqrt(Math.min(1,d/max)):0}
 return {data,width:w,height:h,method:'shape',preparationMs:field.preparationMs}
}

const cache=new Map<string,Promise<StrataDepthMap>>()
const CACHE_LIMIT=24
/**
 * Model depth for one still, computed once per source key and kept in a small in-memory cache (pool items are reused as the pool cycles).
 * A failed estimate is not cached, so the next showing retries.
 */
export function estimateStrataDepth(key:string,source:CanvasImageSource,width:number,height:number):Promise<StrataDepthMap>{
 const hit=cache.get(key)
 if(hit){cache.delete(key);cache.set(key,hit);return hit}
 const job=(async()=>{
  const started=performance.now(),size=strataModelSize(width,height)
  const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Depth preparation canvas unavailable')
  ctx.drawImage(source,0,0,size.width,size.height)
  const pixels=ctx.getImageData(0,0,size.width,size.height).data;canvas.width=canvas.height=0
  const [ort,model]=await Promise.all([import('onnxruntime-web/wasm'),getSession()])
  const input=new ort.Tensor('float32',strataModelInput(pixels,size.width,size.height),[1,3,size.height,size.width])
  const result=await model.run({[model.inputNames[0]!]:input})
  const output=result[model.outputNames[0]!]
  if(!output||output.dims.length<2)throw Error('Depth model returned no depth')
  const outH=output.dims[output.dims.length-2]!,outW=output.dims[output.dims.length-1]!
  return {data:normalizeStrataDepth(output.data as Float32Array),width:outW,height:outH,method:'model' as const,preparationMs:Math.round(performance.now()-started)}
 })()
 cache.set(key,job)
 job.catch(()=>cache.delete(key))
 while(cache.size>CACHE_LIMIT)cache.delete(cache.keys().next().value!)
 return job
}

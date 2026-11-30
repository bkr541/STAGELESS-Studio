import {useEffect,useRef,useState} from 'react'
import type {CanvasMediaItem} from '../../ReactTypes'
import type {CanvasInlaySettings} from './InlaySettings'
// Small, static inspector-only coverage preview. Never published as performance
// output and never plays an extra video decoder/analysis clock.
export function InlayMaskPreview({item,settings:s}:{item:CanvasMediaItem|null;settings:CanvasInlaySettings}){
 const id=item?.id,url=item?.objectUrl,revision=item?.mediaRevision,type=item?.type
 const ref=useRef<HTMLCanvasElement>(null),[status,setStatus]=useState<string|null>(null)
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d',{willReadFrequently:true});if(!canvas||!ctx)return
  ctx.clearRect(0,0,canvas.width,canvas.height);setStatus(null)
  if(!url){setStatus('Choose media to preview its mask.');return}
  let canceled=false
  const drawable=type==='video'?document.createElement('video'):new Image()
  drawable.crossOrigin='anonymous'
  const draw=()=>{
   if(canceled)return
   try{
    const w='videoWidth'in drawable?drawable.videoWidth:drawable.naturalWidth,h='videoHeight'in drawable?drawable.videoHeight:drawable.naturalHeight
    if(!w||!h)return
    canvas.width=Math.max(1,Math.round(w*Math.min(256/w,144/h)));canvas.height=Math.max(1,Math.round(h*Math.min(256/w,144/h)))
    ctx.drawImage(drawable,0,0,canvas.width,canvas.height)
    const image=ctx.getImageData(0,0,canvas.width,canvas.height),data=image.data
    for(let i=0;i<data.length;i+=4){let m=1
     if(s.mask==='luminance'||s.mask==='inverted'){
      let l=(data[i]!*.2126+data[i+1]!*.7152+data[i+2]!*.0722)/255;if(s.mask==='inverted')l=1-l
      const t=s.softness===0?Number(l>=s.threshold):Math.max(0,Math.min(1,(l-s.threshold+s.softness)/(2*s.softness)));m=t*t*(3-2*t)
     }
     data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(data[i+3]!*m)
    }
    ctx.putImageData(image,0,0)
   }catch{setStatus('Mask preview unavailable for this source.')}
  }
  drawable.addEventListener('error',()=>{if(!canceled)setStatus('Mask preview unavailable for this source.')})
  drawable.addEventListener(type==='video'?'loadeddata':'load',draw)
  if('preload'in drawable){drawable.preload='auto';drawable.muted=true}
  drawable.src=url
  return()=>{canceled=true;if('pause'in drawable){drawable.pause();drawable.removeAttribute('src');drawable.load()}else drawable.src=''}
 },[id,url,revision,type,s.mask,s.threshold,s.softness])
 return <div className="rv-ctrl-group"><div className="rv-ctrl-row"><span className="rv-ctrl-label">Mask Preview</span></div><canvas ref={ref} width={256} height={144} aria-label="INLAY selected coverage mask preview" style={{maxWidth:'100%',display:'block',background:'#172126'}}/>{status&&<p className="rv-ctrl-description">{status}</p>}{item?.type==='video'&&<p className="rv-ctrl-description">First-frame mask preview. Performance uses live video coverage.</p>}</div>
}

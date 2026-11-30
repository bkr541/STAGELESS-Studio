import type {CanvasMediaItem} from '../../ReactTypes'

/** STRATA works on still media only for now: images and SVG. Video items in a pool are skipped, never shown untreated. */
export const isStrataStillMedia=(item:CanvasMediaItem)=>item.type!=='video'

/** The pool item for a four-bar block: the pool's playable stills in pool order, wrapping. Null when the pool holds no ready stills. */
export function resolveStrataPoolItem(ids:readonly string[],items:readonly CanvasMediaItem[],block:number){
 const available=ids.map(id=>items.find(item=>item.id===id&&item.objectUrl)).filter((item):item is CanvasMediaItem=>Boolean(item)&&isStrataStillMedia(item!))
 return available.length?available[Math.max(0,Math.floor(Number.isFinite(block)?block:0))%available.length]!:null
}

import type {CanvasMediaItem} from '../../ReactTypes'
import {isStrataStillMedia} from '../strata/StrataSource'

/** The pool item for a four-bar block: the pool's ready stills (images, SVG) in pool order, wrapping; video items are skipped. */
export function resolveErodePoolItem(ids:readonly string[],items:readonly CanvasMediaItem[],block:number){
 const available=ids.map(id=>items.find(item=>item.id===id&&item.objectUrl)).filter((item):item is CanvasMediaItem=>Boolean(item)&&isStrataStillMedia(item!))
 return available.length?available[Math.max(0,Math.floor(Number.isFinite(block)?block:0))%available.length]!:null
}

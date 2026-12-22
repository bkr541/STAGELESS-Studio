import type {CanvasMediaItem} from '../../ReactTypes'
import type {DirectWebGLSource} from '../CanvasDirectWebGLLayer'

/**
 * Library assets used by roles set to Asset. The shared Canvas layer provides one source (the active media), so INFINIFORM keeps its own
 * pool of media elements for the other roles: one element, and so one decoder, per asset id however many roles use it. Only ids are
 * persisted in settings; elements are created lazily from the library item's playback URL, reloaded when its URL or revision changes,
 * and released when the item disappears or the layer unmounts.
 */
interface Entry{key:string;element:HTMLImageElement|HTMLVideoElement}
export class InfiniFormAssetPool {
 private items=new Map<string,CanvasMediaItem>();private entries=new Map<string,Entry>();private disposed=false
 setItems(items:readonly CanvasMediaItem[]){
  if(this.disposed)return
  this.items=new Map(items.map(item=>[item.id,item]))
  for(const [id,entry] of this.entries){const item=this.items.get(id);if(!item||entry.key!==InfiniFormAssetPool.keyOf(item))this.release(id)}
 }
 private static keyOf(item:CanvasMediaItem){return `${item.type}:${item.mediaRevision??0}:${item.objectUrl}`}
 /** The item for an id, whether or not its element is created yet. */
 item(id:string){return this.items.get(id)??null}
 /** The element for an asset id (created on first use), or null when the library no longer has it or it cannot be used. */
 get(id:string):DirectWebGLSource|null{
  if(this.disposed)return null
  const existing=this.entries.get(id);if(existing)return existing.element
  const item=this.items.get(id);if(!item||!item.objectUrl)return null
  let element:HTMLImageElement|HTMLVideoElement
  if(item.type==='video'){
   const video=document.createElement('video');video.muted=true;video.loop=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous'
   video.src=item.objectUrl;void video.play().catch(()=>undefined);element=video
  }else{
   const image=new Image();image.crossOrigin='anonymous';image.decoding='async';image.src=item.objectUrl;element=image
  }
  this.entries.set(id,{key:InfiniFormAssetPool.keyOf(item),element});return element
 }
 /** Element ids currently held (for diagnostics and tests). */
 held(){return [...this.entries.keys()]}
 /** Releases elements for ids no role uses any more. */
 retain(ids:readonly string[]){const keep=new Set(ids);for(const id of [...this.entries.keys()])if(!keep.has(id))this.release(id)}
 private release(id:string){
  const entry=this.entries.get(id);if(!entry)return;this.entries.delete(id)
  if(entry.element instanceof HTMLVideoElement){entry.element.pause();entry.element.removeAttribute('src');entry.element.load()}
  else entry.element.removeAttribute('src')
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const id of [...this.entries.keys()])this.release(id);this.items.clear()}
}

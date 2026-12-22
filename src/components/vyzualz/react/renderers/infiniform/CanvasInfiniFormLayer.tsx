import {useEffect,useMemo} from 'react'
import type {CanvasMediaItem} from '../../ReactTypes'
import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {InfiniFormAssetPool} from './InfiniFormAssets'
import {InfiniFormPerformance} from './InfiniFormPerformance'
import {InfiniFormRenderer} from './InfiniFormRenderer'
import type {CanvasInfiniFormSettings} from './InfiniFormSettings'

/** `assetItems` are the library items roles set to Asset can use; the layer owns the pool of media elements created for them. */
export function CanvasInfiniFormLayer({assetItems,...props}:DirectWebGLLayerProps<CanvasInfiniFormSettings>&{assetItems:readonly CanvasMediaItem[]}){
 const pool=useMemo(()=>new InfiniFormAssetPool(),[])
 const adapter=useMemo(()=>({label:'InfiniForm',className:'rv-canvas-infiniform-layer',createRenderer:(canvas:HTMLCanvasElement)=>InfiniFormRenderer.create(canvas,pool),createController:()=>new InfiniFormPerformance()}),[pool])
 useEffect(()=>{pool.setItems(assetItems)},[pool,assetItems])
 useEffect(()=>()=>pool.dispose(),[pool])
 return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>
}

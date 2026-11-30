import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {InlayRenderer} from './InlayRenderer'
import {InlayPerformance} from './InlayPerformance'
import type {CanvasInlaySettings} from './InlaySettings'
const adapter={label:'Inlay',className:'rv-canvas-inlay-layer',createRenderer:InlayRenderer.create,createController:()=>new InlayPerformance()}
export function CanvasInlayLayer(props:DirectWebGLLayerProps<CanvasInlaySettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

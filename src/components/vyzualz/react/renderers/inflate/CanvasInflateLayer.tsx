import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {InflateRenderer} from './InflateRenderer'
import {InflatePerformance} from './InflatePerformance'
import type {CanvasInflateSettings} from './InflateSettings'
const adapter={label:'Inflate',className:'rv-canvas-inflate-layer',createRenderer:InflateRenderer.create,createController:()=>new InflatePerformance()}
export function CanvasInflateLayer(props:DirectWebGLLayerProps<CanvasInflateSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

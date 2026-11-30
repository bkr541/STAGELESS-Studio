import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {ContourRenderer} from './ContourRenderer'
import {ContourPerformance} from './ContourPerformance'
import type {CanvasContourSettings} from './ContourSettings'
const adapter={label:'Contour',className:'rv-canvas-contour-layer',createRenderer:ContourRenderer.create,createController:()=>new ContourPerformance()}
export function CanvasContourLayer(props:DirectWebGLLayerProps<CanvasContourSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

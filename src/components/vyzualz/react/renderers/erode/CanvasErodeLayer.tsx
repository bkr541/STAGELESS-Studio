import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {ErodePerformance} from './ErodePerformance'
import {ErodeRenderer} from './ErodeRenderer'
import type {CanvasErodeSettings} from './ErodeSettings'
const adapter={label:'Erode',className:'rv-canvas-erode-layer',createRenderer:ErodeRenderer.create,createController:()=>new ErodePerformance()}
export function CanvasErodeLayer(props:DirectWebGLLayerProps<CanvasErodeSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

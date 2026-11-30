import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {MembraneRenderer} from './MembraneRenderer'
import {MembranePerformance} from './MembranePerformance'
import type {CanvasMembraneSettings} from './MembraneSettings'
const adapter={label:'Membrane',className:'rv-canvas-membrane-layer',createRenderer:MembraneRenderer.create,createController:()=>new MembranePerformance()}
export function CanvasMembraneLayer(props:DirectWebGLLayerProps<CanvasMembraneSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

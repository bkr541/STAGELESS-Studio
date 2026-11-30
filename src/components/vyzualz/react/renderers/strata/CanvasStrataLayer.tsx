import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {StrataPerformance} from './StrataPerformance'
import {StrataRenderer} from './StrataRenderer'
import type {CanvasStrataSettings} from './StrataSettings'
const adapter={label:'Strata',className:'rv-canvas-strata-layer',createRenderer:StrataRenderer.create,createController:()=>new StrataPerformance()}
export function CanvasStrataLayer(props:DirectWebGLLayerProps<CanvasStrataSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

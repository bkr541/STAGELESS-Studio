import {CanvasDirectWebGLLayer,type DirectWebGLLayerProps} from '../CanvasDirectWebGLLayer'
import {RiftPerformance} from './RiftPerformance'
import {RiftRenderer} from './RiftRenderer'
import type {CanvasRiftSettings} from './RiftSettings'
const adapter={label:'Rift',className:'rv-canvas-rift-layer',createRenderer:RiftRenderer.create,createController:()=>new RiftPerformance()}
export function CanvasRiftLayer(props:DirectWebGLLayerProps<CanvasRiftSettings>){return <CanvasDirectWebGLLayer {...props} adapter={adapter}/>}

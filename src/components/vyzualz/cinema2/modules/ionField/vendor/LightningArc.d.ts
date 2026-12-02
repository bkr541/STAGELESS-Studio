import type * as T from 'three'
export interface ArcOptions {nodes?:{position:T.Vector3;active?:boolean}[];chainCount?:number;chainMaxLen?:number;chainHops?:number;gapMin?:number;gapMax?:number;crackle?:number;radius?:number;glow?:number;colorCore?:number;colorEdgeA?:number;colorEdgeB?:number;blendMode?:string;seed?:number;maxIterations?:number;maxSubrayRecursion?:number;ramification?:number;roughness?:number;straightness?:number}
export class LightningArc {
 constructor(scene:T.Object3D,options?:ArcOptions)
 group:T.Group;material:T.ShaderMaterial
 _bolts:{mesh:T.Mesh;strike:T.BufferGeometry;srcIdx:number;dstIdx:number}[]
 update(time:number):void
 setNodes(nodes:{position:T.Vector3;active?:boolean}[]):void
 setOption(key:string,value:unknown):void
 setVisible(value:boolean):void
 dispose():void
}

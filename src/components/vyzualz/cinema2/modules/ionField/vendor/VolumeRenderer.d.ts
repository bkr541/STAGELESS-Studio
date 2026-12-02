import type * as T from 'three'
export default class VolumeRenderer extends T.Mesh<T.PlaneGeometry,T.ShaderMaterial> {
 constructor()
 uniforms:Record<string,T.IUniform>
 updateMaterial(options:Record<string,unknown>):void
}

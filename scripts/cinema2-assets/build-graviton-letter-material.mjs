#!/usr/bin/env node
/** GRAVITON letter surface: the three maps of the supplied "Metal vent" GLB, cropped to a clean band. The model's geometry is not used. */
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
const source=process.argv[2]
if(!source)throw Error('Usage: node scripts/cinema2-assets/build-graviton-letter-material.mjs /path/to/metal_vent.glb')
const glb=readFileSync(source),jsonLength=glb.readUInt32LE(12),json=JSON.parse(glb.subarray(20,20+jsonLength).toString('utf8'))
const material=json.materials[0],pbr=material.pbrMetallicRoughness
const image=texture=>{const view=json.bufferViews[json.images[json.textures[texture.index].source].bufferView],start=28+jsonLength+(view.byteOffset??0);return glb.subarray(start,start+view.byteLength)}
// The maps are the vent's UV layout. This lower band is unbroken mottled metal, clear of the ring and edge padding.
const crop={left:150,top:750,width:768,height:256}
const output='public/cinema2/materials/graviton',hash=data=>createHash('sha256').update(data).digest('hex')
const maps=[]
for(const [role,texture] of [['base',pbr.baseColorTexture],['metal-rough',pbr.metallicRoughnessTexture],['normal',material.normalTexture]]){
  const file=`${output}/letter-${role}.webp`
  await sharp(image(texture)).extract(crop).removeAlpha().webp({lossless:true}).toFile(file)
  maps.push({role,width:crop.width,height:crop.height,sha256:hash(readFileSync(file))})
}
const {author,license,source:url,title}=json.asset.extras
writeFileSync(`${output}/letter-provenance.json`,JSON.stringify({title,author,license,source:url,sha256:hash(glb),originalResolution:1024,crop,maps},null,2)+'\n')

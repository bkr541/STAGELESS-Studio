"""Inspect and convert the actual supplied ribbed-rock Blender datablock.
2048px is the balanced real-time tier: the packed 16K originals exceed Studio's image/GPU budgets.
Originals remain untouched in the supplied .blend; all evidence stays in artifacts/.
"""
import argparse, hashlib, json
from pathlib import Path
import bpy
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--output',default='artifacts/ribbed-rock/baked');a=p.parse_args()
source=Path(a.source).resolve();out=Path(a.output).resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(source),link=False) as (src,dst):
 if 'Gray Diagonal Ribbed Rock' not in src.materials: raise RuntimeError('Expected source material is missing')
 dst.materials=['Gray Diagonal Ribbed Rock']
original=dst.materials[0]
manifest={'sourceFile':source.name,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'material':original.name,'blender':bpy.app.version_string,'nodes':len(original.node_tree.nodes),'links':len(original.node_tree.links),'tier':{'name':'balanced','size':2048,'reason':'Source 16K maps exceed the runtime 8192px image limit and decoded texture budgets.'},'images':[{'name':i.name,'size':list(i.size),'colorSpace':i.colorspace_settings.name,'sha256':hashlib.sha256(i.packed_file.data).hexdigest()} for i in bpy.data.images],'displacement':{'scale':original.node_tree.nodes['Physical height displacement'].inputs['Scale'].default_value,'midlevel':original.node_tree.nodes['Physical height displacement'].inputs['Midlevel'].default_value},'license':'User supplied material. Author and redistribution license not supplied.'}
bpy.ops.mesh.primitive_plane_add(size=1);plane=bpy.context.object
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=1;scene.render.bake.margin=0
maps={}
for channel,node_name in [('color','AO multiply'),('normal','normal'),('roughness','roughness'),('height','height')]:
 m=original.copy();plane.data.materials.clear();plane.data.materials.append(m)
 tree=m.node_tree;output=tree.nodes['Output']
 for link in list(output.inputs['Surface'].links)+list(output.inputs['Displacement'].links):tree.links.remove(link)
 emit=tree.nodes.new('ShaderNodeEmission');tree.links.new(tree.nodes[node_name].outputs['Color'],emit.inputs['Color']);tree.links.new(emit.outputs[0],output.inputs['Surface'])
 image=bpy.data.images.new('Ribbed Rock '+channel,width=2048,height=2048,alpha=False);image.colorspace_settings.name='sRGB' if channel=='color' else 'Non-Color'
 target=tree.nodes.new('ShaderNodeTexImage');target.image=image;tree.nodes.active=target
 bpy.ops.object.bake(type='EMIT')
 file=out/('gray-diagonal-ribbed-rock'+('' if channel=='color' else '-'+channel)+'.png');image.filepath_raw=str(file);image.file_format='PNG';image.save();maps[channel]=image
 print('BAKED',channel,flush=True)
(out/'source-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
# A dense 1m patch tests physical height, normals and color against the unchanged source.
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=256,y_subdivisions=256,size=1);patch=bpy.context.object;patch.data.materials.append(original)
scene.render.resolution_x=scene.render.resolution_y=640;scene.render.resolution_percentage=100;scene.cycles.samples=16;scene.cycles.use_denoising=True
scene.view_settings.view_transform='Standard';scene.view_settings.look='None'
world=bpy.data.worlds.new('Comparison world');world.use_nodes=True;world.node_tree.nodes['Background'].inputs['Color'].default_value=(.12,.12,.12,1);world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5;scene.world=world
camera=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera'));scene.collection.objects.link(camera);camera.location=(.7,-.9,1);camera.rotation_euler=(-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=1.4;scene.camera=camera
lights=[]
for name,pos,power in [('Key',(-1,-1,2),60),('Fill',(1,.5,1),25)]:
 l=bpy.data.objects.new(name,bpy.data.lights.new(name,'AREA'));scene.collection.objects.link(l);l.location=pos;l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler();l.data.energy=power;l.data.size=1;lights.append(l)
for label,position in [('oblique',(.7,-.9,1)),('grazing',(.2,-1.4,.4))]:
 camera.location=position;camera.rotation_euler=(-camera.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=str(out/('blender-'+label+'.png'));bpy.ops.render.render(write_still=True)
patch.data.materials.clear()
bpy.ops.object.select_all(action='DESELECT');patch.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'reference-patch.glb'),export_format='GLB',use_selection=True,export_apply=False)
print('RIBBED_ROCK_COMPLETE',flush=True)

"""Bake the supplied reflection-noise/HSV graph into a bounded linear RGB 3D LUT atlas."""
import argparse
from pathlib import Path
import bpy
p=argparse.ArgumentParser(); p.add_argument('--material',required=True); p.add_argument('--output',required=True); a=p.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(Path(a.material).resolve()),link=False) as (src,dst): dst.materials=['Procedural Fake Diamond']
m=dst.materials[0].copy(); nodes=m.node_tree.nodes; links=m.node_tree.links
output=nodes.get('Material Output')
for link in list(output.inputs['Surface'].links): links.remove(link)
attr=nodes.new('ShaderNodeAttribute'); attr.attribute_name='LutCoordinate'
links.new(attr.outputs['Vector'],nodes['Mapping.002'].inputs['Vector'])
scale=nodes.new('ShaderNodeVectorMath'); scale.operation='SCALE'; scale.inputs['Scale'].default_value=.5
links.new(nodes['Hue/Saturation/Value'].outputs['Color'],scale.inputs[0])
emission=nodes.new('ShaderNodeEmission'); links.new(scale.outputs['Vector'],emission.inputs['Color']); links.new(emission.outputs[0],output.inputs['Surface'])
N=64; tiles=8
verts=[]; faces=[]; uvs=[]; coords=[]
for z in range(N):
    tx=z%tiles; ty=z//tiles; start=len(verts)
    for x,y in [(0,0),(1,0),(1,1),(0,1)]:
        u=(tx+x)/tiles; v=(ty+y)/tiles
        verts.append((u,v,0)); uvs.append((u,v))
        coords.append((((x*N-.5)/(N-1))*2-1,((y*N-.5)/(N-1))*2-1,z/(N-1)*2-1))
    faces.append(tuple(range(start,start+4)))
mesh=bpy.data.meshes.new('LUT atlas'); mesh.from_pydata(verts,[],faces); mesh.update()
uv=mesh.uv_layers.new(name='UVMap'); vector=mesh.attributes.new('LutCoordinate','FLOAT_VECTOR','CORNER')
for loop in mesh.loops:
    uv.data[loop.index].uv=uvs[loop.vertex_index]; vector.data[loop.index].vector=coords[loop.vertex_index]
obj=bpy.data.objects.new('LUT atlas',mesh); bpy.context.scene.collection.objects.link(obj); obj.data.materials.append(m)
bpy.context.view_layer.objects.active=obj; obj.select_set(True)
image=bpy.data.images.new('Reflection noise RGB divided by 2',width=N*tiles,height=N*tiles,alpha=False)
image.colorspace_settings.name='Non-Color'
tex=nodes.new('ShaderNodeTexImage'); tex.image=image; nodes.active=tex
scene=bpy.context.scene; scene.render.engine='CYCLES'; scene.cycles.samples=1; scene.render.bake.margin=0
bpy.ops.object.bake(type='EMIT')
image.filepath_raw=str(Path(a.output).resolve()); image.file_format='PNG'; image.save()
print('LUT_COMPLETE',flush=True)

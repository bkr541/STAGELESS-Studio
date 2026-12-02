"""Bake the user-supplied Alien_stone.blend into reusable PBR maps.
Usage: python build-alien-stone.py --source /path/Alien_stone.blend
Requires bpy. Source remains unchanged; temporary evidence belongs in artifacts/.
"""
import argparse
import hashlib
import json
from pathlib import Path
import bpy

parser = argparse.ArgumentParser()
parser.add_argument('--source', required=True)
parser.add_argument('--output', default='artifacts/alien-stone/baked')
args = parser.parse_args()
source = Path(args.source).resolve()
out = Path(args.output).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(source), link=False) as (available, appended):
    if 'Alien stone' not in available.materials:
        raise RuntimeError('Supplied file does not contain Alien stone')
    appended.materials = ['Alien stone']
original = appended.materials[0]
for node in original.node_tree.nodes:
    if node.type == 'TEX_IMAGE' and (not node.image or not node.image.packed_file):
        raise RuntimeError('Every source image must be packed; missing dependency at ' + node.name)
manifest = {'sourceFile': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
            'material': original.name, 'blender': bpy.app.version_string,
            'nodes': len(original.node_tree.nodes), 'links': len(original.node_tree.links),
            'packedImages': [{'name': i.name, 'sha256': hashlib.sha256(i.packed_file.data).hexdigest(),
                              'size': list(i.size), 'colorSpace': i.colorspace_settings.name} for i in bpy.data.images],
            'mappingScale': [1.5, 1.5, 1.5], 'ior': 1.4500000476837158,
            'limits': ['Subsurface and translucent shader mixing approximated by surface color.',
                       'Displacement represented in normal detail; no geometry or silhouette displacement.',
                       'Generated-coordinate noise sampled on a unit surface; no volume-space procedural evaluation.',
                       'Specular IOR-level map approximated by standard dielectric reflection.'],
            'license': 'User-supplied evaluation material; author and redistribution license not provided.'}
# Append keeps the source graph intact. All baking changes happen on independent copies.
bpy.ops.mesh.primitive_plane_add(size=1)
plane = bpy.context.object
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4
scene.render.bake.margin = 0
scene.render.bake.use_clear = True
baked = {}
for channel in ['color', 'normal', 'roughness', 'emissive']:
    material = original.copy()
    # A reusable normal map cannot move arbitrary destination vertices.
    material.displacement_method = 'BUMP'
    plane.data.materials.clear()
    plane.data.materials.append(material)
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    bsdf = nodes['Principled BSDF']
    output = nodes['Material Output']
    image = bpy.data.images.new('Alien Stone ' + channel, width=2048, height=2048, alpha=False)
    image.colorspace_settings.name = 'sRGB' if channel in ['color', 'emissive'] else 'Non-Color'
    if channel != 'normal':
        for link in list(output.inputs['Surface'].links): links.remove(link)
        emit = nodes.new('ShaderNodeEmission')
        if channel == 'color':
            # Weighted surface-color approximation of the actual translucent/Principled mix.
            mix = nodes.new('ShaderNodeMixRGB')
            links.new(nodes['Image Texture.002'].outputs['Color'], mix.inputs[0])
            links.new(nodes['Image Texture'].outputs['Color'], mix.inputs[1])
            links.new(nodes['Color Ramp.001'].outputs['Color'], mix.inputs[2])
            links.new(mix.outputs['Color'], emit.inputs['Color'])
        elif channel == 'roughness':
            links.new(nodes['Invert Color.001'].outputs['Color'], emit.inputs['Color'])
        else:
            # The source emission is multiplied by its height-image strength and shader mix weight.
            multiply = nodes.new('ShaderNodeMixRGB'); multiply.blend_type = 'MULTIPLY'; multiply.inputs[0].default_value = 1
            links.new(nodes['Image Texture'].outputs['Color'], multiply.inputs[1])
            links.new(nodes['Image Texture.004'].outputs['Color'], multiply.inputs[2])
            weight = nodes.new('ShaderNodeMixRGB'); weight.blend_type = 'MULTIPLY'; weight.inputs[0].default_value = 1
            links.new(multiply.outputs[0], weight.inputs[1])
            links.new(nodes['Image Texture.002'].outputs['Color'], weight.inputs[2])
            links.new(weight.outputs[0], emit.inputs['Color'])
        links.new(emit.outputs[0], output.inputs['Surface'])
    target = nodes.new('ShaderNodeTexImage'); target.image = image; nodes.active = target
    bpy.ops.object.bake(type='NORMAL' if channel == 'normal' else 'EMIT', normal_space='TANGENT')
    file = out / ('alien-stone' + ('' if channel == 'color' else '-' + channel) + '.png')
    image.filepath_raw = str(file); image.file_format = 'PNG'; image.save()
    baked[channel] = image
    print('BAKED', channel, flush=True)
(out/'source-manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
# Reference and converted samples share geometry, camera and illumination.
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)
sphere = bpy.context.object
for face in sphere.data.polygons: face.use_smooth = True
sphere.data.materials.append(original)
world = bpy.data.worlds.new('Alien Stone review world'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.15,.15,.15,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .5
scene.world = world
from mathutils import Vector
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); scene.collection.objects.link(cam)
cam.location = (2.6,-3.5,2); cam.rotation_euler = (-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.7; scene.camera = cam
for name, position, power in [('Key',(-2,-3,4),700),('Fill',(3,1,2),400)]:
    light = bpy.data.objects.new(name,bpy.data.lights.new(name,'AREA')); scene.collection.objects.link(light)
    light.location = position; light.rotation_euler = (-light.location).to_track_quat('-Z','Y').to_euler(); light.data.energy = power; light.data.size = 3
scene.render.resolution_x = scene.render.resolution_y = 640; scene.render.resolution_percentage = 100
scene.cycles.samples = 24; scene.cycles.use_denoising = True
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
scene.render.filepath = str(out/'blender-source-reference.png'); bpy.ops.render.render(write_still=True)
runtime = bpy.data.materials.new('Alien Stone baked'); runtime.use_nodes = True
bsdf = runtime.node_tree.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 1; bsdf.inputs['IOR'].default_value = 1.45; bsdf.inputs['Emission Strength'].default_value = 1
for channel, socket in [('color','Base Color'),('roughness','Roughness'),('emissive','Emission Color'),('normal','Normal')]:
    tex = runtime.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = baked[channel]
    if channel == 'normal':
        normal = runtime.node_tree.nodes.new('ShaderNodeNormalMap'); runtime.node_tree.links.new(tex.outputs['Color'], normal.inputs['Color']); runtime.node_tree.links.new(normal.outputs['Normal'],bsdf.inputs[socket])
    else: runtime.node_tree.links.new(tex.outputs['Color'], bsdf.inputs[socket])
sphere.data.materials[0] = runtime
scene.render.filepath = str(out/'blender-baked-reference.png'); bpy.ops.render.render(write_still=True)
print('ALIEN_STONE_COMPLETE', flush=True)

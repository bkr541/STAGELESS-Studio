"""Evaluate the supplied Blender material on an independently copied private logo.
Run with Blender's Python (bpy), --model, --material and --output. Outputs stay local.
The source material is appended unchanged; bake-only graphs are separate copies.
"""
import argparse
import hashlib
import json
from pathlib import Path
import bpy
from mathutils import Vector

p = argparse.ArgumentParser()
p.add_argument('--model', required=True)
p.add_argument('--material', required=True)
p.add_argument('--output', required=True)
p.add_argument('--skip-reference', action='store_true', help='Reuse existing references when changing only conversion')
a = p.parse_args()
out = Path(a.output).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(a.model).resolve()))
originals = list(bpy.context.scene.objects)
original_collection = bpy.data.collections.new('Original — preserved')
bpy.context.scene.collection.children.link(original_collection)
duplicate_collection = bpy.data.collections.new('Procedural Fake Diamond — evaluation')
bpy.context.scene.collection.children.link(duplicate_collection)
for obj in originals:
    for collection in list(obj.users_collection): collection.objects.unlink(obj)
    original_collection.objects.link(obj)
clones = {}
for obj in originals:
    clone = obj.copy()
    if obj.data: clone.data = obj.data.copy()
    if obj.animation_data and obj.animation_data.action:
        clone.animation_data.action = obj.animation_data.action.copy()
    clone.name = obj.name + ' — Fake Diamond'
    duplicate_collection.objects.link(clone)
    clones[obj] = clone
for obj, clone in clones.items():
    if obj.parent: clone.parent = clones[obj.parent]
with bpy.data.libraries.load(str(Path(a.material).resolve()), link=False) as (available, appended):
    if 'Procedural Fake Diamond' not in available.materials:
        raise RuntimeError('Expected supplied Procedural Fake Diamond material is missing')
    appended.materials = ['Procedural Fake Diamond']
material = appended.materials[0]
meshes = [obj for obj in clones.values() if obj.type == 'MESH']
for obj in meshes:
    obj.data.materials.clear()
    obj.data.materials.append(material)
    for polygon in obj.data.polygons: polygon.material_index = 0
original_collection.hide_render = True
original_collection.hide_viewport = True
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 960
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('Evaluation world')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.12,.12,.12,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .5
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
bpy.context.view_layer.update()
corners = [obj.matrix_world @ Vector(c) for obj in meshes for c in obj.bound_box]
lo = Vector([min(c[k] for c in corners) for k in range(3)])
hi = Vector([max(c[k] for c in corners) for k in range(3)])
center = (lo+hi)/2
extent = max(hi-lo)
def aim(obj): obj.rotation_euler = (center-obj.location).to_track_quat('-Z','Y').to_euler()
cam = bpy.data.objects.new('Reference Camera',bpy.data.cameras.new('Reference Camera'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = extent * 1.35
lights = []
for name, offset, energy, size in [('Key',(-.4,-.65,.8),1800,4),('Fill',(.6,-.2,.2),1200,3),('Rim',(0,.4,.8),2200,3)]:
    light = bpy.data.objects.new(name,bpy.data.lights.new(name,'AREA'))
    scene.collection.objects.link(light)
    light.location = center+Vector(offset)*extent
    light.data.energy = energy
    light.data.shape = 'DISK'
    light.data.size = size
    aim(light)
    lights.append(light)
cam.location = center+Vector((0,-1.6,.08))*extent
# Source reference is saved before any UV/baking work; the appended graph is untouched.
aim(cam)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'DVYDRM Logo Procedural Fake Diamond.blend'))
report = {'sourceModelSha256':hashlib.sha256(Path(a.model).read_bytes()).hexdigest(),
          'sourceMaterialSha256':hashlib.sha256(Path(a.material).read_bytes()).hexdigest(),
          'blender':bpy.app.version_string,'material':material.name,
          'nodes':len(material.node_tree.nodes),'links':len(material.node_tree.links),
          'bounds':[list(lo),list(hi)],'meshes':[], 'referenceViews':[]}
for name, offset, colored in [('front-neutral',(0,-1.6,.08),False),('oblique-neutral',(.8,-1.6,.45),False),('oblique-colored',(-.7,-1.6,.25),True)]:
    cam.location = center+Vector(offset)*extent
    aim(cam)
    for i, light in enumerate(lights): light.data.color = [(1,.23,.06),(.08,.32,1),(.4,1,.7)][i] if colored else (1,1,1)
    scene.render.filepath = str(out/f'blender-{name}.png')
    if not a.skip_reference: bpy.ops.render.render(write_still=True)
    report['referenceViews'].append({'name':name,'camera':list(cam.location),'rotation':list(cam.rotation_euler),'orthoScale':cam.data.ortho_scale})
# Bake onto a new, non-overlapping UV set, preserving original vertex/index topology and UV0.
scene.cycles.samples = 1
scene.render.bake.margin = 8
scene.render.bake.use_clear = True
for obj in meshes:
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    uv = obj.data.uv_layers.new(name='FakeDiamondBake')
    obj.data.uv_layers.active = uv
    uv.active_render = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.151917, island_margin=.015)
    bpy.ops.object.mode_set(mode='OBJECT')
    bake = material.copy()
    # Keep the supplied tangent-space graph evaluated in the model's original UV basis.
    bake.node_tree.nodes['Normal Map.001'].uv_map = obj.data.uv_layers[0].name
    obj.data.materials[0] = bake
    image = bpy.data.images.new(obj.name+' normal',width=2048,height=2048,alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    target = bake.node_tree.nodes.new('ShaderNodeTexImage')
    target.image = image
    bake.node_tree.nodes.active = target
    bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT')
    image.filepath_raw = str(out/(obj.name.split(' — ')[0]+'-normal.png'))
    image.file_format = 'PNG'
    image.save()
    # Retain exact source scalar PBR properties; LUT-driven sheen is restored by Cinema's hook.
    runtime = bpy.data.materials.new(obj.name+' runtime')
    runtime.use_nodes = True
    nodes = runtime.node_tree.nodes
    bsdf = nodes.get('Principled BSDF')
    source_bsdf = material.node_tree.nodes.get('Principled BSDF')
    for key in ['Base Color','Metallic','Roughness','IOR','Coat Weight','Coat Roughness','Coat IOR','Sheen Weight','Sheen Roughness','Transmission Weight']:
        bsdf.inputs[key].default_value = source_bsdf.inputs[key].default_value
    tex = nodes.new('ShaderNodeTexImage'); tex.image = image
    coords = nodes.new('ShaderNodeUVMap'); coords.uv_map = uv.name
    normal = nodes.new('ShaderNodeNormalMap'); normal.uv_map = uv.name
    runtime.node_tree.links.new(coords.outputs['UV'],tex.inputs['Vector'])
    runtime.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color'])
    runtime.node_tree.links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
    obj.data.materials[0] = runtime
    report['meshes'].append({'name':obj.name,'vertices':len(obj.data.vertices),'triangles':len(obj.data.polygons),'normalMap':Path(image.filepath_raw).name})
# Export duplicate only. No decimation, transform application or mesh modifiers.
bpy.ops.object.select_all(action='DESELECT')
for obj in clones.values(): obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'evaluation-base.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=True,export_apply=False)
(out/'conversion-report.json').write_text(json.dumps(report,indent=2))
print('EVALUATION_BASE_COMPLETE',flush=True)

"""Bake the CC0 "Lava metal" procedural material (BlenderKit, by Pikademia) into seamless PBR maps.
Usage: python -I build-lava-metal.py --source /path/Lava_metal.blend
Requires bpy. The source is read with scripts disabled and left unchanged; baked evidence belongs in artifacts/.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import bpy
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument('--source', required=True)
parser.add_argument('--output', default='artifacts/lava-metal/baked')
parser.add_argument('--size', type=int, default=1024)
args = parser.parse_args()
source = Path(args.source).resolve()
out = Path(args.output).resolve()
out.mkdir(parents=True, exist_ok=True)
SIZE, SPAN = args.size, 2.0  # one tile covers two object units, the width of the source's preview sphere

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.use_scripts_auto_execute = False
with bpy.data.libraries.load(str(source), link=False) as (available, appended):
    appended.materials = ['Lava metal']
original = appended.materials[0]
bpy.ops.mesh.primitive_plane_add(size=SPAN)
plane = bpy.context.object
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.render.bake.margin = 0


def seamless(tree, noise, span):
    """Wraps a noise lookup round a flat torus in 4D, so the baked tile repeats without a seam at the same feature size."""
    nodes, links = tree.nodes, tree.links
    uv = nodes.new('ShaderNodeTexCoord')
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(uv.outputs['UV'], split.inputs[0])

    def wave(axis, operation):
        angle = nodes.new('ShaderNodeMath'); angle.operation = 'MULTIPLY'; angle.inputs[1].default_value = math.tau
        links.new(split.outputs[axis], angle.inputs[0])
        trig = nodes.new('ShaderNodeMath'); trig.operation = operation
        links.new(angle.outputs[0], trig.inputs[0])
        scale = nodes.new('ShaderNodeMath'); scale.operation = 'MULTIPLY'; scale.inputs[1].default_value = span / math.tau
        links.new(trig.outputs[0], scale.inputs[0])
        return scale.outputs[0]

    combine = nodes.new('ShaderNodeCombineXYZ')
    links.new(wave('X', 'COSINE'), combine.inputs['X'])
    links.new(wave('X', 'SINE'), combine.inputs['Y'])
    links.new(wave('Y', 'COSINE'), combine.inputs['Z'])
    noise.noise_dimensions = '4D'
    for link in list(noise.inputs['Vector'].links): links.remove(link)
    links.new(combine.outputs[0], noise.inputs['Vector'])
    links.new(wave('Y', 'SINE'), noise.inputs['W'])


def prepared():
    material = original.copy()
    tree = material.node_tree
    seamless(tree, tree.nodes['Noise Texture'], SPAN)       # object coordinates
    seamless(tree, tree.nodes['Noise Texture.002'], 1.0)    # generated coordinates: 0..1 across the same width
    plane.data.materials.clear()
    plane.data.materials.append(material)
    return tree


def bake(channel):
    tree = prepared()
    nodes, links = tree.nodes, tree.links
    bsdf, output = nodes['Principled BSDF'], nodes['Material Output']
    image = bpy.data.images.new(channel, width=SIZE, height=SIZE, alpha=False, float_buffer=True)
    # Set before baking: the view transform is skipped for data images, and changing it afterwards clears the pixels.
    image.colorspace_settings.name = 'Linear Rec.709' if channel == 'emissive' else 'Non-Color'
    if channel != 'normal':
        emit = nodes.new('ShaderNodeEmission')
        socket = {'color': 'Base Color', 'roughness': 'Roughness', 'metallic': 'Metallic', 'emissive': 'Emission Color'}[channel]
        links.new(bsdf.inputs[socket].links[0].from_socket, emit.inputs['Color'])
        if channel == 'emissive': emit.inputs['Strength'].default_value = bsdf.inputs['Emission Strength'].default_value
        links.new(emit.outputs[0], output.inputs['Surface'])
    target = nodes.new('ShaderNodeTexImage'); target.image = image
    nodes.active = target
    for node in nodes: node.select = node == target
    plane.select_set(True); bpy.context.view_layer.objects.active = plane
    bpy.ops.object.bake(type='NORMAL' if channel == 'normal' else 'EMIT')
    return image


def pixels(image):
    data = np.empty(SIZE * SIZE * 4, dtype=np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(SIZE, SIZE, 4)


def save(name, rgb):
    image = bpy.data.images.new(name, width=SIZE, height=SIZE, alpha=False)
    image.colorspace_settings.name = 'Non-Color'  # the values are already encoded
    rgba = np.ones((SIZE, SIZE, 4), dtype=np.float32); rgba[..., :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(out / f'{name}.png'); image.file_format = 'PNG'; image.save()


def srgb(linear):
    linear = np.clip(linear, 0, 1)
    return np.where(linear <= .0031308, linear * 12.92, 1.055 * np.power(linear, 1 / 2.4) - .055)


save('lava-metal', srgb(pixels(bake('color'))[..., :3]))
save('lava-metal-normal', pixels(bake('normal'))[..., :3])
# glTF packing: roughness in green, metalness in blue.
orm = np.ones((SIZE, SIZE, 3), dtype=np.float32)
orm[..., 1] = pixels(bake('roughness'))[..., 0]
orm[..., 2] = pixels(bake('metallic'))[..., 0]
save('lava-metal-roughness', orm)
# The source glows at strength 173; record it as Blender's AgX view shows it, because the editor has no tone mapping.
glow = bake('emissive')
scene.view_settings.view_transform = 'AgX'
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGB'
raw = pixels(glow)[..., :3].max(axis=2)
glow.save_render(str(out / 'lava-metal-emissive.png'), scene=scene)
shown = bpy.data.images.load(str(out / 'lava-metal-emissive.png')); shown.colorspace_settings.name = 'Non-Color'
displayed = pixels(shown)[..., :3] * (raw > .01)[..., None]  # AgX lifts pure black slightly; unlit rock must stay unlit
save('lava-metal-emissive', displayed)

manifest = {
    'sourceFile': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'material': original.name, 'blender': bpy.app.version_string,
    'source': 'BlenderKit asset "Lava metal" by Pikademia', 'license': 'CC0 (as listed by BlenderKit on 2026-12-07)',
    'glowCoverage': round(float((raw > .01).mean()), 4),
    'limits': ['Procedural noise is resampled in four dimensions to tile, so the exact pattern differs from the source.',
               'Emission strength 173 is baked to display range with the AgX view; it does not light other surfaces.',
               'Bump detail is a normal map; the model shape stays unchanged.',
               'Specular IOR Level 0.18 is approximated by standard dielectric reflection.'],
}
(out / 'source-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print('@@', json.dumps({'glowCoverage': manifest['glowCoverage']}))

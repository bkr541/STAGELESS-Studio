#!/usr/bin/env python3
"""Recover packed image bytes from the supplied Blender 5 material, without executing it.
Usage: python3 scripts/cinema2-assets/extract-graviton-material.py input.blend output-folder
Requires zstd CLI for compressed .blend files; output is optional regeneration evidence.
"""
import pathlib
import re
import struct
import subprocess
import sys

source, destination = map(pathlib.Path, sys.argv[1:3])
raw = source.read_bytes()
if not raw.startswith(b'BLENDER'):
    raw = subprocess.check_output(['zstd', '-d', '-c', str(source)])
if not raw.startswith(b'BLENDER17-01v0500'):
    raise ValueError('Expected the supplied Blender 5 little-endian 64-bit file')
blocks = []
offset = 17
while offset + 32 <= len(raw):
    code, dna, address, size, count = struct.unpack_from('<4sIQQQ', raw, offset)
    offset += 32
    blocks.append((code, address, dna, raw[offset:offset + size]))
    offset += size
    if code == b'ENDB':
        break
dna = next(data for code, _, _, data in blocks if code == b'DNA1')
offset = 8

def uint():
    global offset
    result = struct.unpack_from('<I', dna, offset)[0]
    offset += 4
    return result

def strings(count):
    global offset
    result = []
    for _ in range(count):
        end = dna.index(b'\0', offset)
        result.append(dna[offset:end].decode())
        offset = end + 1
    offset = (offset + 3) // 4 * 4
    return result

names = strings(uint())
assert dna[offset:offset + 4] == b'TYPE'
offset += 4
types = strings(uint())
assert dna[offset:offset + 4] == b'TLEN'
offset += 4
lengths = struct.unpack_from('<' + 'H' * len(types), dna, offset)
offset = (offset + len(types) * 2 + 3) // 4 * 4
assert dna[offset:offset + 4] == b'STRC'
offset += 4
structures = []
for _ in range(uint()):
    type_index, count = struct.unpack_from('<HH', dna, offset)
    offset += 4
    fields, cursor = {}, 0
    for _ in range(count):
        field_type, field_name = struct.unpack_from('<HH', dna, offset)
        offset += 4
        name = names[field_name]
        size = 8 if '*' in name else lengths[field_type]
        for dimension in re.findall(r'\[(\d+)\]', name):
            size *= int(dimension)
        fields[name] = (cursor, size)
        cursor += size
    structures.append((types[type_index], fields))
by_address = {address: (structures[index], data) for _, address, index, data in blocks}

def field(address, name):
    (_, fields), data = by_address[address]
    start, size = fields[name]
    return data[start:start + size]

def pointer(address, name):
    return int.from_bytes(field(address, name), 'little')

destination.mkdir(parents=True, exist_ok=True)
roles = {'Base Color': 'base', 'Metallic': 'metallic', 'Roughness': 'roughness', 'Normal': 'normal'}
found = set()
for address, ((type_name, fields), data) in by_address.items():
    if type_name != 'bNode':
        continue
    label = field(address, 'label[64]').split(b'\0')[0].decode()
    if label not in roles or field(address, 'idname[64]').split(b'\0')[0] != b'ShaderNodeTexImage':
        continue
    image = pointer(address, '*id')
    packed = pointer(image, '*packedfile')
    payload = by_address[pointer(packed, '*data')][1][:pointer(packed, 'size')]
    (destination / f'silver-{roles[label]}.png').write_bytes(payload)
    found.add(label)
if found != set(roles):
    raise ValueError(f'Missing packed material maps: {set(roles) - found}')
print('Recovered original Base Color, Metallic, Roughness and Normal maps')

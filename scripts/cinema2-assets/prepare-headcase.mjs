// Optional faithful OBJ → indexed, losslessly Meshopt-compressed GLB conversion for the headcase rendering study.
// node --max-old-space-size=4096 scripts/cinema2-assets/prepare-headcase.mjs /path/to/exploded_skull.OBJ
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { Document } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { createIo } from './asset-tools/io.mjs';
const input = process.argv[2];
if (!input)
    throw Error('Pass exploded_skull.OBJ extracted from the supplied human skull.zip. The archive remains the preservation source.');
const positions = new Float32Array(3871785 * 3), groups = new Map(), hash = createHash('sha256');
const stream = createReadStream(input);
stream.on('data', chunk => hash.update(chunk));
let count = 0, group = 'ungrouped';
for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    if (line.startsWith('v ')) {
        const p = line.split(/\s+/);
        positions[count++] = Number(p[1]);
        positions[count++] = Number(p[2]);
        positions[count++] = Number(p[3]);
    }
    else if (line.startsWith('g ')) {
        group = line.slice(2).trim();
        if (!groups.has(group))
            groups.set(group, []);
    }
    else if (line.startsWith('f ')) {
        const f = line.slice(2).trim().split(/\s+/).map(v => Number(v.split('/')[0]) - 1), out = groups.get(group);
        for (let k = 1; k < f.length - 1; k++)
            out.push(f[0], f[k], f[k + 1]);
    }
}
console.log('Parsed', count / 3, 'vertices;', groups.size, 'logical fragment groups');
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('headcase-original-fragments');
const materials = [doc.createMaterial('titanium').setBaseColorFactor([.3, .38, .46, 1]).setMetallicFactor(.96).setRoughnessFactor(.26), doc.createMaterial('chrome').setBaseColorFactor([.65, .74, .82, 1]).setMetallicFactor(1).setRoughnessFactor(.18), doc.createMaterial('gunmetal').setBaseColorFactor([.065, .085, .11, 1]).setMetallicFactor(.88).setRoughnessFactor(.38)];
const report = [];
let total = 0;
for (const [name, source] of groups) {
    const remap = new Map(), verts = [], indices = new Uint32Array(source.length);
    for (let i = 0; i < source.length; i++) {
        const old = source[i];
        let index = remap.get(old);
        if (index === undefined) {
            index = verts.length / 3;
            remap.set(old, index);
            verts.push(positions[old * 3], positions[old * 3 + 1], positions[old * 3 + 2]);
        }
        indices[i] = index;
    }
    source.length = 0;
    const p = new Float32Array(verts), normals = new Float32Array(p.length), center = [0, 0, 0], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3)
        for (let k = 0; k < 3; k++) {
            min[k] = Math.min(min[k], p[i + k]);
            max[k] = Math.max(max[k], p[i + k]);
        }
    for (let k = 0; k < 3; k++)
        center[k] = (min[k] + max[k]) / 2;
    for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const v of [a, b, c]) {
            normals[v] += nx;
            normals[v + 1] += ny;
            normals[v + 2] += nz;
        }
    }
    for (let i = 0; i < p.length; i += 3) {
        const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
        for (let k = 0; k < 3; k++) {
            normals[i + k] /= length;
            p[i + k] -= center[k];
        }
    }
    const role = report.length % 7 === 0 ? 2 : report.length % 3 === 0 ? 1 : 0;
    const packedNormals = new Int16Array(normals.length);
    for (let i = 0; i < normals.length; i++)
        packedNormals[i] = Math.round(Math.max(-1, Math.min(1, normals[i])) * 32767);
    const primitive = doc.createPrimitive().setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(p).setBuffer(buffer)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(packedNormals).setNormalized(true).setBuffer(buffer)).setIndices(doc.createAccessor().setType('SCALAR').setArray(indices).setBuffer(buffer)).setMaterial(materials[role]);
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setTranslation(center).setExtras({ headcaseFragment: true, sourceGroup: name }));
    report.push({ name, triangles: indices.length / 3, vertices: p.length / 3, center, bounds: [min, max] });
    total += indices.length / 3;
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const io = await createIo(), bytes = await io.writeBinary(doc);
await mkdir('public/cinema2/models', { recursive: true });
await mkdir('assets/headcase', { recursive: true });
await writeFile('public/cinema2/models/headcase-skull.glb', bytes);
await writeFile('assets/headcase/model.json', JSON.stringify({ purpose: 'Owner-requested local rendering study; not a production release asset.', source: 'human skull.zip / exploded_skull.OBJ', sourceSha256: hash.digest('hex'), runtimeSha256: createHash('sha256').update(bytes).digest('hex'), runtimeBytes: bytes.length, license: 'No license metadata supplied in the archive; user-authorized local rendering review.', geometry: 'All source faces preserved; quads fan-triangulated, indices compacted per named group, smooth normals generated and packed as normalized signed 16-bit vectors. Lossless Meshopt compression; no decimation or position quantization.', triangles: total, fragments: report }, null, 2) + '\n');
console.log({ bytes: bytes.length, triangles: total, fragments: report.length });

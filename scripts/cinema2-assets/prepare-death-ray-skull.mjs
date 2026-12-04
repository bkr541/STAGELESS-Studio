// Preserve all supplied geometry and maps; neutralize baked color and assign physical component roles.
// node scripts/cinema2-assets/prepare-death-ray-skull.mjs /path/to/robot_skull.glb
import { writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { readAsset, writeGlb } from './asset-tools/io.mjs';
const input = process.argv[2];
if (!input)
    throw Error('Pass the owner-supplied robot_skull.glb. Originals are optional regeneration inputs; build uses the shipped model.');
const { document, bytes } = await readAsset(input);
const root = document.getRoot(), original = root.listMaterials()[0];
const base = original.getBaseColorTexture();
base.setImage(await sharp(base.getImage()).grayscale().png().toBuffer()).setMimeType('image/png');
const roles = { Skull: ['armor', [.52, .57, .63, 1], .96, .23], Jaw: ['jaw', [.38, .44, .50, 1], .92, .29], UpTeeth: ['chrome', [.8, .86, .92, 1], 1, .17], LowTeeth: ['chrome', [.8, .86, .92, 1], 1, .17], pCylinder4: ['optics', [.18, .23, .28, 1], .85, .3] };
for (const node of root.listNodes()) {
    const role = roles[node.getParentNode()?.getName()];
    if (!node.getMesh() || !role)
        continue;
    const [name, color, metal, rough] = role;
    node.setName(`death-ray-${name}`);
    for (const primitive of node.getMesh().listPrimitives())
        primitive.setMaterial(original.clone().setName(name).setBaseColorFactor(color).setMetallicFactor(metal).setRoughnessFactor(rough).setEmissiveFactor([0, 0, 0]).setEmissiveTexture(null).setDoubleSided(false));
}
const runtime = await writeGlb(document), hash = b => createHash('sha256').update(b).digest('hex');
await mkdir('public/cinema2/models', { recursive: true });
await writeFile('public/cinema2/models/death-ray-skull.glb', runtime);
await writeFile('assets/cinema2/cinema2-death-ray-skull/preparation.json', JSON.stringify({ sourceSha256: hash(bytes), runtimeSha256: hash(runtime), sourceBytes: bytes.length, runtimeBytes: runtime.length, triangles: 19582, geometry: 'Unchanged; no simplification or quantization', textureTreatment: 'Grayscale base color, original full resolution; AO, metallic/roughness and normal maps preserved', opticalOrigins: [[-.32, -.18, .925], [.32, -.18, .925]], jawHinge: [0, -.4, .10], source: 'robot_skull.glb' }, null, 2) + '\n');
console.log({ bytes: runtime.length, sha256: hash(runtime) });

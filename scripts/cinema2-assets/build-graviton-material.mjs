#!/usr/bin/env node
/** Optional regeneration; the shipped maps require neither Blender nor the source file at runtime. */
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import sharp from 'sharp'
const source=process.argv[2]
if(!source)throw Error('Usage: node scripts/cinema2-assets/build-graviton-material.mjs /path/to/Polished_Silver_Metal.blend')
const temporary=resolve('artifacts/cinema2-graviton/material-originals'),output='public/cinema2/materials/graviton'
mkdirSync(output,{recursive:true})
execFileSync('python3',['scripts/cinema2-assets/extract-graviton-material.py',source,temporary],{stdio:'inherit'})
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const roles=['base','metallic','roughness','normal']
for(const role of roles)await sharp(`${temporary}/silver-${role}.png`).resize(1024,1024).webp({lossless:true}).toFile(`${output}/${role}.webp`)
writeFileSync(`${output}/provenance.json`,JSON.stringify({source:'Owner-supplied Polished_Silver_Metal.blend',sha256:hash(source),material:'Polished Silver Metal',license:'BlenderKit embedded metadata: royalty_free; verify redistribution terms before release',maps:roles.map(role=>({role,width:1024,height:1024,sha256:hash(`${output}/${role}.webp`)})),originalResolution:4096,reason:'1024px real-time material tier; 4096px originals preserved inside supplied Downloads .blend.'},null,2)+'\n')

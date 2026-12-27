import { coordinate } from '../../../../../features/musicIntelligence/arrangement/analyzeArrangement'
import { atTime } from '../../../../../features/musicIntelligence/arrangement/runtime'
import type { ArrangementArtifact } from '../../../../../features/musicIntelligence/arrangement/types'
import type { MusicalChoreographyAuthoring, MusicalCue, MusicalPerformance, MusicalScore, MusicalSequence } from './types'
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const authoringSignatures = new WeakMap<MusicalChoreographyAuthoring, number>()
function authoringSignature(authoring: MusicalChoreographyAuthoring): number {
  let signature = authoringSignatures.get(authoring)
  if (signature === undefined) { signature = hash(JSON.stringify(authoring)); authoringSignatures.set(authoring, signature) }
  return signature
}
export function validMusicalAuthoring(value: unknown): value is MusicalChoreographyAuthoring {
  try {
    const a = value as MusicalChoreographyAuthoring
    if (a?.version !== 1 || a.safeFallback !== 'existing-runtime' || !a.autoPerformanceParameterId || !Number.isFinite(a.defaultPatternHoldBars) || a.defaultPatternHoldBars < 1 || !Number.isFinite(a.beatsPerBar) || a.beatsPerBar < 1 || !Array.isArray(a.bindings) || !a.bindings.length || !a.preferredParentPatternsByRole) return false
    if(a.camera&&(!a.camera.id||!Number.isFinite(a.camera.maxDolly)||a.camera.maxDolly<0||a.camera.maxDolly>2||!Number.isFinite(a.camera.maxOrbitDegrees)||a.camera.maxOrbitDegrees<0||a.camera.maxOrbitDegrees>15))return false
    return new Set(a.bindings.map(b => b.id)).size === a.bindings.length && a.bindings.every(b => ['primary','secondary','accent','atmosphere','camera','impact'].includes(b.role) && ['light','node','camera','effect','target'].includes(b.targetKind) && b.lanes.every((lane: string)=>['low','percussion','tonal'].includes(lane)) && b.id && b.targetIds.length > 0 && new Set(b.targetIds).size === b.targetIds.length && b.targetIds.every((id: string) => typeof id === 'string' && id.length > 0) && b.supportedSequences.length > 0 && b.supportedSequences.every((s: string) => ['forward','reverse','alternating','opposing','center_out','edges_in','all'].includes(s)) && [b.intensityMin,b.intensityMax,b.attackSec,b.releaseSec,b.priority].every(Number.isFinite) && b.intensityMin >= 0 && b.intensityMax <= 1 && b.intensityMax >= b.intensityMin && b.attackSec >= 0 && b.releaseSec >= .02)
  } catch { return false }
}
export function sequenceTargets(ids: readonly string[], step: number, mode: MusicalSequence): string[] {
  const n = ids.length; if (!n) return []
  const k = ((Math.floor(step) % n) + n) % n
  if (mode === 'all') return [...ids]
  const order = mode === 'center_out' || mode === 'edges_in' ? Array.from({length:n},(_,i)=>i).sort((a,b)=>Math.abs(a-(n-1)/2)-Math.abs(b-(n-1)/2)||a-b) : mode === 'alternating' ? [...Array.from({length:Math.ceil(n/2)},(_,i)=>i*2),...Array.from({length:Math.floor(n/2)},(_,i)=>i*2+1)] : Array.from({length:n},(_,i)=>i)
  if (mode === 'edges_in') order.reverse()
  if (mode === 'reverse') return [ids[n - 1 - k]]
  if (mode === 'opposing') return [...new Set([ids[k], ids[(k + Math.floor(n/2)) % n]])]
  return [ids[order[k]]]
}
export function compileMusicalScore(artifact: ArrangementArtifact, authoring: MusicalChoreographyAuthoring, presetId: string): MusicalScore {
  if (!validMusicalAuthoring(authoring)) throw new Error('Invalid musical target authoring; existing choreography remains available.')
  const cues: MusicalCue[] = [], bindings: MusicalScore['bindings'] = [], assignments = new Map<string, MusicalSequence>(), steps = new Map<string, number>(), lastActivity = new Map<string, string>()
  const occurrences = new Map<string, string>()
  // Prefer the longest ordered motif for an attack; concurrent lanes keep independent identities.
  for (const o of [...artifact.occurrences].sort((a,b)=>b.soundEventIds.length-a.soundEventIds.length || a.id.localeCompare(b.id))) for (const id of o.soundEventIds) if (!occurrences.has(id)) occurrences.set(id,o.motifId)
  const activities = new Map<string, typeof artifact.activity>()
  for (const a of artifact.activity) { const key = `${a.lane}:${a.familyId}`, list = activities.get(key) ?? []; list.push(a); activities.set(key,list) }
  const leaders = new Map<string,string[]>()
  for (const chapter of artifact.chapters) for (const lane of ['low','percussion','tonal'] as const) {
    const count = new Map<string,number>()
    for (const e of artifact.sounds) if(e.lane===lane&&e.familyId&&e.startSec>=chapter.startSec&&e.startSec<chapter.endSec)count.set(e.familyId,(count.get(e.familyId)??0)+.5+e.normalizedPeakLevel)
    leaders.set(`${chapter.id}:${lane}`,[...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,2).map(v=>v[0]))
  }
  for (const sound of artifact.sounds) {
    if (!sound.familyId) continue
    const chapter = atTime(artifact.chapters, sound.startSec); if (!chapter) continue
    if (artifact.rests.some(r=>r.startSec<=sound.startSec && r.endSec>sound.startSec)) continue
    const development = clamp(chapter.development + .25 * (sound.startSec-chapter.startSec)/Math.max(.01,chapter.endSec-chapter.startSec))
    for (const binding of authoring.bindings) {
      if (!(leaders.get(`${chapter.id}:${sound.lane}`)??[]).slice(0,binding.role==='accent'?2:1).includes(sound.familyId)) continue
      if (!binding.lanes.includes(sound.lane) || ['atmosphere','camera','impact'].includes(binding.role)) continue
      if (binding.role === 'primary' && sound.lane === 'percussion' && chapter.role !== 'build') continue
      if (binding.role === 'secondary' && development < .4) continue
      const motifId = occurrences.get(sound.id) ?? null, identity = motifId ?? sound.familyId, key = `${binding.id}:${identity}`
      let mode = assignments.get(key)
      if (!mode) { mode = binding.supportedSequences[hash(`${presetId}:${binding.role}:${identity}`)%binding.supportedSequences.length]; assignments.set(key,mode); bindings.push({familyId:identity,role:binding.role,bindingId:binding.id,sequence:mode}) }
      const activity = (activities.get(`${sound.lane}:${sound.familyId}`) ?? []).find(a=>a.startSec<=sound.startSec && a.endSec>sound.startSec)
      // A true family re-entry restarts its sequence. Structural cuts do not reset continuous activity.
      if (activity && lastActivity.get(key)!==activity.id) { steps.set(key,0); lastActivity.set(key,activity.id) }
      const step = steps.get(key) ?? 0; steps.set(key,step+1)
      const strength = clamp(binding.intensityMin+(binding.intensityMax-binding.intensityMin)*(.45+.35*sound.normalizedPeakLevel+.2*development))
      cues.push({id:`${sound.id}:${binding.id}`,startSec:sound.startSec,endSec:Math.min(artifact.durationSec,sound.startSec+binding.attackSec+binding.releaseSec),role:binding.role,familyId:sound.familyId,motifId,targetIds:sequenceTargets(binding.targetIds,step,mode),strength,source:'detected_onset',sourceId:sound.id,bindingId:binding.id,sequence:mode})
    }
  }
  // Scheduled subdivisions develop a separate secondary layer only with a reliable actual grid.
  if ((artifact.gridConfidence ?? 0)>=.85) for (let i=0;i<artifact.grid.length-1;i++) {
    const a=artifact.grid[i].timeSec,b=artifact.grid[i+1].timeSec,chapter=atTime(artifact.chapters,a)
    if (!chapter || chapter.role!=='build') continue
    const progress=(a-chapter.startSec)/Math.max(.01,chapter.endSec-chapter.startSec),parts=progress>.75?4:progress>.45?2:1
    for (const binding of authoring.bindings.filter(v=>v.role==='secondary')) for(let sub=1;sub<parts;sub++) {
      const t=a+(b-a)*sub/parts
      if (artifact.rests.some(r=>r.startSec<=t&&r.endSec>t)) continue
      cues.push({id:`grid:${i}:${sub}:${binding.id}`,startSec:t,endSec:Math.min(b,t+Math.min(.085,(b-a)/parts*.65)),role:'secondary',familyId:null,motifId:null,targetIds:sequenceTargets(binding.targetIds,i*parts+sub,'forward'),strength:.25+.3*progress,source:'scheduled_subdivision',sourceId:`grid:${i}:${sub}`,bindingId:binding.id,sequence:'forward'})
    }
  }
  for (const impact of artifact.impacts.filter(i=>i.eligible)) for (const binding of authoring.bindings.filter(b=>b.role==='impact')) cues.push({id:`impact:${impact.id}:${binding.id}`,startSec:impact.timeSec,endSec:Math.min(artifact.durationSec,impact.timeSec+.32),role:'impact',familyId:null,motifId:null,targetIds:[...binding.targetIds],strength:Math.min(binding.intensityMax,impact.confidence),source:'semantic_impact',sourceId:impact.id,bindingId:binding.id,sequence:'all'})
  const patterns: MusicalScore['patterns'] = []
  let lastStart= -Infinity,lastRole='',lastPattern=''
  for (const chapter of artifact.chapters) {
    const available=authoring.preferredParentPatternsByRole[chapter.role]
    if (!available?.length) continue
    // Retain a composition within the role and enforce the minimum musical hold.
    const currentBeat=coordinate(artifact.grid,chapter.startSec),lastBeat=coordinate(artifact.grid,lastStart)
    const holdSatisfied=currentBeat!=null&&lastBeat!=null ? currentBeat-lastBeat>=authoring.defaultPatternHoldBars*authoring.beatsPerBar : chapter.startSec-lastStart>=authoring.defaultPatternHoldBars*2
    const canChange=chapter.role!==lastRole && (holdSatisfied || lastRole==='rest' || ['rest','drop'].includes(chapter.role))
    if (!patterns.length || canChange) {
      const pattern=available.find(p=>p!==lastPattern) ?? available[0]
      if(pattern!==lastPattern || !patterns.length){if(patterns.length)patterns[patterns.length-1].endSec=chapter.startSec;patterns.push({startSec:chapter.startSec,endSec:artifact.durationSec,pattern,chapterId:chapter.id});lastStart=chapter.startSec;lastPattern=pattern}
      lastRole=chapter.role
    }
  }
  const cameraCuts=[...new Set([0,artifact.durationSec,...artifact.chapters.flatMap(c=>[c.startSec,c.endSec]),...artifact.rests.flatMap(r=>[r.startSec,r.endSec])])].sort((a,b)=>a-b)
  const camera:MusicalScore['camera']=authoring.camera?{targetId:authoring.camera.id,maxDolly:authoring.camera.maxDolly,maxOrbitDegrees:authoring.camera.maxOrbitDegrees,intents:cameraCuts.slice(0,-1).map((startSec,i)=>{const endSec=cameraCuts[i+1],t=(startSec+endSec)/2,rest=artifact.rests.find(r=>r.startSec<=t&&r.endSec>t),chapter=atTime(artifact.chapters,t);return {startSec,endSec,mode:rest?'hold':chapter?.role==='build'?'dolly_in':chapter?.role==='drop'?'reveal':'orbit',evidence:rest?.id??chapter?.id??'authored-policy'}})}:null
  return {authoringVersion:authoring.version,roleBindings:authoring.bindings,camera,maxCueDuration:cues.reduce((max,c)=>Math.max(max,c.endSec-c.startSec),0),version:'musical-score-1',revision:`${artifact.revision}:${presetId}:${authoringSignature(authoring)}`,trackId:artifact.trackId,presetId,cues:cues.sort((a,b)=>a.startSec-b.startSec||a.id.localeCompare(b.id)),patterns,bindings,artifact}
}
const cache = new Map<string,MusicalScore>()
export function musicalScore(artifact: ArrangementArtifact, authoring: MusicalChoreographyAuthoring, presetId: string): MusicalScore {
  const key=`${artifact.trackId}:${artifact.revision}:${presetId}:${authoringSignature(authoring)}`
  let score=cache.get(key)
  if(!score){score=compileMusicalScore(artifact,authoring,presetId);cache.set(key,score);while(cache.size>4)cache.delete(cache.keys().next().value!)}
  return score
}
export function sampleMusicalScore(score: MusicalScore, authoring: MusicalChoreographyAuthoring, time: number, allowScheduled = true): MusicalPerformance | null {
  const chapter=atTime(score.artifact.chapters,time); if(!chapter)return null
  const restIntervals=score.artifact.rests.filter(r=>r.startSec<=time&&r.endSec>time),rest=restIntervals.length>0
  const priorities:Record<string,number>={},targetLevels:Record<string,number>={},activeCueIds:string[]=[],motifs=new Set<string>()
  let lo=0,hi=score.cues.length
  while(lo<hi){const m=(lo+hi)>>1;if(score.cues[m].startSec<=time)lo=m+1;else hi=m}
  let impact=0
  for(let i=lo-1;i>=0&&score.cues[i].startSec>=time-score.maxCueDuration;i--){
    const cue=score.cues[i];if(cue.endSec<=time||!allowScheduled&&cue.source==='scheduled_subdivision')continue
    const binding=authoring.bindings.find(b=>b.id===cue.bindingId)!
    if(rest&&binding.allowRestSuppression)continue
    const elapsed=time-cue.startSec,length=cue.endSec-cue.startSec,attack=binding.attackSec
    const envelope=elapsed<attack&&attack>0?elapsed/attack:clamp(1-(elapsed-attack)/Math.max(.001,length-attack))
    const value=cue.strength*envelope
    for(const id of cue.targetIds){const prev=targetLevels[id]??0,priority=priorities[id]??-Infinity;if(binding.blend==='replace'&&binding.priority<priority)continue;targetLevels[id]=binding.blend==='replace'?value:binding.blend==='add'?clamp(prev+value):binding.blend==='multiply'?(priorities[id]==null?1:prev)*value:Math.max(prev,value);priorities[id]=Math.max(priority,binding.priority)}
    if(cue.role==='impact')impact=Math.max(impact,value)
    activeCueIds.push(cue.id);if(cue.motifId)motifs.add(cue.motifId)
  }
  const development=clamp(chapter.development+.25*(time-chapter.startSec)/Math.max(.01,chapter.endSec-chapter.startSec)),camera=authoring.camera
  const cameraTime=rest?Math.max(0,Math.min(...restIntervals.map(r=>r.startSec))-1e-6):time,cameraChapter=atTime(score.artifact.chapters,cameraTime)??chapter
  const cameraDevelopment=clamp(cameraChapter.development+.25*(cameraTime-cameraChapter.startSec)/Math.max(.01,cameraChapter.endSec-cameraChapter.startSec))
  return {timeSec:time,revision:score.revision,chapterId:chapter.id,role:chapter.role,pattern:atTime(score.patterns,time)?.pattern??null,development,targetLevels:Object.freeze(targetLevels),rest,restStartSec:rest?Math.min(...restIntervals.map(r=>r.startSec)):null,impact,cameraDolly:camera?Math.max(-camera.maxDolly,Math.min(camera.maxDolly,(cameraChapter.role==='build'?-cameraDevelopment:cameraChapter.role==='drop'?.6*cameraDevelopment:0)*camera.maxDolly)):0,cameraOrbitDegrees:camera?Math.sin(cameraTime*.08)*camera.maxOrbitDegrees:0,activeCueIds,motifIds:[...motifs]}
}

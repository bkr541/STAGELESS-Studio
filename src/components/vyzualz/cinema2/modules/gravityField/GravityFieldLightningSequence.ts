import type { Vector3 } from 'three'
import type { GravityFieldPerformance } from './GravityFieldPerformance'
import type { GravityFieldPattern } from './GravityFieldPatterns'

export interface GravityLightningStrike { active:boolean; from:number; to:number; born:number; life:number; serial:number; drive:number }

/** Follow the selected orbital program using the actual rock positions. */
export function gravityLightningTarget(pattern:GravityFieldPattern,from:number,centers:readonly Vector3[],count:number,step:number,chain=0){
 const start=centers[from]!,radius=start.length(),angle=Math.atan2(start.z,start.x)
 const direction=pattern==='counter-orbit'&&chain%2===1?-1:1
 let target=-1,best=Infinity
 for(let i=0;i<count;i++){
  if(i===from)continue
  const candidate=centers[i]!,distance=start.distanceTo(candidate)
  if(distance<.7)continue
  const angular=((Math.atan2(candidate.z,candidate.x)-angle)*direction+Math.PI*2)%(Math.PI*2)
  let score=angular*2+distance*.12+Math.abs(candidate.y-start.y)*.2
  const radial=candidate.length()-radius
  if(pattern==='convergence')score+=radial<-.08?radial*2:8+radial
  if(pattern==='release')score+=radial>.08?-radial*2:8-radial
  if(pattern==='polar-flow'){const vertical=(candidate.y-start.y)*(Math.floor(step/4)%2===0?1:-1);score=distance*.2+angular*.3+(vertical>.1?-vertical*2:8-vertical)}
  if(pattern==='stillness')score=distance+angular*.1
  if(score<best){best=score;target=i}
 }
 return target
}

/** Musical routing consumes existing kick identities and the shared beat position. */
export class GravityFieldLightningSequence {
 readonly strikes:GravityLightningStrike[]=Array.from({length:14},()=>({active:false,from:0,to:0,born:0,life:0,serial:0,drive:0}))
 private readonly heads=new Int16Array(14).fill(-1)
 private previousBeat:number|null=null
 private lastKick:string|null=null
 private lastKickTime=-Infinity
 private lastPattern:GravityFieldPattern|null=null
 private serial=0
 private cursor=0
 lastTrigger:'kick'|'build'|'preview'|'none'='none'
 reset(){for(const strike of this.strikes)strike.active=false;this.heads.fill(-1);this.previousBeat=null;this.lastKick=null;this.lastKickTime=-Infinity;this.lastPattern=null;this.serial=0;this.cursor=0;this.lastTrigger='none'}
 update(p:GravityFieldPerformance,time:number,centers:readonly Vector3[],count:number,limit:number,advance:boolean){
  const pattern=p.pattern??'drift',kick=p.kickEvent??null,beat=p.phase
  const build=Math.max(0,Math.min(1,p.response.build??0)),energy=Math.max(0,Math.min(1,p.response.energy??0)),drop=p.response.drop??0
  const subdivision=build>.72?4:build>.28?2:1
  const freshKick=kick!==null&&kick!==this.lastKick&&time-this.lastKickTime>=.075
  const boundary=this.previousBeat!==null&&Math.floor(beat*subdivision+1e-6)>Math.floor(this.previousBeat*subdivision+1e-6)
  if(pattern!==this.lastPattern){for(const strike of this.strikes)strike.active=false;this.heads.fill(-1);this.lastPattern=pattern}
  for(const strike of this.strikes)if(time-strike.born>strike.life||strike.from>=count||strike.to>=count)strike.active=false
  if(kick!==null)this.lastKick=kick
  const preview=!p.musicPresent&&(this.previousBeat===null||boundary)
  this.previousBeat=beat
  const trigger=freshKick?'kick':build>.28&&boundary?'build':preview?'preview':null
  if(!advance||!trigger||count<2)return
  const density=Math.min(limit,1+Math.floor(build*4+Math.max(0,energy-.5)*4+drop*3))
  // In quiet passages exactly one connection carries the kick to the next rock.
  if(density===1)for(const strike of this.strikes)strike.active=false
  this.lastTrigger=trigger
  if(trigger==='kick')this.lastKickTime=time
  for(let chain=0;chain<density;chain++){
   let from=this.heads[chain]!
   if(from<0||from>=count){
    from=chain*7%count
    if(pattern==='convergence'||pattern==='release'||pattern==='polar-flow')for(let i=0;i<count;i++){
     const a=centers[i]!,b=centers[from]!
     if(pattern==='convergence'?a.lengthSq()>b.lengthSq():pattern==='release'?a.lengthSq()<b.lengthSq():a.y<b.y)from=i
    }
   }
   const to=gravityLightningTarget(pattern,from,centers,count,this.serial,chain)
   if(to<0)continue
   const strike=this.strikes[this.cursor%limit]!
   Object.assign(strike,{active:true,from,to,born:time,life:.24-build*.09,serial:this.serial*14+chain,drive:Math.max(build,energy*.7,drop)})
   this.heads[chain]=to;this.cursor++
  }
  this.serial++
 }
}

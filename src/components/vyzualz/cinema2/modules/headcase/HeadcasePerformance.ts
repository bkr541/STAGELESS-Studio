import type { Cinema2ModuleUpdateContext } from '../Cinema2ModuleContracts';
import { Cinema2PatternControlResolver } from '../../conductor/Cinema2PatternControls';
import { Cinema2PatternAutoPerformance } from '../mainframe/Cinema2PatternAutoPerformance';
import { Cinema2MainframePatternController, resolveCinema2MainframeTriggerEventIdentity, CINEMA2_MAINFRAME_TRIGGER_IDS, type Cinema2MainframeTriggerId } from '../mainframe/Cinema2MainframePatternController';
import { Cinema2MainframeBeatClockResolver } from '../mainframe/Cinema2MainframePatternEngine';
import { resolveCinema2AfterhoursTriggerEventIdentity } from '../Cinema2AfterhoursNativeModule';
export const HEADCASE_PATTERNS = ['containment', 'pressure', 'fracture', 'exposure', 'turbulence', 'discharge', 'polarity', 'reformation'] as const;
export type HeadcasePattern = typeof HEADCASE_PATTERNS[number];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (a: number, b: number, n: number) => { const t = clamp((n-a)/(b-a)); return t*t*(3-2*t); };
export interface HeadcaseField { phase: number; blast: number; charge: number; recall: number; intensity: number; turbulence: number; impulse: number; high: number; pattern: HeadcasePattern }
export function headcaseField(beat: number, pattern: HeadcasePattern, energy = 0, bass = 0, kick = 0, high = 0): HeadcaseField {
    const p = pattern==='reformation'?Math.min(32,Math.max(0,beat)):((beat % 32)+32)%32, cycle = p/32;
    let blast = 0, charge = .12, recall = 0, turbulence = .15;
    switch(pattern){
      case 'containment': charge=.12+energy*.25;break;
      case 'pressure': charge=.35+.65*smooth(0,24,p);blast=.22*smooth(5,28,p);break;
      case 'fracture': blast=.18+.38*(.5-.5*Math.cos(beat*Math.PI/4));charge=.45;break;
      case 'exposure': blast=.85;charge=.45;turbulence=.35;break;
      case 'turbulence': blast=.62+.12*Math.sin(beat*.71);charge=.7;turbulence=.85;break;
      case 'discharge': charge=smooth(0,5,p)*(1-smooth(5,7,p));blast=smooth(5,6.2,p)*(1-smooth(23,31,p));recall=smooth(22,25,p)*(1-smooth(30,32,p));turbulence=.6;break;
      case 'polarity': blast=.4+.35*Math.sin(beat*Math.PI/8);recall=clamp(-Math.cos(beat*Math.PI/8));charge=.5;break;
      case 'reformation': blast=1-smooth(0,26,p);recall=smooth(0,4,p)*(1-smooth(25,30,p));charge=.3;break;
    }
    blast=clamp(blast+(pattern==='containment'?0:bass*.1+kick*.12));
    return {phase:cycle*12,blast,charge,recall,intensity:1.1+charge*1.5+blast*.7+kick*1.2,turbulence:clamp(turbulence+bass*.35),impulse:kick,high,pattern};
}
export class HeadcasePerformance {
    private selection=new Cinema2MainframePatternController<HeadcasePattern>(HEADCASE_PATTERNS,'containment');
    private policy=new Cinema2PatternControlResolver<Cinema2MainframeTriggerId>();
    private auto=new Cinema2PatternAutoPerformance<HeadcasePattern>({buildPattern:'pressure',dropPattern:'discharge',buildMaxBeats:32,dropBeats:32,mood:{options:{calm:['containment','reformation'],driving:['fracture','polarity'],tense:['pressure','turbulence'],peak:['exposure','turbulence']}}});
    private triggerClock=new Cinema2MainframeBeatClockResolver();
    private previousTime:number|null=null;
    private previousBeat:number|null=null;
    private authored:HeadcasePattern='containment';
    private revision=0;
    private started=0;
    private selected:HeadcasePattern='containment';
    private kick=0;
    private snare=0;
    private kickId:string|number|null=null;
    private snareId:string|number|null=null;
    private field:HeadcaseField=headcaseField(0,'containment');
    update(ctx:Pick<Cinema2ModuleUpdateContext,'frame'|'parameters'>, beat:number, dt:number, reset:boolean):HeadcaseField {
        const {frame,parameters:p}=ctx;
        if(reset){this.selection.reset();this.policy.reset();this.auto.reset();this.triggerClock.reset();this.previousBeat=null;this.previousTime=null;this.kick=0;this.snare=0;this.kickId=null;this.snareId=null;this.started=beat;}
        const authored=(HEADCASE_PATTERNS as readonly unknown[]).includes(p.get('pattern'))?p.get('pattern') as HeadcasePattern:'containment';
        const revision=p.getEditRevision?.('pattern')??0, edited=authored!==this.authored||revision!==this.revision;
        const gain=typeof p.get('reactivity')==='number'?Number(p.get('reactivity')):1;
        const enabled=p.get('autoPerformance')===true&&gain>0&&frame.transport?.sourcePresent===true&&frame.mood!=null;
        const trigger=(CINEMA2_MAINFRAME_TRIGGER_IDS as readonly unknown[]).includes(p.get('trigger'))?p.get('trigger') as Cinema2MainframeTriggerId:'bar4';
        const controls=this.policy.update({saved:{patternChange:p.get('patternChange')===true,trigger},mood:frame.mood,autoPerformance:enabled});
        const timing=this.triggerClock.resolve(frame,true),time=frame.audio?.upstream.timeSec??frame.elapsedTimeSec;
        const drop=resolveCinema2AfterhoursTriggerEventIdentity(frame,'drop',this.previousTime);
        const selection=this.selection.update({authoredPattern:authored,patternChange:controls.patternChange,trigger:controls.trigger,triggerEventId:resolveCinema2MainframeTriggerEventIdentity(frame,controls.trigger,this.previousTime,drop,{previousBeat:this.previousBeat,current:timing}),absoluteBeat:beat,reset:reset||edited});
        const override=this.auto.update({enabled,absoluteBeat:beat,buildCharge:frame.director?.context.build.available?frame.director.context.build.value??0:0,dropEventId:drop,patternEdited:edited,reset,basePattern:selection.activePattern,patternChange:controls.patternChange,mood:frame.mood,deltaTimeSec:dt,seed:String(frame.contextGeneration)});
        const next=override.pattern??selection.activePattern;
        if(next!==this.selected||edited||reset){this.selected=next;this.started=beat;}
        const audio=frame.audio;
        if(dt>0){
          this.kick*=Math.exp(-dt/ .22);this.snare*=Math.exp(-dt/.12);
          if(audio?.rhythm.kick&&audio.rhythm.kick.id!==this.kickId){this.kickId=audio.rhythm.kick.id;this.kick=gain;}
          if(audio?.rhythm.snare&&audio.rhythm.snare.id!==this.snareId){this.snareId=audio.rhythm.snare.id;this.snare=gain;}
        }
        const signal=(s:{available:boolean;value:number|null}|undefined)=>s?.available?clamp((s.value??0)*gain):0;
        const desired=headcaseField(beat-this.started,next,signal(audio?.features.overallEnergy),signal(audio?.bands.sub)+signal(audio?.bands.bass)*.5,this.kick,signal(audio?.bands.high)+this.snare*.3);
        // Shared energy state eases between patterns; it is the anatomy's only force authority.
        const mix=reset?1:1-Math.exp(-dt*3);
        for(const key of ['blast','charge','recall','intensity','turbulence','impulse','high'] as const)this.field[key]+=(desired[key]-this.field[key])*mix;
        this.field.phase=desired.phase;this.field.pattern=next;
        this.authored=authored;this.revision=revision;this.previousBeat=timing.beats;this.previousTime=time;
        return this.field;
    }
}

/** Critically damped followers: velocity stays continuous, so a sharp musical value becomes a swell rather than a snap. */
export class ArcAngelFlow {
  private readonly velocity:Record<string,number>={}
  values:Record<string,number>={}
  reset(){this.values={};for(const key of Object.keys(this.velocity))delete this.velocity[key]}
  update(targets:Readonly<Record<string,number>>,deltaSec:number){
    if(!(deltaSec>0))return
    for(const [key,target] of Object.entries(targets)){
      // The drop pose has its own authored envelope and must arrive on the drop, so it is not delayed here.
      if(key==='drop-pose'){this.values[key]=target;continue}
      // Percussive hits stay quick enough to read as accents.
      const rate=key==='kick'||key==='snare'||key==='downbeat'?14:7
      const offset=(this.values[key]??0)-target,speed=this.velocity[key]??0,push=(speed+rate*offset)*deltaSec,decay=Math.exp(-rate*deltaSec)
      this.values[key]=target+(offset+push)*decay
      this.velocity[key]=(speed-rate*push)*decay
    }
  }
}

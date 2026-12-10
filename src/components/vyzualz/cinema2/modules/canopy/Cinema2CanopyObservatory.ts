/** Fixed chamber and an independent vaulted roof. Historical import path is retained. */
import { CANOPY_CENTER_Z, CANOPY_PANEL_COUNT } from './Cinema2CanopyDomain'
import { CANOPY_INSTANCE_FLOATS, CANOPY_KIND, VAULT_DOME_BASE, VAULT_MEDIA_MAX_Y, VAULT_MEDIA_MIN_Y, VAULT_MOUNT_RADIUS, VAULT_MOUNT_Y, VAULT_WALL_RADIUS, VAULT_WALL_SECTORS, vaultBar, vaultDome, vaultRadial, type VaultPoint } from './Cinema2CanopyLayout'
export const CANOPY_OBSERVATORY_LIGHT_GROUPS = ['vault-crossbars', 'vault-curved-rails', 'wall-ribs', 'recessed-media'] as const
export const CANOPY_OBSERVATORY_SCREEN_KIND = CANOPY_KIND.screen
export const CANOPY_OBSERVATORY_SCREEN_BANDS = [{ minY: VAULT_MEDIA_MIN_Y, maxY: VAULT_MEDIA_MAX_Y }] as const
export function buildCanopyObservatory() {
  const data: number[] = []
  const box = (x: number,y: number,z: number,w: number,h: number,d: number,yaw=0,kind: number=CANOPY_KIND.architecture) => data.push(x,y,z,kind,w,h,d,0,0,0,yaw,0)
  const bar=(a: VaultPoint,b: VaultPoint,w: number,h: number)=>data.push(...vaultBar(a,b,w,h,CANOPY_KIND.architecture))
  const arc=(r: number,y: number,w: number,h: number)=>{for(let i=0;i<96;i++)bar(vaultRadial(i*Math.PI/48,r,y),vaultRadial((i+1)*Math.PI/48,r,y),w,h)}
  arc(VAULT_MOUNT_RADIUS,VAULT_MOUNT_Y,.36,.32)
  arc(VAULT_MOUNT_RADIUS,VAULT_MOUNT_Y+.34,.16,.16)
  for(let i=0;i<CANOPY_PANEL_COUNT;i++) {
    const a=i*Math.PI/8, t=Math.acos(VAULT_MOUNT_RADIUS/VAULT_WALL_RADIUS)
    bar(vaultRadial(a,VAULT_MOUNT_RADIUS,VAULT_MOUNT_Y),vaultDome(a,t),.14,.14)
  }
  for(let i=0;i<VAULT_WALL_SECTORS;i++) {
    const a=i*Math.PI*2/VAULT_WALL_SECTORS,b=(i+1)*Math.PI*2/VAULT_WALL_SECTORS,m=(a+b)/2,r=VAULT_WALL_RADIUS
    const w=2*r*Math.tan(Math.PI/VAULT_WALL_SECTORS),p=vaultRadial(m,r,0)
    // Recessed cladding, not a luminous backdrop. Preserve the lower panorama slot.
    for(const [lo,hi] of [[0,.32],[.32,2.85],[2.85,5.6],[5.6,VAULT_DOME_BASE]] as const) box(p[0],(lo+hi)/2,p[2],w-.035,hi-lo-.045,.20,m)
    const screen=vaultRadial(m,r-.14,(VAULT_MEDIA_MIN_Y+VAULT_MEDIA_MAX_Y)/2)
    box(screen[0],screen[1],screen[2],w-.25,VAULT_MEDIA_MAX_Y-VAULT_MEDIA_MIN_Y,.045,m,CANOPY_KIND.screen)
    bar(vaultRadial(a,r-.07,.05),vaultRadial(a,r-.07,VAULT_DOME_BASE),.19,.32)
    for(const y of [.35,2.9,5.65,8.66])bar(vaultRadial(a,r-.10,y),vaultRadial(b,r-.10,y),.12,.18)
    for(let j=0;j<9;j++)bar(vaultDome(a,j*Math.PI/18,.10),vaultDome(a,(j+1)*Math.PI/18,.10),.12,.16)
  }
  for(let j=1;j<9;j++) {
    const t=j*Math.PI/18,r=(VAULT_WALL_RADIUS-.11)*Math.cos(t),y=vaultDome(0,t)[1]-.035
    arc(r,y,.09,.09)
  }
  box(0,-.14,CANOPY_CENTER_Z,25,.25,25,0,CANOPY_KIND.floor)
  return { instances:new Float32Array(data),boxCount:data.length/CANOPY_INSTANCE_FLOATS,rodCount:0 }
}
/** Inward-wound, faceted elliptical dome. Real triangles, not a flat ceiling or a screen. */
export function buildCanopyVaultRoof(): {vertices: Float32Array;indices: Uint16Array} {
  const vertices:number[]=[],indices:number[]=[]
  const triangle=(a: VaultPoint,b: VaultPoint,c: VaultPoint)=>{
    const u=b.map((v,i)=>v-a[i]!),v=c.map((n,i)=>n-a[i]!)
    let n=[u[1]!*v[2]!-u[2]!*v[1]!,u[2]!*v[0]!-u[0]!*v[2]!,u[0]!*v[1]!-u[1]!*v[0]!]
    const len=Math.hypot(...n); if(len<1e-8)return
    n=n.map(x=>x/len)
    if(n[1]!>0 || (Math.abs(n[1]!)<1e-8 && n[0]!*a[0]+n[2]!*(a[2]-CANOPY_CENTER_Z)>0)){[b,c]=[c,b];n=n.map(x=>-x)}
    const start=vertices.length/6;for(const p of [a,b,c])vertices.push(...p,...n);indices.push(start,start+1,start+2)
  }
  for(let i=0;i<VAULT_WALL_SECTORS;i++)for(let j=0;j<9;j++){
    const a=i*Math.PI*2/VAULT_WALL_SECTORS,b=(i+1)*Math.PI*2/VAULT_WALL_SECTORS,t=j*Math.PI/18,u=(j+1)*Math.PI/18
    const p=vaultDome(a,t),q=vaultDome(b,t),r=vaultDome(b,u),s=vaultDome(a,u)
    triangle(p,q,r);triangle(p,r,s)
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}

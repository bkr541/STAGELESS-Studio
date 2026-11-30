/**
 * ERODE's source analysis: split the source's mask into pieces (letters of a wordmark, parts of a logo) so each can be animated on its own.
 *
 * Connected components of the mask (8-connected) are labelled; small components (an i's dot, accents, punctuation) merge into the nearest
 * larger piece whose box they overlap horizontally, so a glyph stays one piece. Pieces are ordered left to right, top to bottom, and capped
 * at ERODE_MAX_PIECES (extras fold into their nearest piece). A two-pass chamfer distance gives each covered pixel its distance from the
 * piece edge, so erosion can start at the edges like decaying ink.
 *
 * Output texture (RGBA8, row 0 = top): R = piece index + 1 (0 = empty), G = edge distance (0 at the edge, 255 deep inside), B = coverage.
 */
export const ERODE_MAX_PIECES=64
export interface ErodePieceInput {pixels:Uint8ClampedArray;width:number;height:number;mask:'alpha'|'luminance'|'inverted';threshold:number}
export interface ErodePiece {x0:number;y0:number;x1:number;y1:number;cx:number;cy:number;area:number}
export interface ErodePieceField {data:Uint8Array;width:number;height:number;pieces:ErodePiece[];opaque:boolean;preparationMs:number}

export function buildErodePieces(input:ErodePieceInput):ErodePieceField{
 const started=performance.now(),{width:w,height:h,pixels}=input,n=w*h
 let opaque=true;for(let i=3;i<pixels.length;i+=4)if(pixels[i]!<254){opaque=false;break}
 // An opaque source has no alpha shapes: use its brightness instead (bright marks on dark, unless inverted).
 const mode=input.mask==='alpha'&&opaque?'luminance':input.mask
 const coverage=new Uint8Array(n),inside=new Uint8Array(n)
 for(let i=0;i<n;i++){
  const a=pixels[i*4+3]!/255,l=(pixels[i*4]!*.2126+pixels[i*4+1]!*.7152+pixels[i*4+2]!*.0722)/255
  const c=mode==='alpha'?a:a*(mode==='inverted'?1-l:l);coverage[i]=Math.round(c*255);inside[i]=c>=input.threshold&&c>0?1:0
 }
 // 8-connected labelling with an explicit stack.
 const label=new Int32Array(n).fill(-1),stack=new Int32Array(n),comps:{x0:number;y0:number;x1:number;y1:number;sx:number;sy:number;area:number}[]=[]
 for(let start=0;start<n;start++){
  if(!inside[start]||label[start]!>=0)continue
  const id=comps.length,c={x0:w,y0:h,x1:0,y1:0,sx:0,sy:0,area:0};comps.push(c)
  let top=0;stack[top++]=start;label[start]=id
  while(top>0){
   const i=stack[--top]!,x=i%w,y=(i-x)/w
   c.area++;c.sx+=x;c.sy+=y;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue
    const j=ny*w+nx;if(inside[j]&&label[j]!<0){label[j]=id;stack[top++]=j}
   }
  }
 }
 // Merge small parts into the nearest large piece they overlap horizontally (or the nearest overall).
 const largest=comps.reduce((m,c)=>Math.max(m,c.area),0),parent=comps.map((_,i)=>i)
 const big=comps.map((c,i)=>i).filter(i=>comps[i]!.area>=largest*.1)
 const centre=(c:typeof comps[number])=>[c.sx/c.area,c.sy/c.area] as const
 for(let i=0;i<comps.length;i++){
  if(big.includes(i)||!big.length)continue
  const c=comps[i]!,[cx,cy]=centre(c);let best=big[0]!,bestD=Infinity
  for(const b of big){const o=comps[b]!,[bx,by]=centre(o),overlap=Math.min(c.x1,o.x1)-Math.max(c.x0,o.x0);const d=(overlap>=0?0:1e6)+Math.hypot(cx-bx,cy-by);if(d<bestD){bestD=d;best=b}}
  parent[i]=best
 }
 // Order the surviving pieces in reading order, then fold any beyond the cap into their nearest kept piece.
 const roots=[...new Set(parent)]
 const rowHeight=Math.max(1,...roots.map(r=>comps[r]!.y1-comps[r]!.y0))*.6
 roots.sort((a,b)=>{const A=comps[a]!,B=comps[b]!,ra=Math.floor(centre(A)[1]/rowHeight),rb=Math.floor(centre(B)[1]/rowHeight);return ra-rb||centre(A)[0]-centre(B)[0]})
 const kept=roots.slice(0,ERODE_MAX_PIECES),index=new Map<number,number>()
 kept.forEach((r,i)=>index.set(r,i))
 for(const r of roots.slice(ERODE_MAX_PIECES)){const [cx,cy]=centre(comps[r]!);let best=0,bestD=Infinity;kept.forEach((k,i)=>{const [kx,ky]=centre(comps[k]!),d=Math.hypot(cx-kx,cy-ky);if(d<bestD){bestD=d;best=i}});index.set(r,best)}
 const pieceOf=(component:number)=>index.get(parent[component]!)!
 const boxes=kept.map(()=>({x0:w,y0:h,x1:0,y1:0,sx:0,sy:0,area:0}))
 const out=new Uint8Array(n*4)
 for(let i=0;i<n;i++){
  out[i*4+2]=coverage[i]!
  if(label[i]!<0)continue
  const p=pieceOf(label[i]!),b=boxes[p]!,x=i%w,y=(i-x)/w
  out[i*4]=p+1;b.area++;b.sx+=x;b.sy+=y;if(x<b.x0)b.x0=x;if(x>b.x1)b.x1=x;if(y<b.y0)b.y0=y;if(y>b.y1)b.y1=y
 }
 // Two-pass chamfer (3-4) distance from the nearest pixel outside the pixel's own piece.
 const dist=new Float32Array(n),big4=1e9
 for(let i=0;i<n;i++)dist[i]=out[i*4]?big4:0
 const relax=(i:number,j:number,cost:number)=>{if(out[j*4]!==out[i*4])dist[i]=Math.min(dist[i]!,cost);else dist[i]=Math.min(dist[i]!,dist[j]!+cost)}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!out[i*4])continue;if(x>0)relax(i,i-1,3);if(y>0){relax(i,i-w,3);if(x>0)relax(i,i-w-1,4);if(x<w-1)relax(i,i-w+1,4)}if(x===0||y===0)dist[i]=Math.min(dist[i]!,3)}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!out[i*4])continue;if(x<w-1)relax(i,i+1,3);if(y<h-1){relax(i,i+w,3);if(x<w-1)relax(i,i+w+1,4);if(x>0)relax(i,i+w-1,4)}if(x===w-1||y===h-1)dist[i]=Math.min(dist[i]!,3)}
 let max=0;for(let i=0;i<n;i++)if(dist[i]!<big4&&dist[i]!>max)max=dist[i]!
 for(let i=0;i<n;i++)if(out[i*4])out[i*4+1]=Math.round(Math.min(1,dist[i]!/Math.max(3,max))*255)
 const pieces=boxes.map(b=>({x0:b.x0/w,y0:b.y0/h,x1:(b.x1+1)/w,y1:(b.y1+1)/h,cx:b.area?b.sx/b.area/w:.5,cy:b.area?b.sy/b.area/h:.5,area:b.area/n}))
 return {data:out,width:w,height:h,pieces,opaque,preparationMs:Math.round(performance.now()-started)}
}

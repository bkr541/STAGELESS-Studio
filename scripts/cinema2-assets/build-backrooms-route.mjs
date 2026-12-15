import { mkdir, writeFile } from 'node:fs/promises'
import { backroomsNavigation } from './backrooms-navigation.mjs'

const g=await backroomsNavigation(),size=g.walkable.length
// A distance field keeps the walker in open space rather than hugging partitions.
const clearance=new Int16Array(size).fill(1000),queue=[]
for(let i=0;i<size;i++)if(!g.walkable[i]){clearance[i]=0;queue.push(i)}
for(let k=0;k<queue.length;k++)for(const d of [-1,1,-g.width,g.width]){
 const i=queue[k]+d
 if(i>=0&&i<size&&clearance[i]>clearance[queue[k]]+1){clearance[i]=clearance[queue[k]]+1;queue.push(i)}
}
const distance=(a,b)=>Math.hypot(...g.toPoint(a).map((v,k)=>v-g.toPoint(b)[k]))
const goals=[g.start]
const candidates=[...g.reachable].filter(i=>clearance[i]>=4)
for(const axis of [0,1])for(const direction of [-1,1]){
 const extreme=candidates.reduce((a,b)=>direction*g.toPoint(a)[axis]>direction*g.toPoint(b)[axis]?a:b)
 if(!goals.includes(extreme))goals.push(extreme)
}
while(true){
 let best=-1,score=3
 for(const i of candidates){const d=Math.min(...goals.map(j=>distance(i,j)));if(d>score){score=d;best=i}}
 if(best<0)break
 goals.push(best)
}
// Deterministic nearest-neighbour tour, followed by 2-opt to remove crossings.
const order=[goals.shift()]
while(goals.length){goals.sort((a,b)=>distance(order.at(-1),a)-distance(order.at(-1),b));order.push(goals.shift())}
for(let pass=0;pass<8;pass++)for(let i=1;i<order.length-1;i++)for(let j=i+1;j<order.length;j++){
 const a=order[i-1],b=order[i],c=order[j],d=order[(j+1)%order.length]
 if(distance(a,c)+distance(b,d)<distance(a,b)+distance(c,d)-.01)order.splice(i,j-i+1,...order.slice(i,j+1).reverse())
}
function path(start,end){
 const cost=new Float64Array(size).fill(Infinity),previous=new Int32Array(size).fill(-1),open=new Set([start]);cost[start]=0
 while(open.size){
  let current=-1,best=Infinity
  for(const i of open){const f=cost[i]+distance(i,end);if(f<best){best=f;current=i}}
  if(current===end){const route=[end];while(route.at(-1)!==start)route.push(previous[route.at(-1)]);return route.reverse()}
  open.delete(current)
  for(const next of g.neighbors(current)){
   const value=cost[current]+g.step*(1+3/(clearance[next]*clearance[next]))
   if(value<cost[next]){cost[next]=value;previous[next]=current;open.add(next)}
  }
 }
 throw Error('Disconnected route')
}
const gridRoute=[]
for(let i=0;i<order.length;i++)gridRoute.push(...path(order[i],order[(i+1)%order.length]).slice(0,-1))
const safeLine=(a,b)=>{
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.ceil(length/.08)
 for(let i=0;i<=steps;i++){
  const x=Math.round((a[0]+(b[0]-a[0])*i/steps-g.minX)/g.step),z=Math.round((a[1]+(b[1]-a[1])*i/steps-g.minZ)/g.step)
  if(!g.walkable[z*g.width+x])return false
 }
 return true
}
const simplified=[g.toPoint(gridRoute[0])]
for(let i=0;i<gridRoute.length-1;){
 let j=i+1
 while(j+1<gridRoute.length&&distance(gridRoute[i],gridRoute[j+1])<5&&safeLine(g.toPoint(gridRoute[i]),g.toPoint(gridRoute[j+1])))j++
 simplified.push(g.toPoint(gridRoute[j]));i=j
}
// Dense knots bound Catmull-Rom corner overshoot, including the closing seam.
const positions=[]
for(let i=0;i<simplified.length;i++){
 const a=simplified[i],b=simplified[(i+1)%simplified.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6)
 for(let j=0;j<n;j++)positions.push([+(a[0]+(b[0]-a[0])*j/n).toFixed(4),1.5,+(a[1]+(b[1]-a[1])*j/n).toFixed(4)])
}
const route={gridStep:g.step,bodyClearance:g.radius,reachableCells:g.reachable.size,goalCount:order.length,positions}
await writeFile('src/components/vyzualz/cinema2/modules/backrooms/BackroomsRoute.generated.json',JSON.stringify(route)+'\n')
await mkdir('artifacts/backrooms',{recursive:true})
await writeFile('artifacts/backrooms/navigation-route.json',JSON.stringify({goals:order.map(g.toPoint),simplified,route},null,2))
console.log(JSON.stringify({knots:positions.length,goals:order.length,reachableCells:g.reachable.size}))

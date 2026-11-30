export const CENTRIFUGE_LAYOUT = Object.freeze({
  center: [0,5.6,0], rotorForward:1.25, room: [18,11.4,12], wallCurve:{radius:3.6,startX:5.2,centerZ:.5,backZ:-3.1,sideX:8.8,frontZ:5,thickness:.18}, stator: { radius:5.12,width:.46,depth:.68 },
  rings: [
    {name:'outer',radius:4.37,width:.64,depth:1.08,axis:'y',tilt:.55,roll:.55},
    {name:'middle',radius:3.55,width:.60,depth:.94,axis:'x',tilt:.55,roll:-.8},
    {name:'inner',radius:2.72,width:.52,depth:.82,axis:'y',tilt:.45,roll:.6},
  ], hubRadius:1.2, bladeRadius:2.2, blades:16, sectors:24,
})

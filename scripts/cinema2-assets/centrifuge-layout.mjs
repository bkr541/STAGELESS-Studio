export const CENTRIFUGE_LAYOUT = Object.freeze({
  center: [0,5.6,0], rotorForward:1.25, room: [18,11.4,12], wallCurve:{radius:3.6,startX:5.2,centerZ:.5,backZ:-3.1,sideX:8.8,frontZ:5,thickness:.18}, stator: { radius:5.48,width:.90,depth:.94 },
  rings: [
    {name:'outer',radius:4.40,width:.74,depth:1.22,axis:'y',tilt:.82,roll:-1.05},
    {name:'middle',radius:3.43,width:.58,depth:.94,axis:'x',tilt:.55,roll:.35},
    {name:'inner',radius:2.57,width:.52,depth:.82,axis:'y',tilt:.45,roll:-.18},
  ], hubRadius:1.2, bladeRadius:2.02, blades:16, sectors:24,
})

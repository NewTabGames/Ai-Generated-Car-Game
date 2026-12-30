// The wish list's cars (wish() in vehicle.js) on every kind of tyre - as they come, road, off-road, sand paddles, drag wheels - on every kind of
// ground: each has all five, gets going, and goes round a corner without going over. (4 s flat out from a standstill, then 3 s of turning. How far it
// gets in mud and sand is only printed: on slicks that's nowhere.) node test/wish-tyres-test.js [id,id]
const V = require('../src/vehicle.js'), h = 1 / 120, ids = process.argv[2] ? process.argv[2].split(',') : Object.keys(V.CARS).filter((id) => V.CARS[id].wish);const up=v=>1-2*(v.qx*v.qx+v.qz*v.qz);
const G=s=>({C:{WATER_LEVEL:-1e4},ground(x,z,o){o.h=0;o.nx=0;o.ny=1;o.nz=0;o.surface=s;return o},collidersNear(x,z,r,c,b){c.length=0;b.length=0}});
const N=['asphalt','gravel','grass','dirt','mud','prepped','sand'];let bad=0;
for(const id of ids){const s=V.CARS[id].spec,f=s.frontTire,r=s.rearTire,sets={stock:{front:f,rear:r},road:V.ROAD_PKG(f,r),off:V.OFFROAD_PKG(id),sand:V.SAND_PKG(f,r,s),drag:V.DRAG_PKG(f,r)};
for(const k in sets){const p=sets[k];if(!p||!V.TIRES[p.front]||!V.TIRES[p.rear]){console.log(id,k,'MISSING');bad++;continue}
const out=[];for(const g of [0,2,3,4,5,6]){const v=new V.Vehicle(G(g),JSON.parse(JSON.stringify(s)));v.setTransmission('auto');v.setTires(p.front,p.rear);v.applySpec();v.reset(0,0,0,0,-1);v.running=true;v.eOmega=s.idleRpm/9.549;v.park=false;v.gear=1;v.tcMode=1;for(const w of v.wheels)w.temp=35;
for(let t=0;t<4;t+=h){v.input.throttle=1;v.step(h)}const d=-v.pz;let gl=0,n=0,over=false;for(let t=0;t<3;t+=h){v.input.throttle=v.forwardSpeed<14?.4:0;v.input.brake=v.forwardSpeed>16?.5:0;v.input.steer=Math.min(.35,t*.3);v.step(h);if(t>1.6){gl+=Math.abs(v.gLat);n++}if(up(v)<.5)over=true}
if(!isFinite(v.px+d)){out.push(N[g]+' NaN');bad++}else{if(over||(g!==4&&g!==6&&d<8)){bad++;out.push(N[g]+(over?' OVER':' STUCK '+d.toFixed(0)))}else out.push(N[g]+' '+d.toFixed(0)+'m '+(gl/n).toFixed(2)+'g')}}
console.log(id.padEnd(10),k.padEnd(6),out.join(' · '))}}console.log(bad ? bad + ' failed' : 'wish list tyres: all good'); process.exit(bad ? 1 : 0);

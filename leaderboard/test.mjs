import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./drizzle/0000_times.sql',import.meta.url),'utf8'));
const DB={prepare(sql){
  const stmt=db.prepare(sql);
  return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})}}};
}};
const url='https://example.org/times',origin='https://lazydoggo123.github.io';
async function post(score,source=origin){
  const body=JSON.stringify(score);
  return worker.fetch(new Request(url,{method:'POST',body,headers:{Origin:source,'Content-Length':String(body.length)}}),{DB});
}
async function get(filter=''){
  const response=await worker.fetch(new Request(url+filter),{DB});
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  return response.json();
}
const run={map:0,car:0,paint:0,tag:'ROADRUNNER',ms:81000,clear:14,total:15,rev:0};
const first={...run,key:'a'.repeat(32)};
assert.equal((await post(first,'https://example.org')).status,403);
for(const change of [{tag:'<X>'},{ms:1},{total:30},{car:99},{clear:16},{tag:'W'.repeat(16)}]){
  assert.equal((await post({...first,...change})).status,400);
}
assert.deepEqual(await get(),[]);
const id=(await (await post(first)).json()).id;
assert.equal((await (await post({...first,tag:'NEWALIAS',rev:1})).json()).id,id);
await post(first);
assert.deepEqual(await get(),[{id,tag:'NEWALIAS',paint:0,car:0,ms:81000,clear:14,total:15}]);
for(let i=0;i<8;i++)await post({...run,tag:'CAR'+i,key:String(i).repeat(32),car:1,ms:85000-i*1000});
assert.deepEqual((await get()).map(r=>r.tag),['CAR7','CAR6','CAR5','NEWALIAS','CAR4']);
assert.equal((await get('?car=1')).length,5);
assert.equal((await get('?car=0')).length,1);
assert.deepEqual(await get('?map=1'),[]);
assert.equal(db.prepare('SELECT count(*) AS n FROM finishes').get().n,9);
console.log('Passed shared results, top five, ties, filters, private keys, edits, retries and validation');

// Exercise the actual game handlers with independent browser storage and the same test database.
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const game=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
new Function(game);
const section=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));
const client=new Function('localStorage','fetch','document','location','addEventListener','setInterval',`
 const $=id=>document.getElementById(id),maps=[{name:'A'},{name:'B'}],cars=[{name:'GT'},{name:'R'}],
  colors=[1],lengths=[3000,4000],fleet={equipped:0},carArt=()=>'',obstacles=Array(23);
 let elapsed=90,mapIndex=1,colorIndex=0,hits=1,playing=false,shopping=false;
 ${section('function getData(key)','const prefs=')}
 ${section('const boardKey=', 'let shopping=')}
 return {recordFinish,renderBoard,topFive,waiting:()=>syncing,queue:()=>pendingRuns.size,
  edit(tag){const field=$('driverTag');field.value=tag;field.oninput({target:field});field.onblur({target:field})}};
`);
function player(storage={},online=true){
 const element=()=>({children:[],dataset:{},maxLength:15,setAttribute(){},prepend(){},append(){},
  appendChild(child){this.children.push(child)},replaceChildren(){this.children=[]},
  insertRow(){const row=element();this.appendChild(row);return row},
  insertCell(){const cell=element();this.appendChild(cell);return cell}});
 const elements={},dom={createElement:element,getElementById:id=>elements[id]??=element()};
 const local={getItem:key=>local[key],setItem:(k,v)=>local[k]=v,removeItem:k=>delete local[k],...storage};
 const fetch=async (target,opts)=>{
  if(!online)throw Error('Offline');
  if(opts.body)return post(JSON.parse(opts.body));
  return worker.fetch(new Request(target),{DB});
 };
 const api=client(local,fetch,dom,{origin},()=>{},()=>{});
 return {...api,local,elements,async wait(){while(api.waiting())await new Promise(r=>setImmediate(r))}};
}
const alice=player({'open-road-gt:times:v1':JSON.stringify({tag:'PRIVATE',runs:[]})});
alice.recordFinish();
assert.match(alice.elements.driverTag.value,/^RACER\d{5}$/);
alice.edit('first');
await alice.wait();
const bob=player({},false);
bob.recordFinish();bob.edit('second');await bob.wait();
assert.equal(bob.queue(),1);
await bob.renderBoard();
assert.equal(bob.elements.boardScope.textContent,'Local top five');
const reopened=player(bob.local);
await reopened.wait();
assert.equal(reopened.queue(),0);
const viewer=player();
viewer.elements.courses.children[1].onclick();
await viewer.renderBoard();
assert.equal(viewer.elements.boardScope.textContent,'Global top five');
assert.deepEqual(viewer.elements.places.children.map(row=>row.children[1].textContent),['FIRST','SECOND','—','—','—']);
assert.equal(viewer.topFive(1,0).length,0);
console.log('Passed separate browsers, private tag migration, offline retry, public rendering and personal best isolation');

for(const car of [12,13,14]){
  const max=[403.2,502.8,520.8][car-12];
  const score={...first,car,key:String(car).repeat(16),ms:Math.ceil(3000*3600/max*.95)};
  assert.equal((await post({...score,ms:Math.floor(score.ms*.7)})).status,400);
  assert.equal((await post(score)).status,200);
  assert.equal((await get('?car='+car))[0].car,car);
}
async function gifts(body,source=origin){
  return worker.fetch(new Request('https://example.org/gifts',{method:'POST',body,
    headers:{Origin:source,'Content-Length':String(body.length)}}),
    {DB,GIFT_1122334455667788:'eclipse, ion, invalid'});
}
assert.deepEqual(await (await gifts('1122334455667788')).json(),['ion','eclipse']);
assert.deepEqual(await (await gifts('1122334455667789')).json(),[]);
assert.equal((await gifts('1122334455667788','https://example.org')).status,403);
assert.equal((await gifts('invalid')).status,400);
console.log('Passed special car times and developer gift isolation');

const garage=new Function('assert',`
 ${section('const cars=[','const original=new THREE.Group()')}
 const wins=Array(12).fill(0),fleet={owned:[0],credits:100000,equipped:0};
 ${section('const editionBonus=', 'const partName=')}
 for(const stage of [0,3]){
  fleet.mods=cars.map(()=>Array(5).fill(stage));
  cars.forEach((c,i)=>{
   const tuned=tunedCar(i),bonus=i<12?1:1.2;
   const close=(a,b)=>assert(Math.abs(a-b)<1e-8);
   close(tuned.kmh,(c.kmh+stage*18)*bonus);
   close(tuned.power,c.power*(1+.05*stage)*bonus);
   close(tuned.turn,c.turn*(1+.04*stage)*bonus);
   close(tuned.trail,c.trail*bonus);
   close(tuned.grip,(1+.06*stage)*bonus);
   close(tuned.braking,(1+.12*stage)*bonus);
   assert(tuned.kmh<=speedLimit&&tuned.turn<=turnLimit&&tuned.trail<=trailLimit);
  });
 }
 const freeCars=false,shopping=true,persist=()=>{},wallet=()=>{},checkGifts=()=>{};
 let browsing=0;
 ${section('function trophyCount(', 'const garageKey=')}
 ${section('function chooseCar()', 'function payPrize()')}
 for(browsing of [12,13,14])chooseCar();
 assert.deepEqual(fleet.owned,[0]);
 assert.deepEqual(unlockSpecials(),[]);
 wins[0]=1;
 assert.deepEqual(unlockSpecials(),['Tempest R']);
 wins[0]=wins[1]=3;wins[2]=2;
 assert.deepEqual(unlockSpecials(),[]);
 wins[2]=3;
 assert.deepEqual(unlockSpecials(),['Ion LM']);
 wins.fill(3);
 assert.deepEqual(unlockSpecials(),[]);
 assert.deepEqual(unlockSpecials(['eclipse']),['Eclipse']);
 assert.deepEqual(unlockSpecials(['eclipse']),[]);
 assert.deepEqual(fleet.owned,[0,12,13,14]);
 assert.equal(fleet.credits,100000);
 const reward={},$=()=>reward,format=String,mapIndex=0,routePayout=()=>400,obstacles=Array(15);
 let currentCar,prize,hits;
 ${section('function payPrize()', "$('buy').onclick=")}
 for(let i=0;i<cars.length;i++){
  currentCar=tunedCar(i);
  for(const [podium,missed,subtotal,extra] of [[0,15,400,60],[0,0,550,83],[250,0,800,120],[750,5,1250,188]]){
   prize=podium;hits=missed;
   const before=fleet.credits;
   payPrize();
   assert.equal(fleet.credits-before,subtotal+(i>=12?extra:0));
   assert.equal(reward.textContent.includes('15%'),i>=12);
  }
 }
`);
garage(assert);
console.log('Passed purchase blocks, distinct Pro wins, prior trophies and one-time gift claims');
console.log('Passed finish payouts for all 15 cars including dodge, podium and rounding cases');

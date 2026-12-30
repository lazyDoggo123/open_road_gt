const origin = 'https://lazydoggo123.github.io';
const lengths = [3000,4000,5000,3500,4500,5500,4000,6000,5000,5500,6500,7000];
const obstacles = [15,23,32,19,27,36,23,40,31,33,38,38];
// Maximum speeds include all three engine/turbo stages and the special edition bonus.
const maxSpeeds = [216,205,246,198,270,225,210,255,300,326,355,390,282,365,380]
  .map((speed,i)=>(speed+54)*(i>=12?1.2:1));
const between = (x,min,max) => Number.isSafeInteger(x) && x>=min && x<=max;
function valid(s) {
  return s && between(s.map,0,lengths.length-1) && between(s.car,0,maxSpeeds.length-1)
    && between(s.paint,0,8) && s.total===obstacles[s.map] && between(s.clear,0,s.total)
    // Allow fully upgraded cars and some leeway for cutting corners.
    && between(s.ms, lengths[s.map]*3600/maxSpeeds[s.car]*.85, 86400000)
    && typeof s.tag==='string' && /^[A-Z0-9]{1,15}$/.test(s.tag)
    && typeof s.key==='string' && /^[a-f0-9]{32}$/.test(s.key) && between(s.rev,0,1000000);
}
function reply(body,status=200) {
  return Response.json(body,{status,headers:{
    'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
  }});
}
async function handle(request,env) {
  const db=env.DB;
  const url = new URL(request.url);
  if(url.pathname==='/' && request.method==='GET') return Response.redirect(origin+'/open_road_gt/',302);
  // Only the developer can configure gifts. Never expose another garage's grants.
  if(url.pathname==='/gifts'){
    if(request.method!=='POST')return reply({error:'Unsupported method'},405);
    if(request.headers.get('Origin')!==origin)return reply({error:'Invalid origin'},403);
    if(Number(request.headers.get('Content-Length'))!==16)return reply({error:'Invalid garage'},400);
    const garage=await request.text();
    if(!/^[A-F0-9]{16}$/.test(garage))return reply({error:'Invalid garage'},400);
    const gifts=(env['GIFT_'+garage]||'').split(',').map(name=>name.trim());
    return reply(['tempest','ion','eclipse'].filter(name=>gifts.includes(name)));
  }
  if(url.pathname!=='/times') return reply({error:'Not found'},404);
  if(request.method==='GET') {
    const map = Number(url.searchParams.get('map')??0);
    const car = Number(url.searchParams.get('car')??-1);
    if(!between(map,0,lengths.length-1)||!between(car,-1,maxSpeeds.length-1)) return reply({error:'Unknown filter'},400);
    const query = db.prepare('SELECT id,car,paint,tag,ms,dodged AS clear,total FROM finishes WHERE map=?'+
      (car===-1?'':' AND car=?')+' ORDER BY ms,id LIMIT 5');
    const {results} = await (car===-1?query.bind(map):query.bind(map,car)).all();
    return reply(results);
  }
  if(request.method!=='POST') return reply({error:'Unsupported method'},405);
  if(request.headers.get('Origin')!==origin) return reply({error:'Invalid origin'},403);
  if(!request.headers.get('Content-Type')?.startsWith('text/plain')||
     !between(Number(request.headers.get('Content-Length')),1,512)) return reply({error:'Invalid payload'},400);
  const s = await request.json().catch(()=>null);
  if(!valid(s)) return reply({error:'Invalid finish'},400);
  // Retries keep the same private key. Only the public tag can change.
  const row = await db.prepare(`
    INSERT INTO finishes(edit_key,map,car,paint,tag,ms,dodged,total,revision)
    VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(edit_key) DO UPDATE SET
      tag=CASE WHEN excluded.revision>revision THEN excluded.tag ELSE tag END,
      revision=max(revision,excluded.revision)
    RETURNING id
  `).bind(s.key,s.map,s.car,s.paint,s.tag,s.ms,s.clear,s.total,s.rev).first();
  return reply({id:row.id});
}
export default {
  async fetch(request,env) {
    try { return await handle(request,env) }
    catch { return reply({error:'Leaderboard temporarily unavailable'},503) }
  }
};

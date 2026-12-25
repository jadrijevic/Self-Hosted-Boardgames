// Prövar nya låtar innan de läggs in i games/latlinjen/latar.js. Listan är en textfil med en låt per rad:
// år|artist|titel, och |* sist om barnen känner igen låten. För varje låt hämtas träffarna i Music Assistant
// (inspelningarna) och de tidigaste årtalen i MusicBrainz, att jämföra med årtalet i listan.
// Körs i containern på servern, där HA_URL och HA_TOKEN finns. LISTA är adressen till textfilen:
//
//   docker exec -i -e LISTA=<adress> boardgames node --input-type=module - < tools/latlinjen/prova-nya.mjs
//
// Svaret skrivs rad för rad som JSON i UT (förval /tmp/lat.out i containern). Inget ändras i Home Assistant.
import fs from 'node:fs'; 
const rows=(await (await fetch(process.env.LISTA)).text()).trim().split('\n').map(r=>r.split('|'));const UT=process.env.UT??'/tmp/lat.out';
const HA=process.env.HA_URL,T=process.env.HA_TOKEN,h={Authorization:'Bearer '+T,'Content-Type':'application/json'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const entry=(await (await fetch(HA+'/api/config/config_entries/entry',{headers:h})).json()).find(x=>x.domain==='music_assistant'&&x.state==='loaded').entry_id;
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const first=a=>a.split(/ & | feat\. /)[0];
const J=/\b(live|karaoke|instrumental|cover|remix|mix|tribute|acoustic|re-?recorded|sped up|slowed|version|edit|demo|workout)\b/i;
fs.writeFileSync(UT,'');const out=o=>fs.appendFileSync(UT,JSON.stringify(o)+'\n');
const ma=async()=>{for(let n=0;n<rows.length;n++){const [y,a,t]=rows[n];let c=[],err;try{const r=await fetch(HA+'/api/services/music_assistant/search?return_response',{method:'POST',headers:h,body:JSON.stringify({config_entry_id:entry,name:`${t} ${first(a)}`,media_type:['track'],limit:10}),signal:AbortSignal.timeout(30000)});if(!r.ok)err=r.status;else{const w=norm(first(a)),tt=norm(t.replace(/\(.*?\)/g,''))||norm(t);c=((await r.json()).service_response?.tracks??[]).filter(x=>(x.artists??[]).some(p=>norm(p.name).includes(w)||w.includes(norm(p.name)))).map(x=>({n:x.name,v:x.version||undefined,al:x.album?.name,ar:(x.artists??[]).map(p=>p.name).join(', '),u:x.uri.split('/').pop(),ok:norm(x.name).startsWith(tt)&&!J.test(x.name+' '+(x.version??''))})).sort((p,q)=>q.ok-p.ok).slice(0,3)}}catch(e){err=e.message}out({k:'ma',n,err,c});await sleep(900)}};
const mb=async()=>{for(let n=0;n<rows.length;n++){const [y,a,t]=rows[n];let d,err;for(let q=0;q<2&&!d;q++){try{const s=t.replace(/["\\]/g,'');const r=await fetch('https://musicbrainz.org/ws/2/recording?fmt=json&limit=100&query='+encodeURIComponent(`recording:"${s}" AND artist:"${first(a)}"`),{headers:{'User-Agent':'latlinjen-arskoll/1.0'},signal:AbortSignal.timeout(20000)});if(r.ok){d=((await r.json()).recordings??[]).map(x=>x['first-release-date']?.slice(0,4)).filter(Boolean).sort().slice(0,3)}else err=r.status}catch(e){err=e.message}await sleep(1100)}out({k:'mb',n,err:d?undefined:err,d})}};
await Promise.all([ma(),mb()]);out({k:'klar'});

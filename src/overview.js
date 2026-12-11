import {fetchFeed,feedFreshness} from './lib/feed.js';
import {formatUTCWindow} from './lib/presentation.js';
import {archiveEmptySince,compactRoomText} from './lib/navigation.js';
const RAW='https://raw.githubusercontent.com/wyc4t/proofline-technocore/archive-data/',byId=id=>document.getElementById(id),n=x=>x==null?'—':Number(x).toLocaleString('en-US'),p=x=>x==null?'—':Math.round(x)+'%';
let captures=[];
const json=fetchFeed;
async function refreshOverview(){
const figures=json(RAW+'stats/latest.json').then(s=>{const k=s.rooms.kibble;if(!k?.jobs||!k?.outcomes)throw Error('Invalid statistics');byId('sJobs').textContent=n(k.jobs.records);byId('sResult').textContent=p(k.outcomes.with_result_pct);byId('sUseful').textContent=p(k.outcomes.with_useful_attestation_pct);byId('sUsefulOther').textContent=p(k.outcomes.with_useful_non_result_key_attestation_pct);byId('sReposted').textContent=p(k.jobs.reposted_share_pct);byId('sScope').textContent=formatUTCWindow(k.window_start,k.window_end);byId('sDetail').textContent=`${feedFreshness(s.generated_at)} · generated ${s.generated_at||'at an unknown time'} · ${k.complete?'No known gaps':'Has gaps · partial'} · ${k.covers_window_start&&k.covers_window_end?'window covered':'partial or unknown window coverage'} · observed ${formatUTCWindow(k.from_ts,k.to_ts)} · ${n(k.signatures?.valid)} signatures re-checked`}).catch(()=>{for(const id of ['sJobs','sResult','sUseful','sUsefulOther','sReposted'])byId(id).textContent='—';byId('sDetail').textContent='Archive figures unavailable. Use Refresh archive figures to retry.'});
const digest=json(RAW+'stats/daily/index.json').then(index=>{if(!Array.isArray(index.days))throw Error('Invalid digest');const d=[...index.days].sort((a,b)=>b.day.localeCompare(a.day))[0],k=d?.rooms?.kibble;byId('latestDay').textContent=d?`${d.day} UTC · ${k?.full_day?'full day':'partial day'} · ${n(k?.jobs)} jobs posted.`:'No daily digest is available yet.'}).catch(()=>byId('latestDay').textContent='Daily digest unavailable right now.');
await Promise.allSettled([figures,digest]);
}
byId('refreshOverview').onclick=async()=>{const button=byId('refreshOverview');button.disabled=true;try{await refreshOverview()}finally{button.disabled=false}};
refreshOverview();
async function status(){const texts=await Promise.all(['credence','kibble'].map(async room=>{try{const page=await json(`https://technocore.chat/r/${room}?format=json&limit=1`),msgs=page.messages||[];return compactRoomText({room,status:'ok',lastOkAt:Date.now(),roomEmpty:msgs.length===0&&Number(page.last_seq)===0,windowEnd:msgs.at(-1)?.ts},archiveEmptySince(captures,room))}catch{return `${room}: read delayed`}}));byId('roomStatus').textContent=texts.join(' · ')}
status();
fetchFeed(RAW+'captures.jsonl',{timeoutMs:15000,read:r=>r.text()}).then(t=>{captures=t.split('\n').filter(Boolean).map(JSON.parse)}).catch(()=>{});setInterval(status,60000);

import {grantPairBonus} from '../src/weapons/skin-choice.js';
import {openGift} from '../src/core/outbreak-gifts.js';
import {lifetime} from '../src/core/checkpoint.js';

// Both paths draw on the Worker with the same odds and duplicate rules.
export function draw(state,choice,now){
  const rolls=crypto.getRandomValues(new Uint32Array(5));
  return openGift(state.career,state.save.wallet,choice,rolls[choice.slot-1]/4294967296,now);
}
export function drawDue(state,now){
  const gifts=state?.career?.gifts;
  let changed=false;
  while(gifts?.pending?.[0]?.due<=now){
    const {level}=gifts.pending[0],ticket=gifts[level].opened+1;
    const slot=1+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*5/4294967296);
    const prize=draw(state,{level,ticket,slot},now);
    prize.automatic=true;
    (gifts.autoOpened??={})[level]=ticket;
    changed=true;
  }
  return changed;
}

// Keep a single, non-playable receipt for the latest run. Cleanup can discard
// the entire checkpoint without losing the ordering of a delayed final packet.
export function rememberRun(state){
  const r=state.run;
  if(r?.mode==='outbreak'||r?.mode==='echo'){
    state.finish={...(r.mode==='echo'?{mode:'echo'}:{}),id:r.id,level:r.level,wave:r.wave,at:r.waveAt??state.lastStart?.at,until:r.expiresAt};
  }
}
export function delayedResult(state,cmd,now){
  const r=state.finish;
  if(state.run||!r||r.id!==cmd.runId||r.level!==cmd.level)return false;
  // Only events recorded while the run was still valid count. Late wave
  // markers can complete a split upload but can never restore a checkpoint.
  const at=cmd.type==='wave'?cmd.at:cmd.time;
  if(!Number.isSafeInteger(at)||at<=0||at<r.at||at>now||at>=r.until)return false;
  if(cmd.type==='wave'&&cmd.wave===r.wave+1&&cmd.wave<16){
    r.wave=cmd.wave;
    r.at=at;
    r.until=Math.max(r.until,at+lifetime);
  }
  return cmd.type==='campaign'?r.wave===15:cmd.type==='campaignLoss'&&cmd.wave===r.wave;
}

// Use the same compare-and-swap for a reconnect and the scheduled Worker.
// Keep last_batch and revision intact so an offline client can still retry.
export async function settleDue(db,uid,row,state,now){
  let changed=drawDue(state,now);
  // Honor pairs bought before automatic delivery rolled out, even if the
  // player comes back later. Purchases after expiry have no such entitlement.
  if(row.updated_at && grantPairBonus(state.save.wallet,row.updated_at))changed=true;
  if(state.run?.expiresAt<=now){
    rememberRun(state);
    state.run=null;
    changed=true;
  }
  if(!changed)return true;
  const next=JSON.stringify(state);
  const result=await db.prepare('UPDATE players SET snapshot=?,updated_at=? WHERE uid=? AND revision=? AND snapshot=?')
    .bind(next,now,uid,row.revision,row.snapshot).run();
  if(!result.meta.changes)return false;
  row.snapshot=next;row.updated_at=now;
  return true;
}
export async function drawWaiting(db,now){
  // Bound D1 subrequests per scheduled invocation. The partial index visits
  // only users with a pending draw. A player returning sooner settles on read.
  for(let i=0;i<20;i++){
    const row=await db.prepare(`SELECT uid,revision,snapshot FROM players
      WHERE json_extract(snapshot,'$.career.gifts.pending[0].due')<=?
      ORDER BY json_extract(snapshot,'$.career.gifts.pending[0].due') LIMIT 1`).bind(now).first();
    if(!row)return;
    await settleDue(db,row.uid,row,JSON.parse(row.snapshot),now);
  }
}

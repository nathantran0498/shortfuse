import {drawWaiting} from './outbreak.js';

// Session lifetimes are measured on the Worker. A tab can renew its own lease,
// but two concurrent clients cannot both win the conditional upsert.
const ttl=90_000;
export const validLease='EXISTS (SELECT 1 FROM active_sessions WHERE uid=? AND session_id=? AND expires_at>?)';
export async function claim(db,uid,id,now){
  const result=await db.prepare(`INSERT INTO active_sessions(uid,session_id,expires_at) VALUES(?,?,?)
    ON CONFLICT(uid) DO UPDATE SET session_id=excluded.session_id,expires_at=excluded.expires_at
    WHERE active_sessions.session_id=excluded.session_id OR active_sessions.expires_at<=?`)
    .bind(uid,id,now+ttl,now).run();
  return result.meta.changes===1?ttl:0;
}
export async function release(db,uid,id){
  await db.prepare('DELETE FROM active_sessions WHERE uid=? AND session_id=?').bind(uid,id).run();
}
export async function cleanup(db,now=Date.now()){
  await db.prepare('DELETE FROM active_sessions WHERE expires_at<=?').bind(now).run();
  await db.prepare("UPDATE players SET snapshot=json_set(snapshot,'$.run',NULL) WHERE json_extract(snapshot,'$.run.expiresAt')<=?").bind(now).run();
  await drawWaiting(db,now);
}

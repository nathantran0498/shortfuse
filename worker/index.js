import {careerFromSave} from '../src/core/career.js';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {applyCommands,createPlayer} from './progress.js';

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export async function identity(token,project,keySet=keys){
  const {payload}=await jwtVerify(token,keySet,{
    algorithms:['RS256'],issuer:'https://securetoken.google.com/'+project,audience:project,
    requiredClaims:['sub','iat','exp','auth_time'],maxTokenAge:'1h',clockTolerance:15
  });
  if(!payload.sub || payload.sub.length>128 || typeof payload.sub!=='string' ||
     !Number.isInteger(payload.auth_time) || payload.auth_time>Date.now()/1000+15)throw Error('invalid identity');
  return payload;
}

const response=(data,status=200)=>Response.json(data,{status});
const error=(msg,status)=>response({error:msg},status);
const maxBytes=256*1024;
async function readBody(request){
  if(!request.headers.get('Content-Type')?.startsWith('application/json')||!request.body ||
     Number(request.headers.get('Content-Length'))>maxBytes)throw Error('invalid body');
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let text='',size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>maxBytes){await reader.cancel();throw Error('oversize');}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}
async function handle(req,env,verify){
  const path=new URL(req.url).pathname;
  if(path==='/health' && req.method==='GET'){
    await env.DB.prepare('SELECT revision FROM players LIMIT 1').first();
    return response({ok:true,projectId:env.FIREBASE_PROJECT_ID,careerVersion:1,outbreakGifts:1});
  }
  if(path!=='/v1/save')return error('not_found',404);
  if(!['GET','POST','PATCH'].includes(req.method))return error('method',405);
  const token=req.headers.get('Authorization')?.match(/^Bearer ([^ ]{1,8192})$/)?.[1];
  if(!token||!env.FIREBASE_PROJECT_ID)return error('auth',401);
  let user;
  try{user=await verify(token,env.FIREBASE_PROJECT_ID);}catch{return error('auth',401);}
  if(user.email_verified!==true || !user.email)return error('unverified',403);
  const uid=user.sub,db=env.DB,allowImport=env.ALLOW_GUEST_IMPORT==='true';
  const row=await db.prepare('SELECT revision,snapshot,last_batch,updated_at FROM players WHERE uid=?').bind(uid).first();
  const snapshot=row?JSON.parse(row.snapshot):null;
  const current=()=>response({revision:row?.revision??0,save:snapshot?.save??null,
    career:snapshot?(snapshot.career??careerFromSave(snapshot.save)):null,
    updatedAt:row?.updated_at??0,allowImport});
  if(req.method==='GET')return current();
  let input;
  try{input=await readBody(req);}catch{return error('body',400);}
  const now=Date.now(),conflict=()=>error('conflict',409);
  if(req.method==='POST'){
    if(row)return conflict();
    let initial;
    try{initial=createPlayer(input,allowImport);}catch{return error('invalid',422);}
    const result=await db.prepare('INSERT INTO players(uid,snapshot,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO NOTHING')
      .bind(uid,JSON.stringify(initial),now).run();
    return result.meta.changes===1?response({revision:1,save:initial.save,career:initial.career,updatedAt:now},201):conflict();
  }
  if(!row||!Number.isSafeInteger(input?.revision)||typeof input.batch!=='string'||
     !/^[a-f0-9-]{36}$/.test(input.batch))return error('batch',400);
  if(input.batch===row.last_batch && input.revision===row.revision-1)return current();
  if(input.revision!==row.revision)return conflict();
  let state;
  try{state=applyCommands(snapshot,input.commands);}catch{return error('invalid',422);}
  // The conditional UPDATE also protects against concurrent Workers in different regions.
  const result=await db.prepare('UPDATE players SET revision=revision+1,snapshot=?,last_batch=?,updated_at=? WHERE uid=? AND revision=?')
    .bind(JSON.stringify(state),input.batch,now,uid,row.revision).run();
  return result.meta.changes===1?response({revision:row.revision+1,save:state.save,career:state.career,updatedAt:now}):conflict();
}
export async function serve(req,env,verify=identity){
  const origin=req.headers.get('Origin');
  const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim());
  if(origin&&!allowed.includes(origin))return error('origin',403);
  let result;
  try{result=req.method==='OPTIONS'?new Response(null,{status:204}):await handle(req,env,verify);}
  catch{result=error('unavailable',503);}
  result.headers.set('Cache-Control','private, no-store');
  result.headers.set('Vary','Origin');
  if(origin){
    result.headers.set('Access-Control-Allow-Origin',origin);
    result.headers.set('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS');
    result.headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
  }
  return result;
}
export default {fetch:(req,env)=>serve(req,env)};

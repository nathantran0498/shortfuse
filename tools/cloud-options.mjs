// Allowlist browser fields. Never bundle an entire environment or service account.
export function options(raw){
  if(!raw?.trim())return null;
  const {apiKey,authDomain,projectId,appId,workerURL}=JSON.parse(raw);
  if(![apiKey,authDomain,projectId,appId,workerURL].every(s=>typeof s==='string'&&s.trim()===s&&s)||
     !/^[a-z0-9][a-z0-9-]+$/.test(projectId)||!/^[a-z0-9.-]+$/.test(authDomain)||
     !/^AIza[\w-]+$/.test(apiKey)||!/^\d+:\d+:web:[\w-]+$/.test(appId))throw Error('Check SHORTFUSE_CLOUD Firebase Web fields');
  const url=new URL(workerURL);
  if(url.origin+'/'!==url.href||!(url.protocol==='https:'||
    (url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname))))
    throw Error('Expected an HTTPS Worker origin');
  return {firebase:{apiKey,authDomain,projectId,appId},workerURL:url.origin};
}

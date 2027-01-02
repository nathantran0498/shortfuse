// ECHO 01 · Mission script. The host supplies confirmed sightings, finished
// interactions, combat results and group arrival events. No world or account data.
export const sentinelParts=['Turret','Pod_L','Pod_R','Sensor_L','Sensor_R'];
export const breachTiming={gate:3,relay:4,backup:25,shutter:3,download:45,vent:4,intermission:5};

export function createBreach(emit=()=>{}){
  const t=breachTiming;
  const s={
    phase:1,status:'active',route:null,warehouse:null,firstContact:null,
    stations:{A:true,B:true},backup:false,backupWait:0,
    connected:false,download:0,shutter:null,movingTo:null,travel:0,
    hp:100,broken:[],vent:0
  };
  const send=(type,detail={})=>emit({phase:s.phase,type,...detail});
  const active=n=>s.phase===n&&s.status==='active';
  const canCall=()=>s.status==='active'&&s.phase<=2&&s.firstContact&&s.stations.B;
  function reinforce(){
    if(!canCall()||s.backup||s.backupWait>0)return;
    s.backup=true;
    send('reinforcements',{from:'B',units:['Bulwark','Trooper']});
  }
  function cleared(){
    s.status='intermission';
    send('objective-complete',{shopDelay:t.intermission});
  }
  // Seconds of simulation time. The host pauses this clock during shop, pause
  // and cutscenes. The presence check is independent of who started the link.
  function tick(dt,{occupied=false}={}){
    if(s.status!=='active'||!Number.isFinite(dt)||dt<=0)return;
    if(s.phase<=2&&canCall()){
      s.backupWait=Math.max(0,s.backupWait-dt);
      reinforce();
    }
    if(active(3)&&s.connected){
      if(s.travel>0){
        s.travel=Math.max(0,s.travel-dt);
        if(!s.travel){
          s.shutter=s.movingTo;
          s.movingTo=null;
          send('shutter-closed',{side:s.shutter});
        }
      }
      if(!occupied)return;
      const old=s.download;
      s.download=Math.min(t.download,old+dt);
      if(old<15&&s.download>=15)send('replay',{source:s.firstContact});
      if(old<30&&s.download>=30)send('manifest',{units:['Engineer','Wasp']});
      if(s.download===t.download)cleared();
    }
    if(active(4))s.vent=Math.max(0,s.vent-dt);
  }
  function signal(type,value){
    if(s.status==='intermission'){
      // The host resolves local threats, the five-second countdown and shopping.
      if(type!=='shop-closed')return;
      s.phase++;s.warehouse=null;
      s.status='active';
      send('enter');
      reinforce();
      return;
    }
    if(s.status!=='active')return;
    if(type==='squad-wiped'){
      s.status='failed';
      return send('retry-or-exit');
    }
    if(s.phase<=2){
      if(type==='confirmed'&&!s.firstContact&&['camera','patrol','wasp'].includes(value)){
        if(value==='camera'&&!s.stations.A)return;
        s.firstContact=value;
        send('contact',{source:value,radio:s.stations.B});
        reinforce();
      }
      if(type==='backup-cleared'&&s.backup){
        s.backup=false;
        s.backupWait=t.backup;
      }
    }
    if(active(1)){
      if(type==='gate'&&['truck','override'].includes(value)&&!s.route)s.route=value;
      if(type==='rallied'&&s.route&&!s.warehouse)s.warehouse='defend';
      if(type==='captain-down'&&s.warehouse==='defend')s.warehouse='badge';
      if(type==='badge'&&s.warehouse==='badge')s.warehouse='reader';
      if(type==='reader'&&s.warehouse==='reader')cleared();
    }else if(active(2)){
      if(type!=='relay'||!['A','B'].includes(value)||!s.stations[value])return;
      s.stations[value]=false;
      send('relay-off',{id:value});
      if(!s.stations.A&&!s.stations.B)cleared();
    }else if(active(3)){
      if(type==='connect'&&!s.connected){
        s.connected=true;
        send('internal-security');
      }
      if(type==='close'&&s.connected&&['west','east'].includes(value)&&!s.travel&&s.shutter!==value){
        s.shutter=null;
        s.movingTo=value;
        s.travel=t.shutter;
      }
    }else if(active(4)){
      if(type==='rallied'&&!s.hp){
        s.status='complete';
        return send('transit',{chipsetChoices:2});
      }
      if(!s.hp)return;
      if(type==='break'&&sentinelParts.includes(value)&&!s.broken.includes(value)){
        s.broken.push(value);
        send('break-module',{id:value});
      }
      if(type==='pivot-complete'&&s.hp<35)s.vent=t.vent;
      // Relative hull health after damage, as reported by the combat system.
      if(type==='hull'&&Number.isFinite(value)&&value<s.hp){
        const before=s.hp;
        s.hp=Math.max(0,value);
        if(!s.hp){
          s.vent=0;
          return send('sentinel-defeated');
        }
        if(before>70&&s.hp<=70)send('mobile',{units:['Wasp']});
        if(before>=35&&s.hp<35)send('pivot');
      }
    }
  }
  return {
    tick,signal,
    resume(n,state){
      Object.assign(s,{phase:n-1,status:'intermission',stations:{A:n<3,B:n<3},backup:false,
        route:state.route,firstContact:state.firstContact,connected:n===4,download:n===4?45:0});
      signal('shop-closed');
    },
    get state(){return {...s,stations:{...s.stations},broken:[...s.broken]};},
    available:id=>active(4)&&s.hp>0&&sentinelParts.includes(id)&&!s.broken.includes(id)
  };
}

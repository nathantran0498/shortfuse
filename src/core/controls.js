import {playerStorage} from '../cloud/storage.js';
import {campaignName} from './game-labels.js';

// Action IDs match the original input codes so movement, abilities and the
// training range can consume the same logical keys.
export const groups={
  'Di chuyển':{KeyW:'Tiến',KeyS:'Lùi',KeyA:'Sang trái',KeyD:'Sang phải',Space:'Nhảy',ShiftLeft:'Đi êm',ControlLeft:'Ngồi'},
  'Trang bị':{Digit1:'Súng chính',Digit2:'Súng phụ',Digit3:'Cận chiến',Digit4:'Đặt / gỡ bom',KeyR:'Nạp đạn',KeyY:'Xem súng',KeyG:'Thả trang bị',KeyF:'Tương tác / nhặt'},
  'Kỹ năng':{KeyQ:'Kỹ năng Q',KeyC:'Kỹ năng C',KeyE:'Kỹ năng E',KeyX:'Chiêu cuối'},
  'Trận đấu':{KeyB:'Mua / đổi súng',Tab:'Bảng điểm',KeyV:'Thoại chiến thuật'},
  [campaignName]:{Digit5:'Túi cứu thương'},
  'Ngắm bằng phím':{ArrowUp:'Lên',ArrowDown:'Xuống',ArrowLeft:'Trái',ArrowRight:'Phải'}
};
const actions=Object.values(groups).flatMap(Object.keys);
export const defaultKeys=Object.fromEntries(actions.map(key=>[key,key]));
export const defaultSight={offset:4,thickness:2,length:6,dot:true,size:2};
export const limits={offset:[0,24],thickness:[1,8],length:[1,24],size:[1,14]};
const labels={ControlLeft:'Ctrl',ShiftLeft:'Shift',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/'};
export const normalizeKey=code=>code.replace(/^(Shift|Control)Right$/,'$1Left').replace(/^Numpad([0-9])$/,'Digit$1');
export const allowedKey=code=>typeof code==='string' && (Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Tab|Space|CapsLock|Backspace|Insert|Delete|Home|End|PageUp|PageDown)$/.test(code));
export const displayKey=code=>labels[code]||code.replace(/^(Key|Digit)/,'');
export const optionsKey='shortfuse.controls';
export function cleanOptions(data) {
  const result={bindings:{...defaultKeys},sight:{...defaultSight},effects:100,voices:100,musicLevel:100};
  // Assign new actions a free key without resetting an older custom layout.
  const bindings={...data?.bindings};
  for(const action of ['KeyV','KeyY','Digit5']) if(!Object.hasOwn(bindings,action)) {
    const used=new Set(Object.values(bindings));
    bindings[action]=[action,'KeyZ','KeyT',...actions,'KeyU','KeyI','KeyO'].find(code=>!used.has(code));
  }
  const keys=actions.map(k=>bindings[k]);
  if(keys.every(allowedKey) && new Set(keys).size===actions.length)
    for(const k of actions) result.bindings[k]=bindings[k];
  for(const [k,[min,max]] of Object.entries(limits)) {
    const value=data?.sight?.[k];
    if(Number.isInteger(value) && value>=min && value<=max) result.sight[k]=value;
  }
  if(typeof data?.sight?.dot==='boolean') result.sight.dot=data.sight.dot;
  for(const k of ['effects','voices','musicLevel'])
    if(Number.isInteger(data?.[k]) && data[k]>=0 && data[k]<=100) result[k]=data[k];
  return result;
}
export function readOptions() {
  try {return cleanOptions(JSON.parse(playerStorage.getItem(optionsKey)));} catch {return cleanOptions();}
}
export const controls=readOptions();
export const keyLabel=action=>displayKey(controls.bindings[action]||action);
export let bindingRevision=0;
export function rebind(action,physical) {
  const code=normalizeKey(physical);
  if(!allowedKey(code) || !Object.hasOwn(defaultKeys,action)) return false;
  const other=actions.find(k=>controls.bindings[k]===code);
  if(other) controls.bindings[other]=controls.bindings[action];
  controls.bindings[action]=code;
  bindingRevision++;
  return true;
}
export function resetKeys() {
  controls.bindings={...defaultKeys};
  bindingRevision++;
}
export function actionCode(physical) {
  const code=normalizeKey(physical);
  return actions.find(k=>controls.bindings[k]===code) || (Object.hasOwn(defaultKeys,code)?'':code);
}

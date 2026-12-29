import {playerStorage,uid} from '../cloud/storage.js';
import {careerKey} from './career.js';

// Write the optimistic totals with the pending action. The Worker calculates
// them independently and replaces this copy when it acknowledges the batch.
export function careerEntries(apply){
  if(!uid)return [];
  const raw=playerStorage.getItem(careerKey);
  if(!raw)return [];
  const career=JSON.parse(raw);
  apply(career);
  return [[careerKey,JSON.stringify(career)]];
}
export const xpEntries=xp=>careerEntries(career=>{career.xp+=xp;});

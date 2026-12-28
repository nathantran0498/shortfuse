// A mount is specific to a single player or spectator rig. Keep it out of
// userData, which Three serializes when cloning an observer.
const mounts=new WeakMap();
export function setDeviceContact(rig,model,key,weight) {
  if(!weight || !model) {
    mounts.delete(rig);
    return;
  }
  let contact=mounts.get(rig);
  if(!contact) {
    contact={};
    mounts.set(rig,contact);
  }
  contact.model=model;
  contact.key=key;
  contact.weight=weight;
}
export const deviceContact=rig=>mounts.get(rig);

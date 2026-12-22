import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Scanned jackets and sleeves must stay closed. A UV seam duplicates
// vertices, so match position and skinning across both texture charts.
for(const hero of ['Dune','Suture','Bastion','Myth','Speare','Scout','Coda']) test(hero+' has closed, consistently wound seams after skinning and GLB export',()=>{
  const file=readFileSync(new URL(['Scout','Coda'].includes(hero)?'../models/'+hero+'.glb':'../models/Outfits.glb',import.meta.url));
  const end=20+file.readUInt32LE(12);
  const doc=JSON.parse(file.toString('utf8',20,end));
  const node=doc.nodes.find(n=>n.name===hero);
  function accessor(id) {
    const a=doc.accessors[id],view=doc.bufferViews[a.bufferView];
    const Type=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    const width=({SCALAR:1,VEC3:3,VEC4:4})[a.type];
    const bytes=file.byteOffset+end+8+(view.byteOffset??0)+(a.byteOffset??0);
    const stride=view.byteStride??width*Type.BYTES_PER_ELEMENT;
    return i=>new Type(file.buffer,bytes+i*stride,width);
  }

  const vertices=new Map(),edges=new Set();
  for(const {attributes,indices} of doc.meshes[node.mesh].primitives) {
    const fields=['POSITION','JOINTS_0','WEIGHTS_0'].map(k=>accessor(attributes[k]));
    const ids=Array.from({length:doc.accessors[attributes.POSITION].count},(_,i)=>{
      const key=fields.map(field=>field(i).join(',')).join('|');
      if(!vertices.has(key)) vertices.set(key,vertices.size);
      return vertices.get(key);
    });
    const index=accessor(indices);
    for(let i=0;i<doc.accessors[indices].count;i+=3) {
      const tri=[ids[index(i)[0]],ids[index(i+1)[0]],ids[index(i+2)[0]]];
      for(let j=0;j<3;j++) {
        const a=tri[j],b=tri[(j+1)%3];
        assert.notEqual(a,b,'Collapsed triangle');
        const key=a+','+b;
        if(edges.has(key)) assert.fail('Duplicate directed edge '+key);
        edges.add(key);
      }
    }
  }
  let open=0;
  for(const key of edges) {
    const comma=key.indexOf(',');
    if(!edges.has(key.slice(comma+1)+','+key.slice(0,comma))) open++;
  }
  assert.equal(open,0,'Unpaired edges in '+hero+' outfit');
});

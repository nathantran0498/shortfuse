// A silhouette gives one outline, not the hidden surfaces of a 3D model.
import {readFileSync,writeFileSync} from 'node:fs';
import {ExtrudeGeometry,Path,Shape,Vector2} from '../vendor/three.module.min.js';

const {regions,width,depth}=JSON.parse(readFileSync(0,'utf8'));
const points=regions.flat(2);
const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
const cx=(Math.min(...x)+Math.max(...x))/2,cy=(Math.min(...y)+Math.max(...y))/2;
const scale=width/(Math.max(...x)-Math.min(...x))/1000;
const path=loop=>loop.map(([u,v])=>new Vector2((u-cx)*scale,(cy-v)*scale));
const shapes=regions.map(([outer,...holes])=>{
  const shape=new Shape(path(outer));
  shape.holes=holes.map(loop=>new Path(path(loop)));
  return shape;
});
const g=new ExtrudeGeometry(shapes,{bevelEnabled:false,depth:depth/1000});
g.translate(0,0,-depth/2000);
g.computeBoundingBox();
const {position,normal}=g.attributes;
const pos=Buffer.from(position.array.buffer),norm=Buffer.from(normal.array.buffer);
const count=position.count;
if(!count || !position.array.every(Number.isFinite)) throw Error('Invalid silhouette');
const bin=Buffer.concat([pos,norm]);
const doc={asset:{version:'2.0',generator:'Shortfuse OpenCV blockout'},scene:0,scenes:[{nodes:[0]}],
  nodes:[{mesh:0,name:'Silhouette'}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1}}]}],
  buffers:[{byteLength:bin.length}],bufferViews:[
    {buffer:0,byteLength:pos.length},{buffer:0,byteOffset:pos.length,byteLength:norm.length}],
  accessors:[{bufferView:0,componentType:5126,count,type:'VEC3',min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()},
    {bufferView:1,componentType:5126,count,type:'VEC3'}]};
const json=JSON.stringify(doc);
const block=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4));
const ints=(...nums)=>Buffer.from(new Uint32Array(nums).buffer);
writeFileSync(process.argv[2],Buffer.concat([ints(0x46546c67,2,28+block.length+bin.length,block.length,0x4e4f534a),
  block,ints(bin.length,0x004e4942),bin]));
console.log(count/3,'triangles');

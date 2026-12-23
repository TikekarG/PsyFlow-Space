'use strict';
const {fail,clean}=require('./core.cjs');
const TYPES=['note','node','rect','ellipse','diamond','text','frame','pen','link'];
const COLORS=['yellow','lavender','mint','blue','pink','neutral','indigo'];
const ID=/^B-[a-f0-9]{24}$/;
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
function check(o){
 if(!o||!ID.test(o.id)||!TYPES.includes(o.type))fail('Invalid board object.');
 if(!COLORS.includes(o.color))fail('Invalid board color.');
 if(typeof o.text!=='string'||o.text.length>4000)fail('Invalid board text.');
 if(!finite(o.x,-200000,200000)||!finite(o.y,-200000,200000)||!finite(o.w,30,10000)||!finite(o.h,30,10000))fail('Invalid board dimensions.');
 if(o.type==='pen'){if(!Array.isArray(o.points)||o.points.length<2||o.points.length>2000||o.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(n=>finite(n,-200000,200000))))fail('Invalid pen stroke.');}
 if(o.type==='link'&&(!ID.test(o.from)||!ID.test(o.to)||o.from===o.to))fail('Invalid connector.');
 return Object.fromEntries(['id','type','color','text','x','y','w','h',...(o.type==='pen'?['points']:[]),...(o.type==='link'?['from','to']:[])].map(k=>[k,o[k]]));
}
function applyBoard(db,body,actor){
 const ops=body.ops;if(!Array.isArray(ops)||!ops.length||ops.length>100)fail('Expected 1 to 100 board operations.');
 const board=db.board, original=new Map(board.objects.map(o=>[o.id,structuredClone(o)])), byId=new Map(board.objects.map(o=>[o.id,o])), changed=[],seen=new Set();
 for(const op of ops){if(!op||!ID.test(op.id)||seen.has(op.id))fail('Invalid or repeated object ID.');seen.add(op.id);const old=byId.get(op.id);
 if(op.action==='create'){if(old)fail('Object already exists. Reload the board.',409);const o=check({...op.object,id:op.id});o.version=db.revision+1;byId.set(o.id,o);changed.push(o.id);}
 else if(op.action==='update'||op.action==='delete'){if(!old||old.version!==op.version)fail('Another editor changed this object. Reload and try again.',409);if(op.action==='delete'){byId.delete(op.id);changed.push(op.id);}else{const o=check({...old,...op.object,id:old.id,type:old.type});o.version=db.revision+1;byId.set(o.id,o);changed.push(o.id);}}
 else fail('Invalid board operation.');
 }
 // Deleting a node also removes its incident connectors. No orphan connectors.
 for(const [id,o] of byId)if(o.type==='link'&&(!byId.has(o.from)||!byId.has(o.to)||byId.get(o.from).type==='link'||byId.get(o.to).type==='link')){if(seen.has(id))fail('Connect two existing board objects.');byId.delete(id);changed.push(id);}
 if(byId.size>10000)fail('Board capacity reached.');board.objects=[...byId.values()];board.revision++;db.revision++;
 db.activity.unshift({id:(db.activity[0]?.id||0)+1,item_id:'BOARD',title:'Brainstorming canvas',actor,action:'Board edit',detail:`${changed.length} object${changed.length===1?'':'s'} changed`,created_at:new Date().toISOString()});
 return {revision:db.revision,board,changed,history:[...new Set(changed)].map(id=>({before:original.get(id)||null,after:byId.get(id)||null}))};
}
module.exports={applyBoard,check};

'use strict';
// PSYflow V1.2. Node.js 20+, no npm dependencies. One process per database.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {init,route,fail}=require('./core.cjs'),{applyBoard,check:checkBoardObject}=require('./board.cjs');
const root=__dirname, dbPath=path.resolve(process.env.PSYFLOW_DB||path.join(os.homedir(),'PSYflow_Data','workspace.json'));
const host=process.env.PSYFLOW_HOST||'127.0.0.1',port=Number(process.env.PORT||8080), backupDir=path.join(path.dirname(dbPath),'backups');
const argv=process.argv.slice(2),users=['hkotwal','gtikekar'],sessions=new Map(),peers=new Map(),attempts=new Map();
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
const local=['127.0.0.1','localhost','::1'].includes(host);
if(!local&&process.env.PSYFLOW_APPROVED_NETWORK!=='1'){console.error('Network binding requires PSYFLOW_APPROVED_NETWORK=1 after IT review. Use approved HTTPS.');process.exit(1)}
// Default credential verifier is generated offline. No plaintext in HTML or database.
const salt=Buffer.from('PSYflow4D-v1.2-credential','utf8');
const defaultHash=Buffer.from('57fae841a8577bea4b6aaffa7b6d3d669d576be941f3c6d67d7b2aef863bf054','hex');
const hashes=Object.fromEntries(users.map(u=>[u,process.env['PSYFLOW_PASSWORD_'+u.toUpperCase()]?crypto.scryptSync(process.env['PSYFLOW_PASSWORD_'+u.toUpperCase()],salt,32):process.env.PSYFLOW_ADMIN_PASSWORD?crypto.scryptSync(process.env.PSYFLOW_ADMIN_PASSWORD,salt,32):defaultHash]));
fs.mkdirSync(path.dirname(dbPath),{recursive:true});fs.mkdirSync(backupDir,{recursive:true});
const lockPath=dbPath+'.lock';let lockFd;
try{lockFd=fs.openSync(lockPath,'wx',0o600);fs.writeFileSync(lockFd,String(process.pid));}catch(e){console.error('Database is locked. Stop the other server. If it crashed, verify no process is using this database before removing '+lockPath);process.exit(1)}
function unlock(){try{fs.closeSync(lockFd);fs.unlinkSync(lockPath)}catch{}}
process.on('exit',unlock);for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>process.exit(0));
function readDb(p){const d=JSON.parse(fs.readFileSync(p,'utf8'));if(!d||!Number.isSafeInteger(d.revision)||d.revision<1||!Array.isArray(d.items)||!Array.isArray(d.comments)||!Array.isArray(d.activity)||d.items.some(x=>!x||typeof x.id!=='string'||!Number.isInteger(x.version))||new Set(d.items.map(x=>x.id)).size!==d.items.length)throw Error('Invalid workspace JSON. Restore a known-good backup; no reset was performed.');if(d.schema_version!=null&&(!Number.isInteger(d.schema_version)||d.schema_version>2||d.schema_version<1))throw Error('Database schema is newer or unsupported. Use the matching application version.');if(d.board!=null){if(!Number.isInteger(d.board.revision)||!Array.isArray(d.board.objects))throw Error('Invalid brainstorming data. No reset was performed.');const ids=new Set(d.board.objects.map(o=>o?.id));if(ids.size!==d.board.objects.length)throw Error('Duplicate brainstorming objects. No reset was performed.');for(const o of d.board.objects){checkBoardObject(o);if(!Number.isSafeInteger(o.version)||o.version<1)throw Error('Invalid board version.');if(o.type==='link'&&(!ids.has(o.from)||!ids.has(o.to)))throw Error('Invalid board connector.')}}if(d.audit!=null&&!Array.isArray(d.audit))throw Error('Invalid audit history. No reset was performed.');return d}
function migrate(d){d.schema_version=2;if(!d.board)d.board={revision:1,objects:[]};if(!d.audit)d.audit=[];return d}
function atomicWrite(p,content){const tmp=p+'.tmp-'+crypto.randomBytes(6).toString('hex');let fd;try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,content);fs.fsyncSync(fd);fs.closeSync(fd);fd=null;fs.renameSync(tmp,p);try{let dir=fs.openSync(path.dirname(p),'r');try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}}catch{}}finally{if(fd!=null)fs.closeSync(fd);try{fs.unlinkSync(tmp)}catch{}}}
function backup(label){if(!fs.existsSync(dbPath))return;const p=path.join(backupDir,`${label}-${stamp()}-${crypto.randomBytes(3).toString('hex')}.json`);atomicWrite(p,fs.readFileSync(dbPath));return p}
function persist(d){atomicWrite(dbPath,JSON.stringify(d,null,2))}
let db;
try{
 if(fs.existsSync(dbPath)){if(argv.includes('--init')||argv.includes('--import'))throw Error('A database already exists. Initialization/import refused to prevent overwriting progress. Start normally.');db=readDb(dbPath);if(db.schema_version!==2||!db.board||!db.audit){backup('pre-migration');db=migrate(db);persist(db)}else backup('startup');}
 else if(argv[0]==='--import'&&argv[1]){const imported=readDb(path.resolve(argv[1]));db=migrate(imported);persist(db);backup('imported')}
 else if(argv[0]==='--init'){db=migrate(init(JSON.parse(fs.readFileSync(path.join(root,'seed.json'),'utf8'))));persist(db);backup('initial')}
 else throw Error(`No database at ${dbPath}. To avoid a silent reset, startup stopped. Use --import "path/to/existing/workspace.json" or --init only for a NEW workspace.`);
}catch(e){console.error(e.message);process.exit(1)}
let lastBackup=Date.now();
function commit(next){if(Date.now()-lastBackup>15*60*1000){backup('checkpoint');lastBackup=Date.now()} // retain all checkpoint files; administrators manage retention
 // Keep a rolling previous committed revision and atomic current database.
 atomicWrite(path.join(path.dirname(dbPath),path.basename(dbPath,'.json')+'.previous.json'),fs.readFileSync(dbPath));persist(next);db=next;
}
function headers(res){res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")}
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
async function body(req){if(!(req.headers['content-type']||'').startsWith('application/json'))fail('Send JSON requests only.');let chunks=[],n=0;for await(const c of req){n+=c.length;if(n>1024*1024)fail('Request too large.',413);chunks.push(c)}let d;try{d=JSON.parse(Buffer.concat(chunks))}catch{fail('Invalid JSON.')}if(!d||typeof d!=='object'||Array.isArray(d))fail('Expected JSON object.');return d}
function auth(req){let token=(req.headers.authorization||'').replace(/^Bearer /,'');let s=sessions.get(token);if(!s||s.expires<Date.now())return null;return {...s,token}}
function activePeers(){let t=Date.now();for(const [id,p] of peers)if(t-p.seen>12000)peers.delete(id);for(const [id,s] of sessions)if(s.expires<t)sessions.delete(id);for(const [id,a] of attempts)if(a.until<t)attempts.delete(id);return [...peers.values()].map(({token,...p})=>p)}
function newSession(name,role){let token=crypto.randomBytes(32).toString('hex');sessions.set(token,{name,role,expires:Date.now()+12*3600000});return {user:name,role,token}}
const html=fs.readFileSync(path.join(root,'PSYflow_4D_Studio.html'));
const server=http.createServer(async(req,res)=>{headers(res);try{const url=new URL(req.url,'http://localhost'),p=url.pathname,m=req.method;
 if(m==='GET'&&['/','/index.html','/PSYflow_4D_Studio.html'].includes(p)){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)}if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(!p.startsWith('/api/'))fail('Not found.',404);if(req.headers['sec-fetch-site']==='cross-site')fail('Cross-site requests are blocked.',403);
 let user=auth(req);if(p==='/api/session'&&m==='GET')return reply(res,200,{user:user?.name||null,role:user?.role||null,key_required:true});let data=m==='GET'?{}:await body(req);
 if(p==='/api/login'&&m==='POST'){
 if(data.guest===true)return reply(res,200,newSession('Guest '+crypto.randomBytes(3).toString('hex').toUpperCase(),'guest'));
 const name=typeof data.name==='string'?data.name.trim().toLowerCase():'',pw=typeof data.key==='string'?data.key:'';let ip=req.socket.remoteAddress||'unknown';const k=ip;let a=attempts.get(k);if(a&&a.until>Date.now()&&a.count>=8)fail('Too many attempts. Try again in 5 minutes.',429);if(pw.length>256)fail('Invalid credentials.',403);let expected=users.includes(name)?hashes[name]:defaultHash,got=crypto.scryptSync(pw,salt,32);let equal=crypto.timingSafeEqual(got,expected);if(!users.includes(name)||!equal){if(!a||a.until<Date.now())a={count:0,until:Date.now()+300000};a.count++;attempts.set(k,a);fail('Invalid username or password.',403)}attempts.delete(k);return reply(res,200,newSession(name,'admin'))}
 if(!user)fail('Sign in to the workspace.',401);
 if(p==='/api/logout'&&m==='POST'){sessions.delete(user.token);for(const [id,p] of peers)if(p.token===user.token)peers.delete(id);return reply(res,200,{ok:true})}
 if(p==='/api/presence'&&m==='POST'){if(!/^[a-f0-9]{24}$/.test(data.id||''))fail('Invalid peer.');let c=data.cursor;let normal=c&&['card','lane','row','panel','content'].includes(c.kind)&&['dashboard','board','features','assets','activity','archive'].includes(c.view)&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=0&&c.x<=1&&c.y>=0&&c.y<=1;let brain=c&&c.kind==='canvas'&&c.view==='brainstorm'&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&Math.abs(c.x)<=200000&&Math.abs(c.y)<=200000;if(!normal&&!brain)c=null;else c={kind:c.kind,view:c.view,x:c.x,y:c.y,key:typeof c.key==='number'?c.key:String(c.key??'').slice(0,120)};let existing=peers.get(data.id);if(existing&&existing.token!==user.token)fail('Peer conflict.',409);peers.set(data.id,{id:data.id,name:user.name,role:user.role,seen:Date.now(),cursor:c,token:user.token});return reply(res,200,{peers:activePeers()})}
 if(m!=='GET'&&user.role!=='admin')fail('Guest access is view-only.',403);
 if(p==='/api/backup'&&m==='GET'){if(user.role!=='admin')fail('Editor access required.',403);res.setHeader('Content-Disposition','attachment; filename="PSYflow-workspace.json"');return reply(res,200,db)}
 if(p==='/api/brainstorm'&&m==='POST'){const next=structuredClone(db),r=applyBoard(next,data,user.name);next.audit.push({revision:next.revision,actor:user.name,at:new Date().toISOString(),kind:'board',changes:r.history});commit(next);return reply(res,200,r)}
 let next=m==='GET'?db:structuredClone(db),result=route(next,req.url,m,data,user.name);if(next.revision!==db.revision){const id=result.item?.id,before=db.items.find(x=>x.id===id)||null,after=next.items.find(x=>x.id===id)||null,newComments=next.comments.slice(db.comments.length);next.audit.push({revision:next.revision,actor:user.name,at:new Date().toISOString(),kind:'catalog',item_id:id,before,after,comments_added:newComments});commit(next);}if(p==='/api/state'){result.online=[...new Set([user.name,...activePeers().map(x=>x.name)])];if(result.items)result.board=db.board;}return reply(res,m==='POST'?201:200,result)
}catch(e){if(!e.status)console.error(e);if(!res.headersSent)reply(res,e.status||500,e.data||{error:'Changes could not be saved. Database was not reset. Please retry or contact the host administrator.'});else res.end()}});
server.listen(port,host,()=>console.log(`PSYflow 4D V1.2: http://${host}:${port}\nPersistent database: ${dbPath}\nGuests are read-only. Editors: ${users.join(', ')}.`));

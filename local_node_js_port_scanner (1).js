const net = require('net');
const fs = require('fs');
const args = process.argv.slice(2);
function argVal(key, def){const p = args.find(a=>a.startsWith('--'+key+'=')); if(!p) return def; return p.split('=')[1];}
function parsePorts(str){ if(!str) return []; const parts = str.split(',').map(s=>s.trim()).filter(Boolean); const out = new Set(); for(const p of parts){ if(p.includes('-')){ const [a,b]=p.split('-').map(x=>parseInt(x,10)); if(Number.isFinite(a)&&Number.isFinite(b)){ let s=Math.min(a,b), e=Math.max(a,b); for(let i=s;i<=e;i++) out.add(i); } } else { const n=parseInt(p,10); if(Number.isFinite(n)) out.add(n); } } return Array.from(out).filter(n=>n>=1&&n<=65535).sort((a,b)=>a-b); }
const host = (argVal('host','127.0.0.1')).trim();
if(!['127.0.0.1','localhost','::1'].includes(host)){
  console.error('Error: This tool only permits scanning localhost (127.0.0.1, ::1, or localhost).');
  process.exit(1);
}
const portsArg = argVal('ports','1-1024');
const concurrency = Math.max(1, parseInt(argVal('concurrency','200'),10));
const timeout = Math.max(50, parseInt(argVal('timeout','300'),10));
const outFile = argVal('out','scan-results.csv');
const ports = parsePorts(portsArg);
if(ports.length===0){ console.error('No valid ports parsed.'); process.exit(1); }
let done = 0;
const results = [];
function scanPort(port){ return new Promise(resolve=>{
  const socket = new net.Socket();
  let state = 'closed';
  const start = Date.now();
  const onDone = (s)=>{ if(socket) socket.destroy(); const elapsed = Date.now()-start; results.push({port, state:s, time:elapsed}); done++; process.stdout.write(`\r${done}/${ports.length} ports scanned`); resolve(); };
  socket.setTimeout(timeout);
  socket.once('connect',()=> onDone('open'));
  socket.once('timeout',()=> onDone('filtered'));
  socket.once('error',()=> onDone('closed'));
  socket.connect(port, host);
}); }
async function run(){
  const pool = [];
  let idx = 0;
  async function worker(){
    while(idx<ports.length){
      const p = ports[idx++];
      try{ await scanPort(p); }catch(e){ console.error('scan error',e); }
    }
  }
  for(let i=0;i<Math.min(concurrency, ports.length);i++) pool.push(worker());
  await Promise.all(pool);
  console.log('\nScan complete. Writing results to', outFile);
  const csv = ['Port,Status,ResponseTimeMs'].concat(results.map(r=>`${r.port},${r.state},${r.time}`)).join('\n');
  fs.writeFileSync(outFile,csv);
  console.log('Done.');
}
run().catch(e=>{ console.error(e); process.exit(1); });

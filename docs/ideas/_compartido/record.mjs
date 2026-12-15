import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path";
const { chromium } = createRequire("/home/user/BiBuru/package.json")("playwright-core");
const R="/home/user/BiBuru/docs/ideas", OUT="/tmp/claude-0/s/464795731784/scratchpad/vid";
const jobs=[]; for (const d of ["animaciones-a","animaciones-b"]) for (const f of fs.readdirSync(`${R}/${d}`).filter(f=>/^\d{3}-.*\.html$/.test(f)).sort()) jobs.push(`${R}/${d}/${f}`);
const b=await chromium.launch();
async function worker(){ while(jobs.length){ const p=jobs.shift(); const n=path.basename(p).slice(0,3);
  if (fs.existsSync(`${OUT}/${n}.webm`)) continue;
  const ctx=await b.newContext({viewport:{width:390,height:844},recordVideo:{dir:OUT+"/tmp-"+n,size:{width:390,height:844}}});
  const pg=await ctx.newPage(); await pg.goto("file://"+p); await pg.waitForTimeout(5200);
  const v=pg.video(); await ctx.close(); fs.renameSync(await v.path(), `${OUT}/${n}.webm`); fs.rmSync(OUT+"/tmp-"+n,{recursive:true,force:true}); } }
await Promise.all([1,2,3,4].map(worker)); await b.close(); console.log("ok", fs.readdirSync(OUT).length);

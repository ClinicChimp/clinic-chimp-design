import { chromium } from 'playwright';
import fs from 'fs';
const d='/home/claude/clinic-chimp-design/brands/clinic-chimp/';
const u=f=>'data:image/svg+xml;base64,'+fs.readFileSync(d+f).toString('base64');
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:700}});
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;height:700px"><div style="display:grid;place-items:center;gap:40px"><img src="${u('logo.svg')}" style="height:90px"><img src="${u('logo.svg')}" style="height:30px"></div><div style="background:#104E4D;display:grid;place-items:center"><img src="${u('logo-reverse.svg')}" style="height:90px"><img src="${u('mark.svg')}" style="height:200px"></div></body>`);
await p.screenshot({path:'logo.png'});await b.close();

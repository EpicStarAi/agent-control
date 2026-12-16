import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE || '/opt/agent-office/browser-service/node_modules/playwright/index.mjs').href);

const root=path.resolve(process.argv[2] || '/opt/agent-office/dist');
const out=path.resolve(process.argv[3] || '/opt/agent-office/public/office-locations');
const requested=process.argv.slice(4);
const themes=requested.length?requested:['office','starship','scriptorium','mission','noir','wizard'];
const fixture={title:'THE OFFICE',leadId:'director',team:[
  {id:'director',name:'Director',role:'Director',color:'#7c91ff'},
  {id:'operator',name:'Operator',role:'Operator',color:'#4ac2a7'},
  {id:'manager',name:'Manager',role:'Manager',color:'#d5a35c'},
  {id:'analyst',name:'Analyst',role:'Analyst',color:'#b298ed'},
  {id:'designer',name:'Designer',role:'Designer',color:'#ed8f9c'},
  {id:'reviewer',name:'Reviewer',role:'Reviewer',color:'#75c9e3'}
],settings:{staleWorkingMinutes:10,quietWarningMinutes:45},agents:{},activity:[],usage:null,looks:{},health:{lastHeartbeat:new Date().toISOString()}};
for(const m of fixture.team){m.department=m.role;fixture.agents[m.id]={state:'idle',text:'',updatedAt:null};}
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/api/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});res.end('event: snapshot\ndata: '+JSON.stringify(fixture)+'\n\n');return;}
  if(url.pathname.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({...fixture,configured:true}));return;}
  const f=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!f.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  try{const data=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
let browser;
try {
  await fs.mkdir(out,{recursive:true});
  for(const theme of themes){
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE || '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
  const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});
  await context.route('**/*', route => route.request().url().startsWith('http://127.0.0.1:'+port+'/')?route.continue():route.abort());
    const page=await context.newPage();
    try {
      page.on('pageerror',error=>console.log(theme,'PAGE_ERROR',error.message));
      page.on('console',m=>{if(m.type()==='error'||(m.type()==='warning'&&m.text().includes('[office]')))console.log(theme,m.type(),m.text().slice(0,400));});
      await page.goto('http://127.0.0.1:'+port+'/?theme='+theme+'&quality=standard',{waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(()=>Boolean(window.office),null,{timeout:60000});
      const mode=await page.evaluate(()=>window.office.view.kind);
      if(mode!=='standard')throw new Error(theme+' did not initialize standard view; actual '+mode);
      await page.addStyleTag({content:'#panel,#labels-host,.hud,#feed-warning,.hint{visibility:hidden!important} #panel{display:none!important} #app{grid-template-columns:1fr!important} #stage{height:100vh!important}'});
      await page.waitForTimeout(2200);
      const canvas=page.locator('#canvas-host canvas');
      await canvas.screenshot({path:path.join(out,theme+'.jpg'),type:'jpeg',quality:88,timeout:45000});
      console.log('RENDERED',theme,(await fs.stat(path.join(out,theme+'.jpg'))).size);
    } finally {await page.close(); await browser.close(); browser=undefined;}
  }
} finally {await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}

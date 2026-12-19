import './director-chat.css';
import {UUID,MODES,modeFromUrl,cleanText,requestFor,simulationReply,normalizeJob,statusLabel,terminal,FOLLOW_CONVERSATION} from './director-core.mjs';

const panel=document.getElementById('panel');
if(panel && !document.getElementById('director-chat')) mount();
function mount(){
  const key='the-office-director-v1';
  let state={simulation:[],workspace:[]};
  try {
    const saved=JSON.parse(sessionStorage.getItem(key)||'{}');
    for(const m of MODES) if(Array.isArray(saved[m])) state[m]=saved[m].filter(x=>x&&UUID.test(x.key)).slice(-20);
    for(const x of state.workspace) if(x.status==='submitting') x.status='unknown';
  } catch {}
  let mode=modeFromUrl(location.href), submitting=false, polling=false, notice='';
  function save(){try{sessionStorage.setItem(key,JSON.stringify(state));}catch{notice='История не сохранена в браузере.';}}
  // Keep the existing team/usage/activity DOM and event handlers; fold their cards.
  const telemetry=document.createElement('details');
  telemetry.className='director-telemetry';
  const summary=document.createElement('summary');
  summary.textContent='Команда, использование и активность';
  telemetry.append(summary,...Array.from(panel.children));panel.append(telemetry);
  const root=document.createElement('section');
  root.id='director-chat';root.className='card director-chat';
  root.innerHTML='<div class="director-head"><div><h2>Общий чат</h2><strong>AI DIRECTOR</strong></div><span data-mode></span></div><div class="director-thread" role="log" aria-live="polite" aria-label="История сообщений"></div><div class="director-notice" role="status"></div><form class="director-form"><label for="director-input" class="director-sr">Сообщение директору</label><textarea id="director-input" rows="3" maxlength="4000" placeholder="Напишите директору…"></textarea><div class="director-actions"><button class="director-send" type="submit">Отправить</button><button class="director-plan" type="button" title="Пустое поле — план по диалогу; текст в поле — новая отдельная цель">Передать команде</button></div><div class="director-foot"><span>Только текст · без внешних действий</span><a href="/tasks.html">Задачи ↗</a></div></form>';
  panel.append(root);
  const thread=root.querySelector('.director-thread'), input=root.querySelector('textarea'), send=root.querySelector('.director-send'), plan=root.querySelector('.director-plan'), modeBadge=root.querySelector('[data-mode]'), status=root.querySelector('.director-notice');
  const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
  const active=x=>x.status!=='unknown'&&!terminal(x.status);
  function syncMode(){
    const next=modeFromUrl(location.href);
    if(next!==mode){mode=next;notice='';input.value='';render(true);}
  }
  function render(scroll=false){
    const list=state[mode];
    const nearBottom=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60;
    modeBadge.textContent=mode==='simulation'?'SIMULATION':'WORKSPACE';
    root.dataset.mode=mode;
    const fragment=document.createDocumentFragment();
    const intro=el('div','director-intro');
    intro.append(el('strong','','AI DIRECTOR'),el('p','',mode==='simulation'?'Учебный офис. Попробуйте сценарий бизнеса без реальных задач.':'Здравствуйте! Расскажите о вашем бизнесе или цели. Я уточню детали, предложу план, а команда приступит после вашего подтверждения.'));
    fragment.append(intro);
    for(const x of list){
      const user=el('article','director-message director-user');
      user.append(el('strong','',x.kind==='plan'?'Вы · запуск плана':'Вы'),el('p','',x.input));
      const bot=el('article','director-message director-bot');
      const heading=el('div','director-message-head');
      heading.append(el('strong','','AI DIRECTOR'),el('span','director-state',statusLabel(x.status)));bot.append(heading);
      if(x.answer)bot.append(el('p','',x.answer));
      else if(x.status==='unknown'){
        bot.append(el('p','','Отправка не подтверждена. Повтор использует тот же ключ задачи.'));
        const retry=el('button','director-secondary','Повторить');retry.type='button';retry.disabled=submitting;retry.addEventListener('click',()=>submit(x));bot.append(retry);
      }else bot.append(el('p','','Обрабатываю запрос…'));
      if(x.id){const ref=el('small','director-reference','DICTATOR · '+x.id.slice(0,8));ref.title=x.id;bot.append(ref);}
      for(const child of x.children||[]){
        const card=el('div','director-child');
        const title=el('div','director-message-head');
        title.append(el('strong','',child.role||'Специалист'),el('span','director-state',statusLabel(child.status)));
        card.append(title,el('p','',child.title||'Этап'));
        if(child.answer)card.append(el('p','',child.answer));bot.append(card);
      }
      fragment.append(user,bot);
    }
    thread.replaceChildren(fragment);
    if(scroll||nearBottom)thread.scrollTop=thread.scrollHeight;
    const busy=submitting||list.some(active);
    const unresolved=list.some(x=>x.status==='unknown');
    send.disabled=busy||unresolved;
    plan.disabled=busy||unresolved||!list.some(x=>x.kind==='chat'&&x.status==='succeeded');
    status.textContent=notice|| (mode==='simulation'?'Учебный режим · отдельная история':'История этого сеанса · задачи сохранены на сервере');
  }
  async function api(path,body){
    // Check every network call, not only the initial submit handler.
    if(modeFromUrl(location.href)!=='workspace')throw Error('Переключено на симуляцию');
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
    try{
      const response=await fetch(path,{method:body?'POST':'GET',credentials:'same-origin',signal:ctrl.signal,headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
      const data=await response.json().catch(()=>null);
      if(response.status===401)throw Error('Необходимо снова войти в офис.');
      if(!response.ok||!data)throw Error('API недоступен (HTTP '+response.status+').');
      return data;
    }finally{clearTimeout(timer);}
  }
  async function submit(x){
    syncMode();
    if(submitting||mode!=='workspace'||!state.workspace.includes(x))return;
    submitting=true;x.status='submitting';notice='';save();render(true);
    try{
      const {path,body}=requestFor('workspace',x.kind,x.input,state.workspace.filter(v=>v!==x),x.key);
      const data=await api(path,body);
      if(!UUID.test(data.id))throw Error('API не подтвердил ID задачи.');
      x.id=data.id;x.status=data.status||'queued';
      if(terminal(x.status))Object.assign(x,normalizeJob(data,x.kind));
    }catch(e){x.status='unknown';notice=cleanText(e.message,200)||'Связь прервана.';}
    finally{submitting=false;save();render(true);}
  }
  function add(kind){
    syncMode();
    const list=state[mode];
    if(submitting||list.some(active)||list.some(x=>x.status==='unknown'))return;
    const text=cleanText(input.value)||(kind==='plan'?FOLLOW_CONVERSATION:'');
    if(!text){input.focus();return;}
    if(kind==='plan'){
      if(!list.some(x=>x.kind==='chat'&&x.status==='succeeded'))return;
      if(!window.confirm(mode==='simulation'?'Начать учебный сценарий?':'Передать план команде DICTATOR? Будут созданы текстовые этапы, внешние инструменты отключены.'))return;
    }
    const x={key:crypto.randomUUID(),kind,input:text,status:'submitting',children:[]};
    const before=list.slice();
    list.push(x);if(list.length>20)list.shift();
    input.value='';notice='';
    if(mode==='simulation'){Object.assign(x,simulationReply(kind,text,before));save();render(true);}
    else{save();render(true);void submit(x);}
  }
  root.querySelector('form').addEventListener('submit',e=>{e.preventDefault();add('chat');});
  plan.addEventListener('click',()=>add('plan'));
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();add('chat');}});
  async function poll(){
    syncMode();
    if(mode!=='workspace'||polling||submitting||document.hidden)return;
    const jobs=state.workspace;
    if(!jobs.some(x=>(UUID.test(x.id)&&active(x))||(x.children||[]).some(c=>UUID.test(c.id)&&!terminal(c.status))))return;
    polling=true;let changed=false;
    try{
      for(const x of jobs){
        if(modeFromUrl(location.href)!=='workspace')break;
        if(UUID.test(x.id)&&active(x)){
          const d=normalizeJob(await api('/api/dictator/jobs/'+x.id),x.kind);
          if(!d.children.length&&x.children?.length)d.children=x.children;
          if(d.children.length&&x.children?.length)d.children=d.children.map(c=>x.children.find(v=>v.id===c.id)||c);
          if(x.status!==d.status||x.answer!==d.answer||JSON.stringify(x.children)!==JSON.stringify(d.children)){Object.assign(x,d);changed=true;}
        }
        for(const c of x.children||[]){
          if(modeFromUrl(location.href)!=='workspace')break;
          if(!UUID.test(c.id)||terminal(c.status))continue;
          const d=normalizeJob(await api('/api/dictator/jobs/'+c.id));
          if(c.status!==d.status||c.answer!==d.answer){c.status=d.status;c.answer=d.answer;changed=true;}
        }
      }
      if(notice){notice='';changed=true;}
    }catch(e){const next='Обновление статусов: '+cleanText(e.message,200);if(notice!==next){notice=next;changed=true;}}
    finally{polling=false;if(changed){save();render();}}
  }
  save();render(true);
  setInterval(syncMode,400);setInterval(poll,5000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void poll();});
  void poll();
}

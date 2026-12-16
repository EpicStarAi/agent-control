import { effectiveState } from './crew.js';

// DOM-based view adapter: no canvas, GPU, WebGL or simulated live data.
const LOCATIONS = [
  ['office','Штаб-квартира'], ['starship','Космический корабль'], ['scriptorium','Скрипторий'],
  ['mission','Центр управления'], ['noir','Детективное агентство'], ['wizard','Башня мага']
];
const STATUS = { working:'Работает', waiting:'Ожидает', meeting:'Совещание', handoff:'Передача задачи', error:'Ошибка', done:'Завершено', idle:'Без дела', stale:'Нет обновлений' };
export function hasWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}
export function create2DView({ host, team, leadId, onSelect }) {
  const style = document.createElement('style');
  style.textContent = [
    '.office-2d{box-sizing:border-box;position:absolute;inset:0;padding:77px 18px 90px;overflow:auto;background:radial-gradient(ellipse at 50% 0%,#242044 0%,#10131c 45%,#0d1015 85%);color:#e9e9f4}',
    '.office-2d h2{margin:0;font-size:24px;font-weight:800;letter-spacing:.03em}',
    '.office-2d p{margin:5px 0 12px;font-size:12px;color:#adb1c4}',
    '.office-2d-scene{height:clamp(230px,43vh,430px);width:100%;position:relative;background:#0c1016;border:1px solid #34394d;border-radius:14px;overflow:hidden;display:grid;place-items:center}',
    '.office-2d-scene img{width:100%;height:100%;object-fit:contain;display:block}',
    '.office-2d-scene-error{position:absolute;inset:0;display:grid;place-items:center;padding:16px;color:#e7a77d;text-align:center;background:#141823}',
    '.office-2d-scene-error[hidden]{display:none}',
    '.office-2d-locations{display:flex;gap:8px;overflow-x:auto;scrollbar-width:thin;padding:8px 0 12px;margin:0 0 5px}',
    '.office-2d-locations button{flex:1 0 92px;max-width:150px;min-width:92px;padding:5px;border:1px solid #373d53;border-radius:10px;background:#191d2b;color:#d5d8e4;text-align:left;cursor:pointer}',
    '.office-2d-locations button[aria-pressed=true]{border-color:#a292ff;background:#2b2544;color:#fff;box-shadow:0 0 12px #8b6ef52c}',
    '.office-2d-locations img{width:100%;height:49px;object-fit:cover;border-radius:6px;background:#0d1015;display:block}',
    '.office-2d-locations span{display:block;padding:5px 3px 2px;font-size:10px;line-height:1.25;font-weight:600}',
    '.office-2d-subtitle{font-weight:800;font-size:13px;margin:12px 0 10px;color:#d8d9e9}',
    '.office-2d-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:8px}',
    '.office-2d-card{display:flex;flex-direction:column;align-items:flex-start;gap:5px;text-align:left;min-height:100px;border:1px solid #3b3b56;border-radius:14px;background:#191c2b;color:#e9e9f4;padding:14px;cursor:pointer;overflow-wrap:anywhere}',
    '.office-2d-card:hover,.office-2d-card.selected{border-color:#a79dff;background:#272340;box-shadow:0 0 18px #7265e82a}',
    '.office-2d-card .role{font-size:11px;color:#a5adc5}',
    '.office-2d-card .state{font-size:12px;color:#9fd5c7;font-weight:700}',
    '.office-2d-card[data-state=error] .state,.office-2d-card[data-state=waiting] .state{color:#ffbb8b}',
    '.office-2d-card .task{font-size:12px;color:#c9cadd;white-space:pre-wrap}',
    '.office-2d-card .avatar{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:#5b6cf0;color:white}',
    'body[data-quality="2d"] #labels-host{pointer-events:none}',
    'body[data-quality="2d"] #tod,body[data-quality="2d"] #quality,body[data-quality="2d"] .theme-pick,body[data-quality="2d"] #wardrobe-link{display:none!important}',
    '@media(max-width:860px){.office-2d{padding:70px 12px 68px}.office-2d h2{font-size:20px}.office-2d-scene{height:32vh}.office-2d-card{min-height:90px}}'
  ].join('\n');
  document.head.append(style);
  const root = document.createElement('section');
  root.className='office-2d';
  const heading=document.createElement('h2');
  const subtitle=document.createElement('p'); subtitle.textContent='Статичная визуализация 3D-локации · живые статусы агентов ниже';
  const scene=document.createElement('div'); scene.className='office-2d-scene';
  const picture=document.createElement('img'); picture.decoding='async';
  const error=document.createElement('div'); error.className='office-2d-scene-error'; error.hidden=true; error.textContent='Изображение локации пока недоступно.';
  picture.addEventListener('error',()=>{error.hidden=false;});
  picture.addEventListener('load',()=>{error.hidden=true;});
  scene.append(picture,error);
  const locations=document.createElement('nav'); locations.className='office-2d-locations'; locations.setAttribute('aria-label','Локации офиса');
  const locationButtons=new Map();
  const asset=id=>'/office-locations/'+id+'.jpg';
  function selectLocation(id) {
    const entry=LOCATIONS.find(([key])=>key===id)||LOCATIONS[0];
    heading.textContent=entry[1];picture.alt='3D-визуализация: '+entry[1];error.hidden=true;picture.src=asset(entry[0]);
    for(const [key,button] of locationButtons)button.setAttribute('aria-pressed',String(key===entry[0]));
    try{localStorage.setItem('office.theme',entry[0]);const url=new URL(location.href);url.searchParams.set('theme',entry[0]);history.replaceState(null,'',url);}catch{}
  }
  for(const [id,label] of LOCATIONS) {
    const button=document.createElement('button');button.type='button';
    const thumb=document.createElement('img');thumb.src=asset(id);thumb.alt='';thumb.loading='lazy';
    const name=document.createElement('span');name.textContent=label;
    button.append(thumb,name);button.addEventListener('click',()=>selectLocation(id));locations.append(button);locationButtons.set(id,button);
  }
  let initial=new URLSearchParams(location.search).get('theme');
  try{initial=initial||localStorage.getItem('office.theme');}catch{}
  const teamHeading=document.createElement('div');teamHeading.className='office-2d-subtitle';teamHeading.textContent='СТАТУСЫ АГЕНТОВ';
  const grid=document.createElement('div');grid.className='office-2d-grid';
  root.append(heading,subtitle,scene,locations,teamHeading,grid);host.replaceChildren(root);
  selectLocation(initial);
  const cards=new Map();
  for(const member of team) {
    const button=document.createElement('button'); button.type='button'; button.className='office-2d-card';
    const avatar=document.createElement('span'); avatar.className='avatar'; avatar.textContent=String(member.name||'?').slice(0,1);
    if(/^#[a-f0-9]{3,8}$/i.test(member.color||'')) avatar.style.backgroundColor=member.color;
    const name=document.createElement('strong'); name.textContent=member.name||member.id;
    const role=document.createElement('span'); role.className='role'; role.textContent=(member.id===leadId?'Руководитель · ':'')+(member.role||'Агент');
    const state=document.createElement('span'); state.className='state';
    const task=document.createElement('span'); task.className='task';
    button.append(avatar,name,role,state,task); button.addEventListener('click',()=>onSelect(member.id));
    grid.append(button);cards.set(member.id,{button,state,task});
  }
  let latest={},settings={};
  function apply(agents,opts) {
    latest=agents||{};settings=opts||{};
    for(const [id,card] of cards) {
      const value=latest[id];const state=effectiveState(value,settings,Date.now());
      card.button.dataset.state=state;
      card.state.textContent=STATUS[state]||state;
      card.task.textContent=value?.text||'—';
    }
  }
  return {kind:'2d',apply,reset(){},tick(){apply(latest,settings)},setUsage(){},setTimeOfDay(){},setLooks(){},
    select(id){for(const [key,card] of cards){card.button.classList.toggle('selected',key===id);card.button.setAttribute('aria-pressed',String(key===id));}},debug:{}};
}

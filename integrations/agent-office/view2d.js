import { effectiveState } from './crew.js';

// DOM-based view adapter: no canvas, GPU, WebGL or simulated live data.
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
    '.office-2d{box-sizing:border-box;position:absolute;inset:0;padding:84px 18px 100px;overflow:auto;background:radial-gradient(ellipse at 50% 0%,#242044 0%,#10131c 45%,#0d1015 85%);color:#e9e9f4}',
    '.office-2d h2{margin:0;font-size:24px;font-weight:800;letter-spacing:.03em}',
    '.office-2d p{margin:6px 0 20px;font-size:12px;color:#adb1c4}',
    '.office-2d-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:12px}',
    '.office-2d-card{display:flex;flex-direction:column;align-items:flex-start;gap:8px;text-align:left;min-height:125px;border:1px solid #3b3b56;border-radius:14px;background:#191c2b;color:#e9e9f4;padding:14px;cursor:pointer;overflow-wrap:anywhere}',
    '.office-2d-card:hover,.office-2d-card.selected{border-color:#a79dff;background:#272340;box-shadow:0 0 18px #7265e82a}',
    '.office-2d-card .role{font-size:11px;color:#a5adc5}',
    '.office-2d-card .state{font-size:12px;color:#9fd5c7;font-weight:700}',
    '.office-2d-card[data-state=error] .state,.office-2d-card[data-state=waiting] .state{color:#ffbb8b}',
    '.office-2d-card .task{font-size:12px;color:#c9cadd;white-space:pre-wrap}',
    '.office-2d-card .avatar{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:#5b6cf0;color:white}',
    'body[data-quality="2d"] #labels-host{pointer-events:none}',
    'body[data-quality="2d"] #tod,body[data-quality="2d"] #quality,body[data-quality="2d"] .theme-pick,body[data-quality="2d"] #wardrobe-link{display:none!important}',
    '@media(max-width:860px){.office-2d{padding:70px 12px 68px}.office-2d h2{font-size:20px}.office-2d-card{min-height:100px}}'
  ].join('\n');
  document.head.append(style);
  const root = document.createElement('section');
  root.className='office-2d';
  const heading=document.createElement('h2'); heading.textContent='Рабочий офис · 2D';
  const subtitle=document.createElement('p'); subtitle.textContent='Упрощённый режим без WebGL. Статусы и задачи обновляются с сервера.';
  const grid=document.createElement('div'); grid.className='office-2d-grid';
  root.append(heading,subtitle,grid); host.replaceChildren(root);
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

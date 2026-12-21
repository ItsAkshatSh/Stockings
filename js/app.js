const VB={x:80,y:80,w:1150,h:2020}, ANCHOR={x:905,y:395}, SOCK_W=112, HOOK_Y=262;
const HOOKS=Array.from({length:8},(_,i)=>150+138*i);
const SCENE_LAYERS=['1b-window','2-chimney-bricks','3-firelight','4-firebox-and-fire','5-hearth','6-mantel','7-hooks'];
const THEMES=[
  {id:'brick',name:'Brick',wall:'#2b3a42'},
  {id:'stone',name:'Stone & snow',extra:true,wall:'#1b2238'},
  {id:'cabin',name:'Cabin',wall:'#5a3d27'},
];
const VARIANTS=['classic','striped','patches','dots'];
const RATE_LIMIT=15000;

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const narrow=()=>innerWidth<640;
const perPage=()=>narrow()?4:8;
const hash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const hashId=()=>/sock=([\w-]+)/.exec(location.hash)?.[1];
const byTime=(a,b)=>(a.createdAt||0)-(b.createdAt||0);

let msgs=[], page=0, theme='brick', pick={variant:'classic'}, newId=null;
let _roomUid=null, _isOwner=false, _unsubscribe=null;

function toast(t){
  const e=$('#toast');
  e.textContent=t;
  e.classList.add('show');
  clearTimeout(toast.t);
  toast.t=setTimeout(()=>e.classList.remove('show'),2600);
}
const art=v=>`<img src="assets/stockings/${VARIANTS.includes(v)?v:'classic'}.png" alt="">`;

function applyTheme(id){
  const t=THEMES.find(x=>x.id===id)||THEMES[0];
  theme=t.id;
  const html=SCENE_LAYERS
    .filter(n=>n!=='1b-window'||t.extra)
    .map(n=>`<img src="assets/backgrounds/${t.id}/${n}.svg" alt=""${/^(3|4)-/.test(n)?' class="fx"':''}>`)
    .join('');
  $('#layers').innerHTML=html;
  $('#landing-bg').innerHTML=html;
  $('#page-bg').style.background=`url("assets/backgrounds/${t.id}/1-wall.svg") center bottom / 1200px 900px repeat ${t.wall}`;
  $$('#theme-options [data-theme]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.theme===t.id));
}
applyTheme('brick');

async function setTheme(id){
  applyTheme(id);
  if(_isOwner) await Store.setRoomTheme(id).catch(()=>{});
}

function layout(){
  const st=$('#stage'), pp=perPage(), pages=Math.max(1,Math.ceil(msgs.length/pp));
  page=Math.min(Math.max(0,page),pages-1);
  if(narrow()){
    const rx=Math.max(0,Math.min(600,HOOKS[(page%2)*4]+195-300));
    st.style.width='200%';
    st.style.transform=`translate(${-rx/12}%,${-170/9}%)`;
  }else{
    st.style.width='100%';
    st.style.transform='none';
  }
  $('#page-label').textContent=`Mantel ${page+1} of ${pages}`;
  $('#prev').disabled=page===0;
  $('#next').disabled=page>=pages-1;
  $('#pager').style.display=pages>1?'':'none';
}

function render(){
  layout();
  const pp=perPage(), offset=narrow()?(page%2)*4:0, host=$('#socks'), s=SOCK_W/VB.w;
  host.innerHTML='';
  $('#empty').hidden=msgs.length>0;
  if(!msgs.length){
    $('#empty-title').textContent=_isOwner?'Your mantel is empty':'No stockings yet';
    $('#empty-action').textContent=_isOwner?'Share my link':'Hang the first one';
  }
  let sawNew=false;
  msgs.slice(page*pp,page*pp+pp).forEach((m,i)=>{
    const isNew=m.id===newId;
    if(isNew) sawNew=true;
    const hx=HOOKS[offset+i];
    const tilt=((hash(m.id)%60)/10-3).toFixed(1);
    const jitter=((hash(m.id+'j')%30)/10-1.5).toFixed(1);
    const b=document.createElement('button');
    b.className='sock'+(isNew?' new':'');
    b.dataset.id=m.id;
    b.setAttribute('aria-label',`Stocking from ${m.name||'someone'}. Open message`);
    b.style.cssText=`left:${(hx-(ANCHOR.x-VB.x)*s)/12}%;top:${(HOOK_Y-(ANCHOR.y-VB.y)*s)/9}%;width:${SOCK_W/12}%;height:${SOCK_W*VB.h/VB.w/9}%;--tilt:${tilt}deg;--jitter:${jitter}%;z-index:${isNew?2:1}`;
    b.innerHTML=art(m.variant);
    b.onclick=()=>openRead(m.id);
    host.appendChild(b);
  });
  if(sawNew) newId=null;
}

function openRead(id){
  const m=msgs.find(x=>x.id===id);
  if(!m) return;
  const i=msgs.indexOf(m);
  if(Math.floor(i/perPage())!==page){
    page=Math.floor(i/perPage());
    render();
  }
  $('#r-text').textContent=m.text;
  $('#r-from').textContent=`${m.name||'Anonymous'}, ${new Date(m.createdAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
  $('#r-del').hidden=m.owner!==Store.currentUid;
  $('#read').dataset.id=id;
  $('#read').classList.add('open');
  history.replaceState(null,'',`${location.search}#sock=${id}`);
  $('#read [data-close]').focus();
}
$('#r-link').onclick=async()=>{
  const u=location.href;
  try{
    await navigator.clipboard.writeText(u);
    toast('Link copied');
  }catch(e){
    prompt('Copy this link',u);
  }
};
$('#r-del').onclick=async()=>{
  if(!confirm('Take this stocking down?')) return;
  try{
    await Store.remove(_roomUid,$('#read').dataset.id);
    closeAll();
    toast('Taken down');
  }catch(e){
    toast('Could not remove — not yours?');
  }
};

function drawPicker(){
  $('#variants').innerHTML=VARIANTS.map(v=>
    `<button type="button" data-v="${v}" aria-label="${v} stocking" aria-pressed="${v===pick.variant}">${art(v)}</button>`
  ).join('');
  $('#pv').innerHTML=art(pick.variant);
}
$('#variants').onclick=e=>{
  const b=e.target.closest('[data-v]');
  if(b){
    pick.variant=b.dataset.v;
    drawPicker();
  }
};

function openCompose(){
  drawPicker();
  $('#compose').classList.add('open');
  $('#msg').focus();
}
$('#msg').oninput=()=>$('#count').textContent=$('#msg').value.length;
$('#form').onsubmit=async e=>{
  e.preventDefault();
  const text=$('#msg').value.trim();
  if(!text) return;
  const wait=RATE_LIMIT-(Date.now()-(+localStorage.getItem('sock.last')||0));
  if(wait>0){
    toast(`Easy there — try again in ${Math.ceil(wait/1000)}s`);
    return;
  }
  try{
    const rec=await Store.add(_roomUid,{name:$('#name').value.trim(),text,variant:pick.variant});
    localStorage.setItem('sock.last',Date.now());
    if(!msgs.some(m=>m.id===rec.id)) msgs=[...msgs,rec].sort(byTime);
    newId=rec.id;
    page=Math.floor(Math.max(0,msgs.findIndex(m=>m.id===newId))/perPage());
    $('#form').reset();
    $('#count').textContent=0;
    render();
    closeAll();
    toast('Hung up');
  }catch(err){
    toast('Could not hang it — please try again');
  }
};

function closeAll(){
  $$('.modal.open').forEach(m=>m.classList.remove('open'));
  history.replaceState(null,'',location.pathname+(location.search||''));
}
$$('.modal').forEach(m=>m.addEventListener('mousedown',e=>{
  if(e.target===m) closeAll();
}));
$$('[data-close]').forEach(b=>b.onclick=closeAll);
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#tour').hidden) closeAll();
});

async function shareRoom(){
  const url=Store.shareUrl(_roomUid);
  try{
    await navigator.clipboard.writeText(url);
    toast('Share link copied');
  }catch(e){
    prompt('Send this link to friends so they can hang a stocking on your mantel:',url);
  }
}
$('#btn-share').onclick=shareRoom;
$('#empty-action').onclick=()=>{
  if(_isOwner) shareRoom();
  else openCompose();
};

$('#btn-hang').onclick=openCompose;
$('#btn-mymantel').onclick=()=>{ location.href=location.pathname; };
function openSettings(){
  $('#s-theme').hidden=!_isOwner;
  $('#theme-options').innerHTML=THEMES.map(t=>
    `<button type="button" data-theme="${t.id}" aria-pressed="${t.id===theme}">${t.name}</button>`
  ).join('');
  $('#settings').classList.add('open');
  $('#settings [data-close]').focus();
}
$('#btn-settings').onclick=openSettings;
$('#theme-options').onclick=e=>{
  const b=e.target.closest('[data-theme]');
  if(!b||!_isOwner) return;
  setTheme(b.dataset.theme);
};
$('#prev').onclick=()=>{ page--; render(); };
$('#next').onclick=()=>{ page++; render(); };
$('#fire-hit').onclick=()=>{
  const s=$('#stage');
  s.classList.remove('flare');
  void s.offsetWidth;
  s.classList.add('flare');
};
$('#btn-signin').onclick=()=>Store.signIn().catch(()=>toast('Sign-in failed'));
$('#btn-signout').onclick=()=>{ closeAll(); Store.signOut(); };
addEventListener('resize',()=>render());
addEventListener('hashchange',()=>{
  const id=hashId();
  if(id) openRead(id);
});

async function loadRoom(roomUid){
  if(_unsubscribe){
    _unsubscribe();
    _unsubscribe=null;
  }
  _roomUid=roomUid;
  msgs=[];
  render();
  const room=await Store.getRoom(roomUid).catch(()=>null);
  applyTheme(room?.theme||'brick');
  _unsubscribe=Store.subscribe(roomUid,m=>{
    msgs=m.sort(byTime);
    render();
    const id=hashId();
    if(id&&!$('#read').classList.contains('open')) openRead(id);
  });
}

Store.onAuthChange(async({user,roomUid,isOwner})=>{
  _isOwner=isOwner;
  $('#landing').classList.toggle('hidden',!!user);
  $('#app').classList.toggle('hidden',!user);
  if(!user) return;
  $('#btn-share').style.display=isOwner?'':'none';
  $('#owner-banner').style.display=isOwner?'none':'flex';
  $('#btn-mymantel').hidden=isOwner;
  $('#btn-hang').style.display='';
  $('#user-name').textContent=user.displayName||user.email||'';
  if(!isOwner){
    const room=await Store.getRoom(roomUid).catch(()=>null);
    $('#owner-name').textContent=room?.ownerName||'someone';
  }else{
    await Store.ensureRoom(theme);
    if(user.displayName) Store.setRoomOwnerName(user.displayName).catch(()=>{});
  }
  await loadRoom(roomUid);
});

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
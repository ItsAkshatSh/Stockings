(()=>{
    const $=s=>document.querySelector(s);
    const close=()=>{
        document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));}
    const openSettings=()=>$('#settings').classList.add('open');
    
    const steps = [
        {sel:'.window', t : 'Your mantel', b : 'This is your fireplace, Stockings your friends put up will appear here.', pre:close},
        {sel:'.sock', t : 'Your stockings', b : 'These are the stockings your friends have put up for you. You can click on them to see what\'s inside.', pre:close},
        {sel:'.#btn-settings', t : 'Settings', b : 'Click Settings to pick your fireplace theme. The tour moves on when you click it.', pre:close,act:'#btn-settings'},
        {sel:'#s-theme',t:'Pick a fireplace',b:'Choose brick, stone with snow, or a cabin. It changes right away. Close Settings when you are ready.',pre:openSettings,skip:()=>!$('#s-theme')||$('#s-theme').hidden},
        {sel:'#btn-share',t:'Share your fireplace',b:'Click here to copy your own link, then send it to friends so they can hang a stocking on your mantel. The tour moves on when you click it.',pre:close,act:'#btn-share'},
        {sel:'#btn-hang',t:'Hang your own',b:'You can also leave a stocking on the mantel you are looking at. This opens the sock maker.',pre:close},
        {sel:'#f-style',t:'Pick a style',b:'Pick one of four stockings. The preview updates as you choose.',pre:()=>{$('#btn-hang').click();}},
        {sel:'#msg',t:'Write something',b:'Up to 240 characters. Adding a name is optional — leave it blank to hang anonymously.'},
        {sel:'#submit',t:'Hang it up',b:'Your sock drops onto the next free hook. You can take your own stockings down from their note.'},
        {sel:'#pager',t:'More mantels',b:'When the mantel is full, new stockings go onto the next one. Use the arrows to flip between them.',pre:close},
        {sel:'#fire-hit',t:'Poke the fire',b:'Click the fireplace and the flames flare up.'},
        {sel:'#btn-help',t:'That is it',b:'Press this question mark any time to run the tour again.'}
    ];

    let i=0, actEl=null, actFn=null, actTimer=null;

    function clearAct(){
        clearTimeout(actTimer);
        actTimer=null;
        if(actEl) actEl.removeEventListener('click',actFn);
        actEl=null;
        actFn=null;
    }

    function show(){
        clearAct();
        const s=steps[i];
        if(s.pre) s.pre();
        requestAnimationFrame(()=>{
            const el=$(s.sel);
            if(!el||el.style.display==='none'||(s.skip&&s.skip())) return next();
            el.scrollIntoView({block:'nearest'});
            const r=el.getBoundingClientRect(), pad=8;
            Object.assign($('#spot').style,{
                left:r.left-pad+'px',
                top:r.top-pad+'px',
                width:r.width+2*pad+'px',
                height:r.height+2*pad+'px'
            });
            $('#t-title').textContent=s.t;
            $('#t-body').textContent=s.b;
            $('#t-n').textContent=`${i+1} / ${steps.length}`;
            $('#t-back').style.visibility=i?'visible':'hidden';
            $('#t-next').textContent=i===steps.length-1?'Done':'Next';
            const tip=$('#tip'), th=tip.offsetHeight, below=r.bottom+th+24<innerHeight;
            tip.style.top=Math.max(10,below?r.bottom+pad+10:r.top-pad-th-10)+'px';
            tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,r.left+r.width/2-tip.offsetWidth/2))+'px';
            if(s.act){
                actEl=$(s.act);
                if(actEl){
                    actFn=()=>{
                        clearAct();
                        actTimer=setTimeout(next,150);
                    };
                    actEl.addEventListener('click',actFn);
                }
            }
        });
    }

    const next=()=>{
        i++;
        i>=steps.length?end():show();
    };

    function end(){
        clearAct();
        $('#spot').hidden=true;
        close();
        localStorage.setItem('sock.tour', 1);
    }

    window.startTour=()=>{
        i=0;
        $('#tour').hidden=false;
        show();
    };

    $('#t-next').addEventListener('click',next);
    $('#t-back').addEventListener('click',()=>{
        i--;
        if(i<0) i=0;
        show();
    });
    $('#t-skip').addEventListener('click',end);
    $('#btn-help').addEventListener('click',startTour);

    addEventListener('resize',()=>{
        if(!$('#tour').hidden) show();
    });

    const observer=new MutationObserver(()=>{
        if(!$('#app').classList.contains('hidden')&&!localStorage.getItem('sock.tour')){
            observer.disconnect();
            setTimeout(window.startTour,900);
            }
    });

    observer.observe($('#app'),{attributeFilter:['class']});

});
(function(){
  const base=document.currentScript.src.replace(/assets\/main\.js.*$/,'');
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  // nav
  const nav=$('#nav'),menu=$('#menu'),burger=$('#burger');
  const onScroll=()=>{nav&&nav.classList.toggle('scrolled',scrollY>10);
    const pr=$('.progress');if(pr){const h=document.documentElement;pr.style.width=(scrollY/(h.scrollHeight-h.clientHeight)*100)+'%'}};
  addEventListener('scroll',onScroll,{passive:true});onScroll();
  const setMenu=o=>{menu.classList.toggle('open',o);burger.setAttribute('aria-expanded',o)};
  if(burger){burger.onclick=()=>setMenu(!menu.classList.contains('open'));
    $$('#menu a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
    addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)});
    document.addEventListener('pointerdown',e=>{if(menu.classList.contains('open')&&!nav.contains(e.target))setMenu(false)})}

  // smooth scrolling (wheel and trackpad; touch keeps the phone's own)
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!calm&&window.Lenis){const lenis=window.lenis=new Lenis({lerp:.09,wheelMultiplier:1,autoRaf:true});
    addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href*="#"]');
      if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.button||a.target==='_blank')return;
      const u=new URL(a.href);if(u.pathname!==location.pathname||u.host!==location.host||!u.hash)return;
      const t=document.getElementById(decodeURIComponent(u.hash.slice(1)));if(!t)return;
      e.preventDefault();history.pushState(null,'',u.hash);
      lenis.scrollTo(t,{offset:-60,duration:1.5,easing:x=>x<.5?8*x**4:1-(-2*x+2)**4/2,onComplete:()=>{if(!t.matches('a,button,input')){t.tabIndex=-1;t.style.outline='none'}t.focus({preventScroll:true})}})});}

  // reveal, then hand the element back to its own hover styles
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const el=e.target;el.classList.add('in');io.unobserve(el);setTimeout(()=>el.classList.remove('reveal','in','d1','d2','d3'),1600)}}),{rootMargin:'0px 0px -6% 0px'});
  // a block taller than the screen only fades: swinging it would throw it off the page
  $$('.reveal').forEach(el=>{if(el.offsetHeight>innerHeight*.75)el.classList.add('tall');io.observe(el)});
  // fully clipped elements never intersect, so watch their parent instead
  const io2=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.querySelectorAll(':scope > .img-reveal').forEach(x=>x.classList.add('in'));io2.unobserve(e.target)}}),{threshold:.1});
  new Set($$('.img-reveal').map(el=>el.parentElement)).forEach(p=>io2.observe(p));

  // FAQ accordion
  $$('.faq-q').forEach(b=>b.addEventListener('click',()=>{const it=b.parentElement,open=it.classList.contains('open');
    $$('.faq-item.open').forEach(x=>{x.classList.remove('open');x.querySelector('.faq-q').setAttribute('aria-expanded','false')});
    if(!open){it.classList.add('open');b.setAttribute('aria-expanded','true')}}));

  // scroll-linked depth. Each entry: how far the element still has to travel (1 = just entering, 0 = settled)
  if(!calm){const items=[],wide=()=>innerWidth>1060;
    const link=(sel,fn,end=.45)=>$$(sel).forEach((el,i)=>items.push({el,fn,i,end,top:0,h:0,k:null}));
    link('.svc',(s,k,i)=>{if(!wide())return s.rotate=s.translate='';s.translate=`${(1-i)*k*88}% ${k*70}px ${(i===1?0:-120)*k}px`;s.rotate=`y ${(1-i)*-38*k}deg`},.38);
    link('.t-card',(s,k,i)=>{if(!wide())return s.rotate=s.translate='';s.translate=`0 ${k*(60+i*45)}px ${-160*k}px`;s.rotate=`x ${-34*k}deg`},.5);
    link('.about-img',(s,k)=>{s.rotate=`y ${k*(wide()?26:0)}deg`;s.translate=`0 ${k*50}px`},.3);
    link('.press-img',(s,k)=>{s.rotate=`x ${k*38}deg`;s.scale=1-k*.1},.35);
    link('.contact .wrap',(s,k)=>{s.rotate=`x ${k*(wide()?20:0)}deg`;s.scale=1-k*.08},.4);
    link('.why',(s,k)=>{s.clipPath=k?`inset(0 ${k*5}% round ${k*60}px)`:''},.35);
    link('.big-quote',(s,k)=>{s.rotate=`y ${k*-24*(wide()?1:0)}deg`},.4);
    // lines of hope light up word by word while the sun rises behind them
    $$('.hope-line').forEach(el=>{el.innerHTML=el.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ')});
    link('.hope-line',(s,k,i,el)=>{const w=el.children,p=(1-k)*(w.length+2);[...w].forEach((x,n)=>x.style.opacity=.16+.84*Math.max(0,Math.min(1,p-n)))},.5);
    link('.hope-sun',(s,k)=>{s.translate=`-50% ${k*75}%`},.05);
    const head=$('.page-hero .wrap');let vh=innerHeight,queued=false;
    // measured without transforms, so the motion never feeds back into its own position
    const measure=()=>{vh=innerHeight;items.forEach(o=>{let y=0,n=o.el;while(n){y+=n.offsetTop;n=n.offsetParent}o.top=y;o.h=o.el.offsetHeight;o.k=null});draw()};
    const draw=()=>{queued=false;const y=scrollY;
      items.forEach(o=>{const t=(o.top-y)/vh,k=Math.max(0,Math.min(1,(t-o.end)/(1-o.end))),e=k*k*(3-2*k);if(e===o.k)return;o.k=e;o.fn(o.el.style,e,o.i,o.el)});
      if(head){const k=Math.min(1,y/520);head.style.transform=k?`translate3d(0,${k*90}px,${-k*260}px) rotateX(${k*14}deg)`:'';head.style.opacity=1-k*.85}};
    addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(draw)}},{passive:true});
    new ResizeObserver(measure).observe(document.body);addEventListener('resize',measure);measure();

    // cards lean towards the pointer
    if(matchMedia('(hover:hover) and (pointer:fine)').matches)$$('.svc,.cond,.t-card,.adv').forEach(el=>{el.classList.add('tilt');let r;
      el.addEventListener('pointerenter',()=>{r=el.getBoundingClientRect();el.classList.add('tracking')});
      el.addEventListener('pointermove',e=>{r=r||el.getBoundingClientRect();const x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)),s=el.style;
        s.setProperty('--ry',(x-.5)*12+'deg');s.setProperty('--rx',(.5-y)*10+'deg');s.setProperty('--gx',x*100+'%');s.setProperty('--gy',y*100+'%')});
      el.addEventListener('pointerleave',()=>{r=null;el.classList.remove('tracking');el.style.removeProperty('--rx');el.style.removeProperty('--ry')})});
  }

  // counters
  const co=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const el=e.target,to=+el.dataset.to,from=+(el.dataset.from||0),t0=performance.now(),d=1700;
    (function tick(t){const p=Math.min((t-t0)/d,1);el.textContent=Math.round(from+(to-from)*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(tick)})(t0);co.unobserve(el)}),{threshold:.6});
  $$('.count').forEach(el=>co.observe(el));

  // conditions filter
  const grid=$('#condGrid');
  if(grid){let filt='all';const q=$('#q'),empty=$('#condEmpty');
    const apply=()=>{const s=q.value.trim().toLowerCase();let n=0;
      grid.querySelectorAll('.cond').forEach(el=>{const ok=(filt==='all'||el.dataset.c===filt)&&el.dataset.n.includes(s);el.classList.toggle('hide',!ok);if(ok)n++});
      empty.style.display=n?'none':'block';grid.classList.toggle('short',filt==='all'&&!s&&!all)};
    // phones start with ten; searching or filtering always looks through all of them
    let all=false;$('#condMore').onclick=()=>{const next=grid.children[10];all=true;apply();next.focus({preventScroll:true})};
    $$('.chip').forEach(c=>c.onclick=()=>{$('.chip.on').classList.remove('on');c.classList.add('on');filt=c.dataset.f;apply()});
    q.oninput=apply;apply();}

  // testimonials
  const slides=$$('.t-slide'),dots=$('#tDots');
  if(slides.length&&dots){let i=0,tm;
    slides.forEach((_,k)=>{const b=document.createElement('button');b.setAttribute('aria-label','Testimonial '+(k+1));b.onclick=()=>{go(k);rs()};dots.appendChild(b)});
    const go=k=>{slides[i].classList.remove('on');dots.children[i].classList.remove('on');i=k;slides[i].classList.add('on');dots.children[i].classList.add('on')};
    const rs=()=>{clearInterval(tm);tm=setInterval(()=>go((i+1)%slides.length),5500)};go(0);rs();}

  // image slider
  $$('.slider').forEach(sl=>{const im=[...sl.querySelectorAll('img')];let i=0;im[0].classList.add('on');
    setInterval(()=>{im[i].classList.remove('on');i=(i+1)%im.length;im[i].classList.add('on')},4500)});

  // open / closed (IST)
  const pill=$('#openPill');
  if(pill){const now=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}));const m=now.getHours()*60+now.getMinutes(),d=now.getDay();
    const open=d!==0&&((m>=630&&m<810)||(m>=1020&&m<1230));pill.textContent=open?'Open now':'Closed now';pill.className='open-pill '+(open?'yes':'no')}

  // appointment -> WhatsApp (hero form and the form near the footer)
  $$('#heroForm,#apptForm').forEach(f=>{const ph=f.elements.phone,note=f.querySelector('.hf-note');
    const check=()=>{const n=ph.value.replace(/\D/g,'').length;ph.setCustomValidity(ph.value&&(n<10||n>13)?'Please enter a 10-digit phone number':'')};
    ph.addEventListener('input',check);
    f.addEventListener('submit',e=>{e.preventDefault();const v=n=>f.elements[n]?f.elements[n].value.trim():'';
      const t=["Hello Dr. Faujdar's clinic, I'd like to book an appointment.",'Name: '+v('name'),'Phone: '+v('phone'),'Concern: '+v('concern'),'Preferred time: '+v('time'),v('message')].filter(Boolean).join('\n');
      const url='https://wa.me/919165951234?text='+encodeURIComponent(t),w=window.open(url,'_blank');
      if(w)w.opener=null;else location.href=url;
      note.textContent='WhatsApp is opening with your details. Press send there to finish your request.'})});

  // where the hero has no room for the form, the Book button opens it as a sheet
  const sheet=$('#bookSheet'),hf=$('#heroForm'),hb=$('#heroBook');
  if(sheet&&hf&&hb&&sheet.showModal){const home=hf.parentElement,roomy=matchMedia('(min-width:1200px) and (min-height:700px)');
    hb.addEventListener('click',e=>{if(roomy.matches)return;e.preventDefault();e.stopPropagation();sheet.appendChild(hf);sheet.showModal();window.lenis&&window.lenis.stop()});
    sheet.addEventListener('close',()=>{home.appendChild(hf);window.lenis&&window.lenis.start()});
    sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('.sheet-x'))sheet.close()});
    roomy.addEventListener('change',()=>{if(roomy.matches&&sheet.open)sheet.close()});}

  // the long concern list opens as a small searchable list instead of the computer's full-height menu; phones keep their own picker
  if(HTMLElement.prototype.showPopover&&matchMedia('(min-width:900px),(any-pointer:fine)').matches)$$('select[name=concern]').forEach(sel=>{
    const mk=(t,c)=>{const n=document.createElement(t);n.className=c;return n},pop=mk('div','pick'),q=mk('input','pick-q'),list=mk('div','pick-list'),none=mk('p','pick-none'),id=sel.id+'-list',opts=[];let was=false,cur=null;
    pop.popover='auto';pop.setAttribute('data-lenis-prevent','');q.type='text';q.placeholder='Search';q.autocomplete='off';q.spellcheck=false;list.id=id;none.textContent='Not in the list. Choose “Other”.';none.setAttribute('role','status');
    Object.entries({role:'combobox','aria-label':'Search concerns','aria-controls':id,'aria-expanded':'true','aria-autocomplete':'list'}).forEach(a=>q.setAttribute(...a));list.setAttribute('role','listbox');list.setAttribute('aria-label','Concern');
    const row=(o,to)=>{const n=mk('div','pick-o');n.id=id+opts.length;n.setAttribute('role','option');n.textContent=o.text;n.onclick=()=>choose(n);n.onpointermove=()=>mark(n);to.append(n);opts.push({n,o,t:o.text.toLowerCase()})};
    const mark=(n,show)=>{if(cur)cur.classList.remove('at');cur=n;n.classList.add('at');q.setAttribute('aria-activedescendant',n.id);if(show)n.scrollIntoView({block:'nearest'})};
    const choose=n=>{sel.value=opts.find(x=>x.n===n).o.value;pop.hidePopover();sel.focus({preventScroll:true});['input','change'].forEach(t=>sel.dispatchEvent(new Event(t,{bubbles:true})))};
    [...sel.children].forEach(c=>{if(c.tagName==='OPTGROUP'){const g=mk('div','pick-g'),h=mk('b','');h.textContent=c.label;h.id=id+'g'+list.children.length;g.setAttribute('role','group');g.setAttribute('aria-labelledby',h.id);g.append(h);[...c.children].forEach(o=>row(o,g));list.append(g)}else if(c.value)row(c,list)});
    pop.append(q,none,list);sel.after(pop);
    const filter=()=>{const w=q.value.trim().toLowerCase();let hit=null;opts.forEach(x=>{const ok=!w||x.t.includes(w);x.n.hidden=!ok&&x.o.value!=='Other';if(ok&&!hit)hit=x.n});
      list.querySelectorAll('.pick-g').forEach(g=>{g.hidden=!g.querySelector('.pick-o:not([hidden])')});none.hidden=!!hit;list.scrollTop=0;mark(hit||opts[opts.length-1].n)};
    // stays inside the form: under the field when there is room, otherwise over the form itself
    const place=()=>{const r=(sel.closest('.hf')||sel).getBoundingClientRect(),f=sel.form.getBoundingClientRect(),s=pop.style;if(r.bottom<0||r.top>innerHeight)return pop.hidePopover();
      const low=Math.min(f.bottom,innerHeight)-8,room=low-r.bottom-6,h=room>=220?Math.min(300,room):Math.max(220,Math.min(300,low-Math.max(f.top,0)-8)),w=Math.max(260,Math.min(r.width,380));
      s.width=w+'px';s.maxHeight=h+'px';s.left=Math.max(12,Math.min(r.left,innerWidth-w-12))+'px';s.top=Math.max(8,room>=220?r.bottom+6:low-h)+'px'};
    const open=ch=>{if(pop.matches(':popover-open'))return;q.value=ch||'';sel.focus({preventScroll:true});pop.showPopover();place();filter();const on=opts.find(x=>x.o.selected);opts.forEach(x=>x.n.setAttribute('aria-selected',x===on));if(on&&!ch)mark(on.n,true);q.focus({preventScroll:true});addEventListener('scroll',place,{passive:true});addEventListener('resize',place)};
    pop.addEventListener('toggle',e=>{if(e.newState==='closed'){removeEventListener('scroll',place);removeEventListener('resize',place)}});
    // the mouse never reaches the select, so the computer's own menu cannot open; its box takes the click instead
    const hit=sel.parentElement;sel.style.pointerEvents='none';hit.style.cursor='pointer';
    hit.addEventListener('mousedown',e=>{if(e.button||pop.contains(e.target))return;e.preventDefault();was=pop.matches(':popover-open')});
    hit.addEventListener('click',e=>{if(pop.contains(e.target))return;e.preventDefault();if(!was)open()});
    sel.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;if(['Enter',' ','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}else if(e.key.length===1){e.preventDefault();open(e.key)}});
    q.addEventListener('input',e=>{e.stopPropagation();filter()});q.addEventListener('change',e=>e.stopPropagation());
    q.addEventListener('keydown',e=>{const v=opts.filter(x=>!x.n.hidden).map(x=>x.n),i=v.indexOf(cur);
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(v[(i+(e.key==='ArrowDown'?1:-1)+v.length)%v.length],true)}
      else if(e.key==='Enter'){e.preventDefault();if(!e.isComposing)choose(cur)}
      else if(e.key==='Tab'){pop.hidePopover();sel.focus({preventScroll:true})}});
  });

  // details typed in the hero, or the condition being read about, go along to the booking page
  const art=$('.article .hope-note')&&$('h1');
  if(hf||art)addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a[href$="book.html"]'))try{const v=n=>hf.elements[n].value;sessionStorage.setItem('bookDraft',JSON.stringify(hf?{name:v('name'),phone:v('phone'),concern:v('concern')}:{concern:art.textContent.trim()}))}catch(_){}});

  // chat: one button on every page; its files load on the first tap
  const fab=$('.fab');window.SITE_BASE=base;
  if(fab&&window.HTMLDialogElement){const b=document.createElement('button');b.type='button';b.className='ask-btn js-ask';b.setAttribute('aria-label','Ask about a condition');
    b.innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/><path d="M13 8.2c.4 2.2 1.4 3.2 3.6 3.6-2.2.4-3.2 1.4-3.6 3.6-.4-2.2-1.4-3.2-3.6-3.6 2.2-.4 3.2-1.4 3.6-3.6Z"/></svg><span>Ask</span>';
    fab.insertBefore(b,fab.querySelector('.book')||null);
    const hn=$('.hope-note');if(hn){const n=document.createElement('button');n.type='button';n.className='ask-line js-ask';n.textContent='Ask a question about '+$('h1').textContent.trim();hn.before(n)}
    const load=f=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=base+'assets/'+f;s.onload=ok;s.onerror=no;document.head.appendChild(s)});let got;
    $$('.js-ask').forEach(x=>{x.hidden=false;x.addEventListener('click',()=>{got=got||Promise.all(['knowledge.js','find.js','clinic.js'].map(load)).then(()=>load('ask.js'));got.then(()=>window.openAsk(x)).catch(()=>{got=null})})});}

  $$('.yr').forEach(e=>e.textContent=new Date().getFullYear());
})();

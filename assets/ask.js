// The chat. With the server and an API key it is answered by Claude; without them it quotes the clinic's own pages.
(function(){
  const base=window.SITE_BASE,pages=globalThis.CLINIC_PAGES,C=globalThis.CLINIC,byId=Object.fromEntries(pages.map(p=>[p.id,p]));
  const here=(location.pathname.match(/treatments\/([\w-]+)\.html/)||[])[1]||null;
  const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
  const X='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',UP='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  const box=el('dialog','ask');box.setAttribute('aria-labelledby','askTitle');box.setAttribute('data-lenis-prevent','');
  box.innerHTML='<div class="ask-head"><div><h2 id="askTitle">Ask about any condition</h2><p id="askMode">Hindi, Hinglish or English</p></div><button type="button" class="sheet-x" aria-label="Close chat">'+X+'</button></div><div class="ask-log" role="log" tabindex="0" aria-label="Conversation"></div><form class="ask-form"><textarea rows="1" maxlength="800" required aria-label="Your question" placeholder="Type your question" enterkeyhint="send"></textarea><button type="submit" aria-label="Send">'+UP+'</button></form><p class="ask-note"></p>';
  document.body.append(box);
  const log=box.querySelector('.ask-log'),form=box.querySelector('form'),inp=box.querySelector('textarea'),note=box.querySelector('.ask-note'),btn=form.querySelector('button');
  let ai=false,history=[],busy=false,stick=true;
  const ready=fetch(base+'api/chat',{signal:AbortSignal.timeout(7000)}).then(r=>r.ok?r.json():{}).then(j=>{ai=j.ai===true}).catch(()=>{}).then(()=>{
    box.querySelector('#askMode').textContent=ai?'AI assistant, in Hindi, Hinglish or English':'Answers from the clinic’s own pages';
    note.textContent=(ai?'AI can make mistakes and is not a doctor. Questions are processed by an AI service, so leave out names and phone numbers.':'General information, not a diagnosis.')+' Emergency: 112'});
  log.addEventListener('scroll',()=>{stick=log.scrollHeight-log.scrollTop-log.clientHeight<60});
  const down=()=>{if(stick)log.scrollTop=log.scrollHeight};
  const add=(c,t)=>{const n=el('div','msg '+c,t);log.append(n);down();return n};
  const links=(ids)=>{const r=el('div','ask-links');ids.filter(i=>byId[i]).slice(0,3).forEach(i=>{const a=el('a','','Read: '+byId[i].name);a.href=base+'treatments/'+i+'.html';r.append(a)});const b=el('a','','Book appointment');b.href=base+'book.html';r.append(b);log.append(r);down()};
  const urgent=k=>{const n=el('div','msg urgent'),tel=(no,t)=>{const a=el('a','',t);a.href='tel:'+no;return a};n.setAttribute('role','alert');
    if(k==='mind'){n.append(el('p','','आप अकेले नहीं हैं। अभी किसी से बात कीजिए। You are not alone. Please talk to someone now.'),tel('14416','Call Tele-MANAS 14416'),tel('112','In danger now: 112'),el('p','','Tele-MANAS is free, 24 hours.'))}
    else n.append(el('p','','यह इमरजेंसी हो सकती है। This may be an emergency. Call 112 or go to the nearest hospital now.'),tel('112','Call 112'));
    log.append(n);down()};
  // answers without AI: the matching part of the matching page, word for word
  function guide(q){
    const hi=/[ऀ-ॿ]/.test(q),hing=/\b(hai|kya|kaise|mujhe|mera|meri|dard|ilaj|kyu|kyun|ka|ki|ke|ho)\b/i.test(q),L=(h,r,e)=>hi?h:hing?r:e;
    if(/timing|\btime\b|hours|open|address|location|where|fee|fees|charge|cost|price|kitne paise|kahan|kaha |kab |appointment|book|समय|पता|फीस|कहाँ|कहां|कब/i.test(q)&&!globalThis.findPages(q,null).some(f=>f.score>=5)){
      add('bot',L('क्लिनिक','Clinic','Clinic')+': Monday to Saturday, 10:30am to 1:30pm and 5:00pm to 8:30pm.\nFee: ₹'+C.fee+' per visit.\nUG-11, Sunview Residency, in front of Barwani Plaza, 6/1 Old Palasia, Indore.\nPhone: +91 91659 51234');return links([])}
    const part=/symptom|sign|lakshan|लक्षण/i.test(q)?'symptom':/cause|why|reason|kyu|kyo|karan|kaaran|वजह|कारण|क्यों/i.test(q)?'cause':'intro';
    let f=globalThis.findPages(q,here).filter(x=>x.score>=5).map(x=>x.page);if(!f.length&&here&&(part!=='intro'||/\b(this|it|iska|iske|isme|yeh|ye)\b|इस/i.test(q)))f=[byId[here]];
    if(!f.length){add('bot',L('इस सवाल का जवाब हमारे पेजों में नहीं मिला। बीमारी का नाम लिखकर देखिए, या क्लिनिक को +91 91659 51234 पर कॉल कीजिए।','Is sawaal ka jawab hamare pages mein nahi mila. Bimari ka naam likhkar dekhiye, ya clinic ko +91 91659 51234 par call kijiye.','I could not find this in the clinic’s pages. Try the name of the condition, or call the clinic on +91 91659 51234.'));return links([])}
    const p=f[0],s=p.parts.find(x=>x.h.toLowerCase().includes(part))||p.parts[0];let t='';for(const x of s.t){if(t&&(t+x).length>620)break;t+=(t?'\n':'')+x}
    add('bot',p.name+', '+s.h.toLowerCase()+'\n\n'+t+'\n\n'+L('सही जाँच और इलाज के लिए डॉक्टर से मिलिए। चल रही दवा खुद बंद मत कीजिए।','Sahi jaanch aur ilaj ke liye doctor se miliye. Chal rahi dawa khud band mat kijiye.','See a doctor for a diagnosis, and do not stop any current medicine on your own.'));links(f.map(x=>x.id));
  }
  const TAG=/\[\[([\w-]+)\]\]/g,tidy=s=>s.replace(TAG,'').replace(/\[\[?[\w-]*\]?$/,'').trimEnd();
  async function claude(q){
    const m=add('bot','');m.classList.add('wait');m.setAttribute('aria-label','Writing an answer');let all='',end=null;log.setAttribute('aria-busy','true');
    try{
      const r=await fetch(base+'api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:history.slice(-9),page:here}),signal:AbortSignal.timeout(70000)});
      if(!r.ok)throw{code:r.status};
      const rd=r.body.pipeThrough(new TextDecoderStream()).getReader();let buf='';
      for(;;){const{value,done}=await rd.read();if(done)break;buf+=value;const l=buf.split('\n');buf=l.pop();for(const x of l){if(!x)continue;const o=JSON.parse(x);if(o.t){all+=o.t;m.classList.remove('wait');m.removeAttribute('aria-label');m.textContent=tidy(all);down()}else end=o}}
      if(!end||end.error)throw end||{};
      const ids=[...all.matchAll(TAG)].map(x=>x[1]);history.push({role:'assistant',content:(tidy(all)||'…').slice(0,4000)});links([...new Set(ids)]);
    }catch(x){
      history.pop();m.classList.remove('wait');m.removeAttribute('aria-label');
      if(tidy(all))add('info','This answer was cut short. Please ask again or call +91 91659 51234.');
      else{m.remove();add('info',x&&x.code===429?'Many questions are coming in right now. Here is what the clinic’s page says.':'The AI could not answer just now. Here is what the clinic’s page says.');guide(q)}
    }
    log.removeAttribute('aria-busy');
  }
  async function send(q){
    q=q.trim().slice(0,800);if(!q||busy)return;busy=true;btn.disabled=true;stick=true;const s=log.querySelector('.ask-start');if(s)s.remove();
    add('me',q);const u=globalThis.urgentKind(q);if(u)urgent(u);await ready;
    if(ai){history.push({role:'user',content:q});await claude(q)}else if(!u)guide(q);
    busy=false;btn.disabled=false;
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(busy)return;const q=inp.value;inp.value='';size();send(q)});
  const size=()=>{inp.style.height='auto';inp.style.height=Math.min(inp.scrollHeight,120)+'px'};inp.addEventListener('input',size);
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}});
  const start=el('div','ask-start');start.append(el('p','','नमस्ते। आपकी क्या तकलीफ़ है? Tell me what is troubling you.'));
  (here?[byId[here].name+': what are the symptoms?',byId[here].name+': what causes it?','When should I see a doctor for '+byId[here].name+'?']:['Ghutne mein dard kyun hota hai?','बवासीर के लक्षण क्या हैं?','What causes psoriasis?']).forEach(t=>{const b=el('button','',t);b.type='button';b.onclick=()=>send(t);start.append(b)});log.append(start);
  let from=null;const phone=matchMedia('(max-width:899px)');
  window.openAsk=by=>{if(box.open)return;from=by;if(phone.matches){box.showModal();window.lenis&&lenis.stop()}else box.show();if(!phone.matches)inp.focus();else box.querySelector('.sheet-x').focus()};
  box.querySelector('.sheet-x').onclick=()=>box.close();
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();box.close()}});
  box.addEventListener('close',()=>{window.lenis&&lenis.start();from&&from.focus({preventScroll:true})});
})();

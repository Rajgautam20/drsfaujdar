// Booking page: pick a day, a time, then pay online or at the clinic.
(function(){
  const C=globalThis.CLINIC,$=s=>document.querySelector(s),root=$('#booking'),cal=$('#cal'),slots=$('#slots'),form=$('#bookForm'),err=$('#bookErr'),send=$('#bookSend');
  const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
  const today=C.now().date,last=C.addDays(today,C.daysAhead);let month=today.slice(0,7),day=null,time=null,info=null,held=null,ask=0,busy=false;
  document.querySelectorAll('.fee').forEach(n=>n.textContent='₹'+C.fee);

  function calendar(){
    const first=month+'-01',lead=new Date(first+'T00:00:00Z').getUTCDay();
    $('#calName').textContent=new Date(first+'T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
    $('#calPrev').disabled=month<=today.slice(0,7);$('#calNext').disabled=month>=last.slice(0,7);cal.textContent='';
    for(let d=first,i=0;d.slice(0,7)===month;d=C.addDays(d,1),i++){const b=el('button','',+d.slice(8));b.type='button';b.dataset.d=d;if(!i)b.style.gridColumnStart=lead+1;
      b.disabled=!C.slots(d).length;b.setAttribute('aria-label',C.day(d)+(b.disabled?', not available':''));b.setAttribute('aria-pressed',d===day);b.onclick=()=>pick(d);cal.append(b)}
  }
  const step=n=>{const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);month=d.toISOString().slice(0,7);calendar()};
  $('#calPrev').onclick=()=>step(-1);$('#calNext').onclick=()=>step(1);

  async function load(d){ // which times are gone. No booking server: the page still works and sends a WhatsApp request
    try{const r=await fetch('api/booking?date='+d,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw 0;const j=await r.json();if(!Array.isArray(j.taken))throw 0;return{...j,live:true}}catch{return{live:false,taken:[],online:false,closed:false}}
  }
  async function pick(d,keep){
    day=d;if(!keep)time=null;month=d.slice(0,7);const had=cal.contains(document.activeElement);calendar();if(had)cal.querySelector('[data-d="'+d+'"]').focus();
    $('#slotDay').textContent=C.day(d);slots.setAttribute('aria-busy','true');const mine=++ask,got=await load(d);if(mine!==ask)return;info=got;
    slots.removeAttribute('aria-busy');slots.textContent='';const list=C.slots(d),free=list.filter(t=>!info.taken.includes(t));
    if(!free.includes(time))time=null;
    if(info.closed||!free.length)slots.append(el('p','slot-none',info.closed?'The clinic is closed on this day. Please choose another date.':'All times on this day are booked. Please choose another date.'));
    else[['Morning',t=>t<'12:00'],['Afternoon',t=>t>='12:00'&&t<'16:00'],['Evening',t=>t>='16:00']].forEach(([n,f])=>{const g=list.filter(f);if(!g.length)return;
      const s=el('div','slot-group');s.setAttribute('role','group');s.setAttribute('aria-label',n);s.append(el('h3','',n));const w=el('div','slot-grid');
      g.forEach(t=>{const b=el('button','',C.time(t));b.type='button';b.disabled=!free.includes(t);if(b.disabled)b.setAttribute('aria-label',C.time(t)+', booked');b.setAttribute('aria-pressed',t===time);
        b.onclick=()=>{time=t;slots.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));say('');summary();if(innerWidth<900)window.lenis?lenis.scrollTo(form,{offset:-96}):form.scrollIntoView({behavior:'smooth'})};w.append(b)});s.append(w);slots.append(s)});
    summary();
  }
  const pay=()=>!info||!info.live?'whatsapp':info.online&&form.elements.pay.value==='online'?'online':'clinic';
  function summary(){
    $('#sum').textContent=day&&time?C.day(day)+' at '+C.time(time):'Choose a date and time first';
    $('#payBox').hidden=!info||!info.live;$('#payOnline').hidden=!info||!info.online;if(info&&!info.online)form.elements.pay.value='clinic';
    $('#waNote').hidden=!info||info.live;send.firstChild.textContent={online:'Pay ₹'+C.fee+' and book',clinic:'Confirm appointment',whatsapp:'Request on WhatsApp'}[pay()]+' ';
  }
  form.addEventListener('change',summary);
  const say=t=>{err.textContent=t};
  const digits=v=>v.replace(/\D/g,'').replace(/^(0|91)(?=\d{10}$)/,''),ph=form.elements.phone,check=()=>ph.setCustomValidity(ph.value&&!/^[6-9]\d{9}$/.test(digits(ph.value))?'Please enter a 10-digit mobile number':'');
  ph.addEventListener('input',check);
  try{const d=JSON.parse(sessionStorage.getItem('bookDraft')||'{}');['name','phone','concern'].forEach(k=>{if(d[k])form.elements[k].value=d[k]});check()}catch{}

  const wa=lines=>'https://wa.me/919165951234?text='+encodeURIComponent(lines.join('\n'));
  const post=async(u,b)=>{const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(45000)});return{status:r.status,...await r.json().catch(()=>({error:'server'}))}};
  const SAY={taken:'Sorry, that time has just been taken. Please choose another.',busy:'Too many attempts. Please try again later or call +91 91659 51234.',limit:'This number already has 3 upcoming appointments. Please call +91 91659 51234.',payment_down:'Online payment is not working right now. You can choose to pay at the clinic.',no_online:'Online payment is not available. Please choose to pay at the clinic.'};
  const work=b=>{busy=b;send.disabled=b;form.setAttribute('aria-busy',b)};

  function done(b,pending){
    root.textContent='';const c=el('div','booked');c.tabIndex=-1;
    const late=b&&b.status==='clash';
    c.append(el('h2','',pending?'We are checking your payment':late?'Payment received, time needs changing':'Your appointment is booked'));
    c.append(el('p','booked-when',C.day(day)+' at '+C.time(time)));
    c.append(el('p','',pending?'If money left your account, your booking will be confirmed as soon as the bank replies. Please do not pay again. Call the clinic if you are unsure.':late?'Your payment reached us after this time was given to someone else. Please call the clinic for a new time or a refund.':b.paid?'₹'+b.amount+' paid online. Nothing more to pay for this visit.':'Please pay ₹'+b.amount+' at the clinic.'));
    const ref=b?b.ref:held;c.append(el('p','booked-ref','Booking number '+ref));
    c.append(el('p','','UG-11, Sunview Residency, in front of Barwani Plaza, 6/1 Old Palasia, Indore. Please bring your old reports and prescriptions, and keep taking your current medicines.'));
    const row=el('div','booked-do'),a=el('a','btn btn-ghost','Send to the clinic on WhatsApp');a.href=wa(['Hello, '+(pending||late?'I need help with my booking.':'I have booked an appointment.'),'Booking number: '+ref,C.day(day)+' at '+C.time(time)]);a.target='_blank';a.rel='noopener';
    const t=el('a','btn btn-ghost','Call +91 91659 51234');t.href='tel:+919165951234';row.append(a,t);c.append(row);root.append(c);
    try{sessionStorage.removeItem('bookDraft')}catch{}
    window.lenis?lenis.scrollTo(root,{offset:-110}):root.scrollIntoView();c.focus({preventScroll:true});
  }
  let rzp;const checkout=()=>rzp=rzp||new Promise((ok,no)=>{const s=el('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=ok;s.onerror=()=>{rzp=null;s.remove();no()};document.head.append(s)});

  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;say('');if(!day||!time){say('Please choose a date and time first.');(slots.querySelector('button:enabled')||cal.querySelector('button:enabled')).focus();return}
    const f=form.elements,how=pay(),data={date:day,time,name:f.name.value.trim(),phone:digits(ph.value),concern:f.concern.value,pay:how};
    if(!data.name){f.name.value='';f.name.reportValidity();return}
    if(how==='whatsapp'){const u=wa(["Hello Dr. Faujdar's clinic, I'd like to book an appointment.",'Name: '+data.name,'Phone: '+data.phone,'Concern: '+data.concern,'Time: '+C.day(day)+' at '+C.time(time)]),w=window.open(u,'_blank');if(w)w.opener=null;else location.href=u;say('WhatsApp is opening with your details. Press send there; the clinic will confirm your time.');return}
    work(true);
    try{
      if(how==='online')await checkout().catch(()=>{throw{error:'payment_down'}});
      const r=await post('api/booking',{...data,release:held||undefined});
      if(r.error)throw r;if(r.booking)return done(r.booking);
      held=r.ref;let finished=false;
      const box=new Razorpay({key:r.key,order_id:r.order,amount:r.amount,currency:'INR',name:'Dr. Faujdar Homeopathy Centre',description:'Clinic visit, '+C.day(day)+' '+C.time(time),prefill:{name:data.name,contact:'+91'+data.phone},theme:{color:'#0d3b32'},timeout:600,
        handler:async p=>{finished=true;say('Confirming your payment…');let v;try{v=await post('api/booking/verify',{order:p.razorpay_order_id,payment:p.razorpay_payment_id,signature:p.razorpay_signature})}catch{v={}}done(v.booking,!v.booking)},
        modal:{ondismiss:()=>{if(finished)return;work(false);say('Payment was not completed. You can try again or choose to pay at the clinic.')}}});
      box.open();
    }catch(x){work(false);say(SAY[x&&x.error]||'Something went wrong. Please try again or call +91 91659 51234.');if(x&&x.error==='taken')pick(day)}
  });
  let d=today;while(d<=last&&!C.slots(d).length)d=C.addDays(d,1);calendar();pick(d);
})();

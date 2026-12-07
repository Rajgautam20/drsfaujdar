// Clinic timings and fee. Change them here: the booking page, the server and the chat all read this file.
globalThis.CLINIC={
  fee:300,                                           // rupees, one clinic visit
  slot:15,                                           // minutes per patient
  open:[['10:30','13:30'],['17:00','20:30']],        // the last patient starts one slot before closing
  closedDays:[0],                                    // 0 = Sunday
  daysAhead:30,                                      // how far ahead patients can book
  notice:30                                          // minutes needed before a slot
};
(function(C){
  const mins=t=>+t.slice(0,2)*60+ +t.slice(3),two=n=>String(n).padStart(2,'0');
  // the clock in Indore, wherever the visitor or the server is
  C.now=()=>{const d=new Date(Date.now()+330*6e4);return{date:d.toISOString().slice(0,10),mins:d.getUTCHours()*60+d.getUTCMinutes()}};
  C.addDays=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  C.isDay=date=>{if(!/^\d{4}-\d\d-\d\d$/.test(date)||isNaN(Date.parse(date))||C.addDays(date,0)!==date)return false;const t=C.now().date;return date>=t&&date<=C.addDays(t,C.daysAhead)&&!C.closedDays.includes(new Date(date+'T00:00:00Z').getUTCDay())};
  C.slots=date=>{if(!C.isDay(date))return[];const n=C.now(),from=date===n.date?n.mins+C.notice:0,out=[];
    C.open.forEach(([a,b])=>{for(let m=mins(a);m+C.slot<=mins(b);m+=C.slot)if(m>=from)out.push(two(Math.floor(m/60))+':'+two(m%60))});return out};
  C.time=t=>{const h=+t.slice(0,2);return((h+11)%12+1)+t.slice(2)+(h<12?' am':' pm')};
  C.day=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
})(globalThis.CLINIC);

// Finds the treatment pages a question is about, and spots emergencies. Used by the chat in the browser and by api/chat.mjs.
(function(){
  // what patients type, in English, Hinglish and Hindi
  const WORDS={
    'acid-peptic-disease':'gas gastric indigestion badhazmi अपच गैस','acidity':'heartburn acid reflux gerd khatti dakar seene me jalan pet me jalan एसिडिटी खट्टी डकार जलन',
    'acne-treatment':'acne pimple pimples muhase muhasa keel मुहांसे मुंहासे पिंपल','allergic-rhinitis':'allergy sneezing chheenk naak behna hay fever dust allergy छींक एलर्जी','alopecia-areata':'patchy hair loss bald patch ganjapan गंजापन',
    'amoebiasis':'amoeba dysentery pechish dast loose motion पेचिश दस्त','anger-management':'anger gussa krodh irritability गुस्सा क्रोध','ankylosing-spondylitis':'stiff spine hla b27 kamar akdan कमर अकड़न',
    'asthma-treatment':'asthma dama wheezing inhaler दमा अस्थमा','bell-s-palsy':'bells palsy facial paralysis face tedha chehra lakwa मुंह टेढ़ा चेहरे का लकवा','bronchitis-treatment':'bronchitis cough khansi khaansi balgam phlegm खांसी खाँसी बलगम',
    'calcaneum-spur':'heel pain heel spur edi me dard eddi एड़ी','cancer':'cancer tumour tumor kark carcinoma कैंसर','cerebral-palsy':'cerebral palsy cp child सेरेब्रल पाल्सी','cervical-spondylitis':'neck pain cervical gardan dard गर्दन सर्वाइकल',
    'constipation-treatment':'constipation kabz kabj hard stool pet saaf कब्ज','dandruff':'dandruff rusi roosi डैंड्रफ रूसी','depression':'depression sadness udasi udaas low mood tension stress anxiety उदासी डिप्रेशन तनाव अवसाद',
    'ear-problem':'ear pain ear discharge kaan dard kaan behna कान','eczema':'eczema itching khujli dermatitis एक्जिमा खुजली','eneuresis-bed-wetting':'bed wetting bedwetting bistar geela peshab bistar बिस्तर गीला','fissure':'fissure anal crack pain in motion latrine me dard फिशर',
    'fistula':'fistula bhagandar भगंदर फिस्टुला','frozen-shoulder':'frozen shoulder shoulder pain kandha कंधा कंधे','ganglion':'ganglion wrist lump kalai ganth गांठ कलाई','gout':'gout uric acid big toe pain यूरिक एसिड गठिया बाय',
    'hair-falling-alopecia':'hair fall hair loss baal jhadna baal girna baal jhad बाल झड़','hemorrhoids-treatment':'piles hemorrhoids haemorrhoids bawaseer bawasir बवासीर पाइल्स','irritable-bowel-syndrome':'ibs irritable bowel loose motion bar bar latrine आईबीएस',
    'keloid':'keloid raised scar केलोइड','kidney-failure':'kidney failure ckd creatinine dialysis kidney kharab gurda fail किडनी फेल किडनी खराब क्रिएटिनिन डायलिसिस','kidney-stone':'kidney stone renal stone pathri गुर्दे की पथरी पथरी','leucoderma':'leucoderma vitiligo white patches safed daag सफेद दाग',
    'liver-cirrhosis':'liver cirrhosis jaundice ascites liver kharab लिवर लीवर सिरोसिस','male-sexual-dysfunction':'erectile dysfunction premature ejaculation impotence mardana kamzori sexual problem shighrapatan मर्दाना कमजोरी शीघ्रपतन','melasma':'melasma pigmentation jhaiyan jhai dark patches झाइयां झाई',
    'meniers-disease':'menieres meniere vertigo dizziness chakkar चक्कर','nasal-polyp':'nasal polyp naak me mass blocked nose naak band नाक बंद नाक में मस्सा','nephrotic-syndrome':'nephrotic protein in urine body swelling sujan peshab me protein शरीर में सूजन','neuralgia':'neuralgia trigeminal nerve pain nas dard नस दर्द',
    'osteoarthritis':'osteoarthritis knee pain ghutna ghutne joint pain jodo ka dard घुटना घुटने घुटनों जोड़ों','parkinson-disease':'parkinson tremor haath kaanpna haath kampna shaking hands पार्किंसन हाथ कांपना','peptic-ulcer':'ulcer stomach ulcer pet me chhale अल्सर','psoriasis':'psoriasis scaly skin papdi सोरायसिस पपड़ी',
    'rheumatoid-arthritis':'rheumatoid arthritis ra factor gathiya finger joints jodo ka dard गठिया जोड़ों','ringworm':'ringworm fungal infection daad daad khujli tinea दाद','sinusitis':'sinus sinusitis facial pain headache sar dard sir dard साइनस सिर दर्द','spondylitis':'slip disc disc prolapse sciatica back pain kamar dard lower back कमर साइटिका स्लिप डिस्क',
    'tonsilitis-adenoids':'tonsil tonsils tonsillitis adenoids sore throat gala dard gale me dard टॉन्सिल गला गले','ulcerative-colitis':'ulcerative colitis blood in stool aanv latrine me khoon कोलाइटिस आंव','urticaria':'urticaria hives pitti rash पित्ती','varicose-veins':'varicose veins leg veins pair ki nas neeli nas swollen veins नीली नस पैर की नस वैरिकोज',
    'warts':'warts wart massa masse मस्सा मस्से','worms':'worms pet ke keede krimi keede कीड़े कृमि'};
  const STOP=new Set('the and for with what how why can are is my me mein main mai hai hain ho kya ka ki ke ko se par pe bhi aur ya in of to on it do does this that about tell you your i a an am be have has get from or any treatment disease problem problems syndrome doctor medicine ilaj ilaaj bimari dawa dawai homeopathy symptoms causes cause bata batao bataiye mujhe mera meri mere pain dard big low bar blood hard में का की के को से है हैं मुझे मेरे मेरा मेरी क्या दर्द पर और एक सूजन'.split(' '));
  const norm=s=>' '+s.normalize('NFC').toLowerCase().replace(/़/g,'').replace(/[’']/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()+' ';
  let index;
  const build=()=>index=globalThis.CLINIC_PAGES.map(p=>{const label=norm(p.name+' '+p.id.replace(/-/g,' ')+' '+(WORDS[p.id]||''));return{p,label,words:new Set(label.split(' ')),name:norm(p.name.split(/[(/]/)[0]).replace(/ treatment /,' '),body:norm(p.parts.map(x=>x.t.join(' ')).join(' '))}});
  globalThis.findPages=(question,here,max=3)=>{
    const q=norm(question),w=q.trim().split(' ').filter(x=>x.length>1&&!STOP.has(x)),all=q.trim().split(' ');
    return(index||build()).map(o=>{let s=q.includes(o.name)?12:0;
      w.forEach(x=>{if(o.words.has(x))s+=5;else if(x.length>4&&[...o.words].some(y=>y.length>4&&(y.startsWith(x)||x.startsWith(y))))s+=3;else if(x.length>3&&o.body.includes(' '+x+' '))s+=.6});
      for(let i=0;i<all.length-1;i++)if(o.label.includes(' '+all[i]+' '+all[i+1]+' '))s+=4;
      if(o.p.id===here)s+=2;return{page:o.p,score:s}}).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score).slice(0,max)};

  // shown at once, before any answer, whether or not the AI is reachable
  const MIND=/suicid|kill(ing)? myself|end my life|want to die|self.?harm|hurt myself|don.?t want to live|khudkushi|khud ?kushi|aatmahatya|atmahatya|mar ?jaa?na chaht|marna chaht|jeena nahi|jeene ka man nahi|jeene ki (ichchha|iccha|ichha) nahi|jaan de (du|dun|doon)|आत्महत्या|खुदकुशी|मरना चाह|मर जाना|जीना नहीं|जीने का मन नहीं|जीने की इच्छा नहीं|जान दे दू/i;
  const BODY=/chest (pain|tightness)|heart attack|stroke\b|can.?t breathe|cannot breathe|difficulty (in )?breathing|unconscious|fainted|seizure|coughing (up )?blood|vomiting blood|blood in vomit|heavy bleeding|bleeding (a lot|won.?t stop)|poison|overdose|sud?den(ly)? (weakness|numb)|s(ee|i)ne (me|mein|mai) (bahut |tez )?dard|chh?ati (me|mein) dard|saa?ns (nahi|lene me|phool)|behosh|khoon ki ulti|bahut khoon|khoon (band|ruk) nahi|zeher|zehar|daura pad|सीने में (बहुत |तेज )?दर्द|छाती में दर्द|सांस (नहीं|लेने में|फूल)|साँस (नहीं|लेने में|फूल)|बेहोश|खून की उल्टी|बहुत खून|ज़?हर खा|दौरा पड़/i;
  globalThis.urgentKind=s=>MIND.test(s)?'mind':BODY.test(s)?'body':null;
})();

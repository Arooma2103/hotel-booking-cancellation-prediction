import {rank,score,engineer,parseCSV,exportCSV} from './inference.mjs';
import {scoreBand,distribution,resultType,gameBadge} from './ui-logic.mjs';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let model,samples,bookings=[],reviewOnly=true,currentPage=0,rounds=[],roundIndex=0,human=0,machine=0,answered=false;
let activeBand=-1,selectedBooking=null,streak=0,gameHistory=[],sound=false,audio=null;
const perPage=15;
function error(message){$('error').textContent=message;$('error').hidden=false;}
function clearError(){$('error').hidden=true;}
function showView(view){
 if(!['dashboard','game','about'].includes(view))view='dashboard';
 document.querySelectorAll('.view').forEach(e=>e.hidden=e.id!==view);
 document.querySelectorAll('.nav').forEach(e=>{e.classList.toggle('active',e.dataset.view===view);if(e.dataset.view===view)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');});
 history.replaceState(null,'','#'+view);
 document.body.dataset.view=view;
 if(view==='game'&&model&&!rounds.length)startGame();
 window.scrollTo({top:0,behavior:'instant'});
}
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();showView('dashboard');});
$('open-game').onclick=()=>showView('game');$('back-dashboard').onclick=()=>showView('dashboard');
function setBookings(rows,label){
 clearError();bookings=rank(rows,model);currentPage=0;$('source').textContent=label;
 $('count').textContent=bookings.length.toLocaleString();$('review-count').textContent=bookings.filter(r=>r._review).length.toLocaleString();$('download').disabled=false;
 $('search').value='';$('hotel-filter').value='';activeBand=-1;renderInsights();renderTable();
 animateCount('count',bookings.length);animateCount('review-count',bookings.filter(r=>r._review).length);
}
function renderTable(){
 if(!bookings.length)return;
 const q=$('search').value.trim().toLowerCase(),h=$('hotel-filter').value;
 const rows=bookings.filter(r=>(!reviewOnly||r._review)&&(!h||r.hotel===h)&&(!q||r._id.toLowerCase().includes(q))&&(activeBand<0||scoreBand(r._score)===activeBand));
 const maxPage=Math.max(0,Math.ceil(rows.length/perPage)-1);currentPage=Math.min(currentPage,maxPage);
 const shown=rows.slice(currentPage*perPage,(currentPage+1)*perPage);
 $('bookings').innerHTML=shown.length?shown.map(r=>`<tr><td>${r._rank.toString().padStart(2,'0')}</td><td><button class="booking-link" data-booking="${r._order}" aria-label="Explore booking ${esc(r._id)}">${esc(r._id)} <span aria-hidden="true">⊕</span></button></td><td>${esc(r.hotel)}</td><td>${esc(r.lead_time)} <span class="muted">days</span></td><td>${Number(r.stays_in_week_nights)+Number(r.stays_in_weekend_nights)} <span class="muted">nights</span></td><td><div class="risk"><strong>${(r._score*100).toFixed(1)}</strong><span class="risk-bar" aria-hidden="true"><i style="width:${(r._score*100).toFixed(1)}%"></i></span></div></td><td>${r._review?'<span class="review-tag">Review first</span>':'<span class="routine-tag">Outside review list</span>'}</td></tr>`).join(''):'<tr><td colspan="7"><div class="empty"><h3>No bookings match these filters.</h3><p>Clear your search, score band or hotel filter.</p></div></td></tr>';
 $('bookings').querySelectorAll('[data-booking]').forEach(b=>b.onclick=()=>openBooking(Number(b.dataset.booking)));
 $('row-count').textContent=rows.length?`${currentPage*perPage+1}–${Math.min((currentPage+1)*perPage,rows.length)} of ${rows.length.toLocaleString()} bookings`:'0 matching bookings';
 $('page').textContent=rows.length?`${currentPage+1} / ${maxPage+1}`:'';
 $('prev').disabled=currentPage===0;$('next').disabled=currentPage>=maxPage;
}
function filterMode(only){reviewOnly=only;currentPage=0;for(const [id,on] of [['only-review',only],['show-all',!only]]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));}renderTable();}
$('only-review').onclick=()=>filterMode(true);$('show-all').onclick=()=>filterMode(false);
$('search').oninput=$('hotel-filter').onchange=()=>{currentPage=0;renderTable();};
$('prev').onclick=()=>{currentPage--;renderTable();};$('next').onclick=()=>{currentPage++;renderTable();};
$('sample').onclick=()=>{if(!model)return;setBookings(samples,'Historical sample · 120 bookings');$('load-state').textContent='Sample loaded. Risk scores come from the exported Random Forest; no outcomes are used to rank bookings.';$('queue-title').scrollIntoView({behavior:'smooth',block:'start'});};
$('upload').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;clearError();
 try{
  if(file.size>10*1024*1024)throw Error('Please upload a CSV smaller than 10 MB.');
  $('load-state').textContent='Reading and scoring your bookings…';
  const rows=parseCSV(await file.text());
  // Yield so the browser can show progress before synchronous model inference.
  await new Promise(r=>requestAnimationFrame(r));
  setBookings(rows,`Uploaded CSV · ${rows.length.toLocaleString()} bookings`);
  const outside=rows.some(r=>Number(r.arrival_date_year)<2015||Number(r.arrival_date_year)>2017);
  $('load-state').textContent=outside?'Uploaded bookings scored. This model learned from 2015–2017 data; results for other periods are exploratory and may be unreliable.':'Uploaded bookings scored. Missing values and unseen categories follow the trained preprocessing rules. Outcomes, if present, are ignored.';
 }catch(e){error(e.message||'The file could not be read.');$('load-state').textContent='Upload was not loaded. Check the message above and try the example CSV.';}
 finally{$('file').value='';}
};
$('download').onclick=()=>{
 const blob=new Blob(['\uFEFF'+exportCSV(bookings)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='booking-watch-results.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function startGame(){rounds=shuffle(samples).slice(0,10);roundIndex=0;human=0;machine=0;streak=0;gameHistory=[];$('game-content').hidden=false;$('game-finished').hidden=true;renderRound();}
function renderRound(){
 answered=false;const r=rounds[roundIndex];
 $('round').textContent=`Round ${roundIndex+1} of 10`;$('human-score').textContent=human;$('model-score').textContent=machine;$('answered').textContent=roundIndex;$('game-progress').style.width=`${roundIndex*10}%`;
 $('game-hotel').textContent=r.hotel;$('game-booking-id').textContent=r.booking_id;
 const nights=Number(r.stays_in_week_nights)+Number(r.stays_in_weekend_nights);
 const facts=[['Booked ahead',`${r.lead_time} ${Number(r.lead_time)===1?'day':'days'}`],['Stay length',`${nights} ${nights===1?'night':'nights'}`],['Guests',`${r.adults} ${Number(r.adults)===1?'adult':'adults'} · ${r.children??'unknown'} ${Number(r.children)===1?'child':'children'}`],['Booking source',r.market_segment],['Arrival month',r.arrival_date_month],['Repeat guest',Number(r.is_repeated_guest)?'Yes':'No']];
 $('game-facts').innerHTML=facts.map(([label,val])=>`<div><span>${esc(label)}</span><strong>${esc(val)}</strong></div>`).join('');
 $('guess-area').hidden=false;$('reveal').hidden=true;$('next-round').hidden=true;
 $('keyboard-hint').hidden=false;renderDuel();
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('game-content').animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'ease-out'});
}
function guess(value){
 if(answered||!model)return;answered=true;const r=rounds[roundIndex],actual=Number(r.is_canceled),risk=score(engineer(r),model),prediction=risk>0.5?1:0,correct=value===actual;
 human+=correct?1:0;machine+=prediction===actual?1:0;
 streak=correct?streak+1:0;gameHistory.push({id:r.booking_id,correct,modelCorrect:prediction===actual,guess:value,actual});renderDuel();
 $('keyboard-hint').hidden=true;playTone(correct);if(correct)celebrate(16);
 $('human-score').textContent=human;$('model-score').textContent=machine;$('answered').textContent=roundIndex+1;$('game-progress').style.width=`${(roundIndex+1)*10}%`;
 $('guess-area').hidden=true;$('reveal').hidden=false;$('reveal').className='reveal'+(correct?'':' wrong');
 const label=v=>v?'Cancelled':'Kept the booking';
 $('reveal').innerHTML=`<div class="result-heading"><span class="result-icon">${correct?'✓':'!'}</span><div><span class="feedback-label">${correct?'ONE POINT FOR YOUR INSTINCT':'A CHANCE TO LEARN'}</span><h3>${correct?'You called it.':'This booking went the other way.'}</h3></div></div><p>The historical outcome was <strong>${label(actual).toLowerCase()}</strong>. ${prediction===actual?'The model also got this booking right.':'The model got this booking wrong.'}</p><div class="result-columns"><div><span>YOUR GUESS</span><strong>${label(value)}</strong></div><div><span>MODEL’S GUESS</span><strong>${label(prediction)}</strong></div><div><span>MODEL RISK SCORE</span><strong>${(risk*100).toFixed(1)} / 100</strong></div></div><p class="learning-line"><strong>${resultType(value,actual)}:</strong> ${correct?'Your guess matched the real outcome.':value?'You expected a cancellation, but the guest kept the booking.':'You expected the guest to keep the booking, but they cancelled.'}</p>`;
 $('next-round').textContent=roundIndex===9?'See final score':'Next booking';$('next-round').hidden=false;
}
$('guess-keep').onclick=()=>guess(0);$('guess-cancel').onclick=()=>guess(1);
$('next-round').onclick=()=>{if(!answered)return;if(roundIndex<9){roundIndex++;renderRound();}else{finishGame();}};
$('play-again').onclick=()=>startGame();
function animateCount(id,target){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){$(id).textContent=target.toLocaleString();return;}
 const el=$(id),token=String(Math.random());el.dataset.animation=token;const start=performance.now();
 function frame(now){if(el.dataset.animation!==token)return;const p=Math.min((now-start)/500,1);el.textContent=Math.round(target*(1-Math.pow(1-p,3))).toLocaleString();if(p<1)requestAnimationFrame(frame);}requestAnimationFrame(frame);
}
function renderInsights(){
 $('batch-insights').hidden=false;const bins=distribution(bookings),max=Math.max(...bins,1);
 $('score-chart').innerHTML=bins.map((n,i)=>`<button class="chart-bin ${activeBand===i?'selected':''}" data-band="${i}" aria-pressed="${activeBand===i}" aria-label="Score band ${i*20} to ${(i+1)*20}: ${n} bookings"><span class="bin-count">${n}</span><span class="bar-space"><i style="--bar-height:${Math.max(3,n/max*100)}%;--bar-tone:${i}"></i></span><span>${i*20}–${(i+1)*20}</span></button>`).join('');
 $('score-chart').querySelectorAll('[data-band]').forEach(b=>b.onclick=()=>{activeBand=activeBand===Number(b.dataset.band)?-1:Number(b.dataset.band);currentPage=0;filterMode(false);renderInsights();});
 $('clear-band').hidden=activeBand<0;
 $('chart-note').textContent=activeBand<0?'Select a bar to explore that score band. Scores are ranking signals, not probabilities.':`Filtering all bookings to scores ${activeBand*20}–${(activeBand+1)*20}. The saved review recommendations are unchanged.`;
 const count=bookings.filter(r=>r._review).length,share=count/bookings.length*100;
 $('coverage-ring').style.setProperty('--coverage',`${share}%`);$('coverage-value').textContent=`${count}`;$('coverage-caption').textContent=`${count} of ${bookings.length.toLocaleString()} bookings to review.`;
}
$('clear-band').onclick=()=>{activeBand=-1;currentPage=0;renderInsights();renderTable();};
function openBooking(order){
 selectedBooking=bookings.find(r=>r._order===order);if(!selectedBooking)return;
 $('detail-title').textContent=selectedBooking._id;$('detail-policy').textContent=selectedBooking._review?'On the review list':'Outside the review list';
 $('detail-score').textContent=(selectedBooking._score*100).toFixed(1);
 const facts=[['Hotel',selectedBooking.hotel],['Booked ahead',`${selectedBooking.lead_time} days`],['Booking source',selectedBooking.market_segment],['Stay',`${Number(selectedBooking.stays_in_week_nights)+Number(selectedBooking.stays_in_weekend_nights)} nights`]];
 $('detail-facts').innerHTML=facts.map(([k,v])=>`<div><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
 const max=Math.max(737,Number(selectedBooking.lead_time));$('scenario-lead').max=max;$('scenario-max').textContent=`${max} days ahead`;$('scenario-lead').value=selectedBooking.lead_time;renderScenario();$('booking-dialog').showModal();
}
function renderScenario(){if(!selectedBooking)return;const days=Number($('scenario-lead').value),risk=score(engineer({...selectedBooking,lead_time:days}),model)*100,original=selectedBooking._score*100,delta=risk-original;
 $('scenario-days').textContent=days;$('scenario-score').textContent=risk.toFixed(1);$('scenario-delta').textContent=Math.abs(delta)<.05?'Same as original':`${delta>0?'+':''}${delta.toFixed(1)} score points`;
}
$('scenario-lead').oninput=renderScenario;$('reset-scenario').onclick=()=>{if(selectedBooking){$('scenario-lead').value=selectedBooking.lead_time;renderScenario();}};
$('close-detail').onclick=()=>$('booking-dialog').close();
$('how-play').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=$('start-playing').onclick=()=>$('help-dialog').close();
for(const id of ['booking-dialog','help-dialog'])$(id).addEventListener('click',e=>{if(e.target===$(id)){const box=$(id).getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)$(id).close();}});
function renderDuel(){
 $('duel-human').textContent=human;$('duel-model').textContent=machine;$('streak-label').textContent=streak>1?`${streak} correct in a row`:gameHistory.length?`${gameHistory.length} of 10 revealed`:'A fresh challenge';
 $('round-dots').innerHTML=Array.from({length:10},(_,i)=>{const r=gameHistory[i];return `<span class="round-dot ${r?(r.correct?'won':'lost'):i===roundIndex?'current':''}" aria-label="Round ${i+1}: ${r?(r.correct?'correct':'incorrect'):'not answered'}">${r?(r.correct?'✓':'×'):i+1}</span>`;}).join('');
}
function finishGame(){
 $('game-content').hidden=true;$('game-finished').hidden=false;$('round').textContent='Game complete';$('final-game-score').textContent=`You got ${human} out of 10. The model got ${machine} out of 10.`;
 $('finish-badge').textContent=gameBadge(human,machine);
 $('finish-comparison').innerHTML=[['Your instinct',human],['Random Forest',machine]].map(([name,n])=>`<div><span>${name}</span><div class="finish-track"><i style="width:${n*10}%"></i></div><strong>${n}/10</strong></div>`).join('');
 $('game-recap').innerHTML=`<h3>Your round-by-round recap</h3><div class="recap-grid">${gameHistory.map((r,i)=>`<div class="recap-cell ${r.correct?'won':'lost'}" title="${resultType(r.guess,r.actual)}"><span>Round ${i+1}</span><strong>${r.correct?'✓':'×'}</strong><small>${resultType(r.guess,r.actual)}</small></div>`).join('')}</div>`;
 celebrate(45);
}
$('sound-toggle').onclick=()=>{sound=!sound;$('sound-toggle').setAttribute('aria-pressed',String(sound));$('sound-toggle').textContent=sound?'Sound on':'Sound off';if(sound)playTone(true);};
function playTone(correct){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});for(let i=0;i<(correct?2:1);i++){const o=audio.createOscillator(),g=audio.createGain(),start=audio.currentTime+i*.09;o.frequency.value=correct?(i?660:440):220;o.type='sine';g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(.06,start+.01);g.gain.exponentialRampToValueAtTime(.001,start+.16);o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+.18);}}catch{sound=false;$('sound-toggle').textContent='Sound unavailable';$('sound-toggle').setAttribute('aria-pressed','false');}}
function celebrate(count){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const area=$('confetti');for(let i=0;i<count;i++){const el=document.createElement('i');el.style.cssText=`--x:${Math.random()*100}vw;--spin:${Math.random()*720}deg;--delay:${Math.random()*.3}s;--color:${['#d0f58a','#a69aff','#f3bf81','#66d2bc'][i%4]}`;area.append(el);setTimeout(()=>el.remove(),2100);}}
document.addEventListener('keydown',e=>{if(document.body.dataset.view!=='game'||document.querySelector('dialog[open]')||!model||$('game-content').hidden||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;if(!answered&&(e.key==='1'||e.key==='2')){e.preventDefault();guess(e.key==='2'?1:0);}else if(answered&&e.key==='Enter'&&!['BUTTON','A'].includes(document.activeElement.tagName)){e.preventDefault();$('next-round').click();}});
async function init(){
 for(const id of ['sample','upload','guess-keep','guess-cancel'])$(id).disabled=true;
 showView(location.hash.slice(1)||'dashboard');
 try{
  [model,samples]=await Promise.all(['model.json','samples.json'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error('A model file could not be loaded. Please refresh the page.');return r.json();}));
  $('load-state').textContent='Model ready · 100 decision trees · choose a sample batch or upload your CSV.';
  for(const id of ['sample','upload','guess-keep','guess-cancel'])$(id).disabled=false;
  startGame();
 }catch(e){error(e.message);$('load-state').textContent='Model not loaded. Refresh to try again.';$('game-hotel').textContent='Model unavailable';$('game-facts').textContent='Refresh the page to load the model and historical examples.';}
}
init();

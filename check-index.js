
const $=id=>document.getElementById(id);
let all=[],deck=[],i=0,score=0,mode='Classic',responses=[];
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]/gu,'')}
async function init(){
 try{
  let r=await fetch('/api/questions').catch(()=>null);
  if(!r||!r.ok)r=await fetch('./data/questions.json');
  const d=await r.json();all=d.questions||[];
  $('empty').classList.toggle('hidden',all.length>0);
  $('start').classList.toggle('hidden',!all.length);
  buildCountOptions();
 }catch{$('empty').textContent='Could not load the question bank. Please restart the local server.'}
}
function buildCountOptions(){
 const total=all.length, half=Math.ceil(total/2);
 const opts=[{value:10,label:'10 questions'},{value:30,label:'30 questions'},{value:half,label:`${half} questions`},{value:total,label:`${total} questions`}]
 .filter((o,index,arr)=>o.value>0&&arr.findIndex(x=>x.value===o.value)===index);
 $('questionCount').innerHTML='';
 opts.forEach(o=>{const el=document.createElement('option');el.value=o.value;el.textContent=o.label;$('questionCount').append(el)});
 const preferred=opts.find(o=>o.value===10)||opts[0];if(preferred)$('questionCount').value=preferred.value;
}
function start(shuffle){
 const requested=Number($('questionCount').value)||all.length;
 let pool=[...all];if(shuffle)pool.sort(()=>Math.random()-.5);
 deck=pool.slice(0,Math.min(requested,pool.length));
 i=0;score=0;responses=[];mode=shuffle?'Random':'Classic';
 $('result').classList.add('hidden');$('start').classList.add('hidden');$('empty').classList.add('hidden');$('game').classList.remove('hidden');show();
}
function show(){
 const p=deck[i];$('personImage').src=p.image;$('q').textContent=`Question ${i+1} / ${deck.length}`;$('mode').textContent=mode;
 $('bar').style.width=(i/deck.length*100)+'%';$('answer').value='';$('answer').disabled=false;
 $('next').textContent=i===deck.length-1?'Finish quiz':'Next →';$('skip').classList.remove('hidden');$('answer').focus();
}
function saveAnswer(skipped=false){
 const value=$('answer').value.trim(),p=deck[i];
 responses[i]={question:p,userAnswer:skipped||!value?'Skipped':value};
}
function next(skipped=false){
 saveAnswer(skipped);
 if(i<deck.length-1){i++;show()}else finish();
}
function evaluate(){
 score=0;
 responses.forEach(r=>{
  const accepted=[r.question.name,...String(r.question.aliases||'').split(',')].map(norm).filter(Boolean);
  r.correct=!!r.userAnswer&&r.userAnswer!=='Skipped'&&accepted.includes(norm(r.userAnswer));
  if(r.correct)score+=10;
 });
}
function renderReview(filter='all'){
 $('reviewList').innerHTML='';
 const rows=responses.map((r,index)=>({...r,index})).filter(r=>filter==='all'||!r.correct);
 if(!rows.length){$('reviewList').innerHTML='<div class="empty-filter">No wrong answers. Amazing! 💖</div>';return}
 rows.forEach(r=>{
  const item=document.createElement('article');item.className='review-item';
  const img=document.createElement('img');img.src=r.question.image;img.alt='Question '+(r.index+1);
  const meta=document.createElement('div');meta.className='review-meta';
  const title=document.createElement('strong');title.textContent='Question '+(r.index+1);
  const status=document.createElement('span');status.className='status-pill '+(r.correct?'correct':'incorrect');status.textContent=r.correct?'✓ Correct':'✗ Incorrect';
  meta.append(title,status);
  const answer=document.createElement('p');answer.textContent='Your answer: '+r.userAnswer;
  item.append(img,meta,answer);
  if(!r.correct){const correct=document.createElement('p');correct.className='incorrect';correct.style.fontWeight='900';correct.textContent='Correct answer: '+r.question.name;item.append(correct)}
  $('reviewList').append(item);
 });
}
function finish(){
 evaluate();$('game').classList.add('hidden');$('result').classList.remove('hidden');
 $('final').textContent=`${score} / ${deck.length*10}`;
 $('resultText').textContent=`${responses.filter(r=>r.correct).length} correct · ${responses.filter(r=>!r.correct).length} incorrect`;
 document.querySelectorAll('.filter-btn').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
 renderReview('all');$('bar').style.width='100%';
}
$('classic').onclick=()=>start(false);$('random').onclick=()=>start(true);
$('next').onclick=()=>next(false);$('skip').onclick=()=>next(true);
$('answer').onkeydown=e=>{if(e.key==='Enter')next(false)};
document.querySelectorAll('.filter-btn').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('.filter-btn').forEach(x=>x.classList.toggle('active',x===b));renderReview(b.dataset.filter)
});
$('again').onclick=()=>{$('result').classList.add('hidden');$('start').classList.remove('hidden')};
init();

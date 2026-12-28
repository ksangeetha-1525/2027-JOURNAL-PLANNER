(async()=>{
const $=id=>document.getElementById(id), status=t=>$('status').textContent=t;
const NS='http://www.w3.org/2000/svg';
const FILL={0:['#f2a7c3'],1:['#2f6f6a'],2:['#4a9fc9'],3:['#f7c0d4','#e8739f','#b02a5f'],4:['#f2a7c3','#c9b6ea','#bfe3f5','#ffd9a8','#c8e6c9'],5:['#d6568a']};
let data;
data=window.PAGES;if(!data){status('pages.js is missing. Keep all files in one folder.');return}
const P=data.pages, store={}, loaded=new Set();
let col=null, assets=null, cur=0, zoom=1, chain=Promise.resolve(), timer;
const local={get:k=>{try{return JSON.parse(localStorage.getItem('j27:'+k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem('j27:'+k,JSON.stringify(v));return true}catch(e){return false}}};

const names=P.map((p,i)=>i===0?'Cover':(p.t||'Page '+(i+1)));
names.forEach((t,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+'. '+t;$('jump').append(o)});

const pending=(()=>{try{return JSON.parse(localStorage.getItem('j27:pending'))||{}}catch(e){return {}}})();
const savePending=()=>local.set('pending',pending);
function merge(base,i){const o={...base};for(const k in pending[i]||{}){const v=pending[i][k];if(v==null)delete o[k];else o[k]=v}return o}
function vals(i){if(!store[i])store[i]={...(local.get(i)||{})};return store[i]}
async function pull(i){
  if(!col||loaded.has(i))return;
  try{const s=await col.doc('p'+i).get();loaded.add(i);
    if(s.exists){store[i]=merge(s.data().v,i);local.set(i,store[i]);if(i===cur&&!document.activeElement.classList.contains('f'))draw()}
  }catch(e){status('Could not reach saved entries. What you type stays on this device.')}
}
function change(i,k,v){
  const o=vals(i); if(v===''||v==null||v===0)delete o[k];else o[k]=v;
  const ok=local.set(i,o);(pending[i]||={})[k]=(v===''||v==null||v===0)?null:v;savePending();status(col?'Saving…':ok?'Saved on this device only':'Not saved: storage is unavailable');
  clearTimeout(timer);timer=setTimeout(flush,800);
}
function flush(){
  if(!col)return;
  chain=chain.then(async()=>{for(const i in {...pending}){
    if(!loaded.has(+i)){await pull(+i);if(!loaded.has(+i))continue}
    const sent=JSON.stringify(pending[i]);
    try{await col.doc('p'+i).set({v:{...vals(+i)}});if(JSON.stringify(pending[i])===sent){delete pending[i];savePending()}}
    catch(e){status('Not saved online yet. Kept on this device.');return}
  }
  if(Object.keys(pending).length){clearTimeout(timer);timer=setTimeout(flush,3000)}else status('Saved');});
}
function el(tag,at){const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);return e}
function draw(){
  const p=P[cur], box=$('page'), v=vals(cur); box.innerHTML='';
  const svg=el('svg',{viewBox:'0 0 595.3 841.9'});svg.innerHTML=p.s;box.append(svg);
  for(const [x,y,w,h,to] of p.l){const r=el('rect',{x,y,width:w,height:h,class:'lk'});r.onclick=()=>go(to);svg.append(r)}
  p.f.forEach((f,k)=>{
    if(f[0]==='c'){
      const [,d,mode]=f;
      const s=d[0]==='r'?el('rect',{x:d[1],y:d[2],width:d[3],height:d[4],rx:d[5]}):d[0]==='o'?el('circle',{cx:d[1],cy:d[2],r:d[3]}):el('path',{d:d[1]});
      s.setAttribute('class','tap');const c=FILL[mode];
      const paint=()=>{const n=vals(cur)[k]||0;s.style.fill=n?c[n-1]:'transparent';s.style.fillOpacity=mode===5?1:.6};
      paint();s.onclick=()=>{change(cur,k,((vals(cur)[k]||0)+1)%(c.length+1));paint()};svg.append(s);return;
    }
    const [type,x,y,w,h,rot]=f;
    const e=document.createElement(type==='p'?'button':(type==='a'||type==='n')?'textarea':'input');
    e.className='f';
    Object.assign(e.style,{left:x/5.953+'%',top:y/8.419+'%',width:w/5.953+'%',height:h/8.419+'%'});
    if(rot)e.style.transform=`rotate(${rot}deg)`;
    if(type==='p'){
      e.classList.add('ph');e.setAttribute('aria-label','Add a photo');
      if(v[k])e.style.backgroundImage=`url("${String(v[k]).replace(/["\\\n]/g,'')}")`;
      e.onclick=()=>{const page=cur;$('pic').onchange=()=>photo(page,k);$('pic').value='';$('pic').click()};
    }else{
      if(type==='n')e.style.lineHeight=18/5.953+'cqw';
      if(type==='a')e.style.fontSize='1.4cqw';
      e.value=v[k]||'';e.setAttribute('aria-label','Entry '+(k+1));
      const page=cur;e.oninput=()=>change(page,k,e.value);
      if(e.tagName==='INPUT')e.onkeydown=ev=>{if(ev.key==='Enter'){const a=[...box.querySelectorAll('input.f')];a[a.indexOf(e)+1]?.focus()}};
    }
    box.append(e);
  });
}
async function photo(page,k){
  const file=$('pic').files[0];if(!file)return;
  status('Adding photo…');
  try{
    const bmp=await createImageBitmap(file), s=Math.min(1,900/Math.max(bmp.width,bmp.height)), cv=document.createElement('canvas');
    cv.width=bmp.width*s;cv.height=bmp.height*s;cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    let url;
    if(assets){const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.82));url=(await assets.upload(blob)).url}
    else url=cv.toDataURL('image/jpeg',.7);
    change(page,k,url);if(page===cur)draw();
  }catch(e){status('That photo could not be added.')}
}
function go(i){cur=Math.max(0,Math.min(P.length-1,i));$('jump').value=cur;history.replaceState(null,'','#p'+(cur+1));draw();scrollTo(0,0);pull(cur)}
$('prev').onclick=()=>go(cur-1);$('next').onclick=()=>go(cur+1);$('idx').onclick=()=>go(data.keys.index);
$('jump').onchange=e=>go(+e.target.value);
$('today').onclick=()=>{const d=new Date();if(d.getFullYear()===2027)go(data.keys[`d${d.getMonth()+1}-${d.getDate()}`]);else{go(data.keys['d1-1']);status('Daily pages start on 1 January 2027')}};
const size=z=>{zoom=Math.max(1,Math.min(3,z));$('page').style.width=zoom===1?'':zoom*100+'%'};
$('zi').onclick=()=>size(zoom+.5);$('zo').onclick=()=>size(zoom-.5);
$('bk').onclick=async()=>{
  status('Preparing backup…');
  const all={};
  try{
    if(col){const q=await col.get();q.docs.forEach(d=>all[d.id.slice(1)]=d.data().v)}
    P.forEach((_,i)=>{const v=store[i]||local.get(i);if(v&&(!all[i]||pending[i]||!col))all[i]=merge(all[i]||v,i)});
  }catch(e){status('Could not read all saved entries, so no backup was made.');return}
  try{const dl=await window.claude?.use('downloads');if(!dl){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(all)],{type:'application/json'}));a.download='journal-2027-backup.json';a.click();status('Backup saved');return}
    await dl.save({filename:'journal-2027-backup.json',data:JSON.stringify(all)});status('Backup saved')}catch(e){status('Backup was not downloaded.')}
};
$('rs').onclick=()=>{$('file').value='';$('file').click()};
$('file').onchange=async()=>{try{const all=JSON.parse(await $('file').files[0].text());for(const i in all){if(!P[i])continue;await pull(+i);for(const k in all[i])change(+i,k,all[i][k])}draw()}catch(e){status('That backup file could not be read.')}};
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowLeft')go(cur-1);if(e.key==='ArrowRight')go(cur+1)});

go((parseInt(location.hash.slice(2))||1)-1);status('Ready');
try{
  const db=await window.claude?.use('db'), user=await window.claude?.use('user');
  const id=user&&await user.id();
  assets=await window.claude?.use('assets');
  if(db&&id){col=db.collection('data/users/'+id);await pull(cur);flush();status('Ready. Entries save automatically.')}
  else status('Entries are saved on this device only.');
}catch(e){status('Entries are saved on this device only.')}
})();

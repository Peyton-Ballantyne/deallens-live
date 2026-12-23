'use strict';
const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const element=(tag,value)=>{const e=document.createElement(tag); if(value!==undefined)e.textContent=value; return e;};
const option=(name,value)=>new Option(name,value);
const names={finetuned:'Fine-tuned DistilBERT',tfidf:'TF-IDF',keyword:'Keyword rules',frozen:'Frozen DistilBERT',finetuned_25:'Fine-tuned · 25% data',finetuned_seed7:'Fine-tuned · Seed 7'};
const icons=['M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4m-6 4v-4h12v4','M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M8 12h8','M12 2l8 4v6q0 5-8 10q-8-5-8-10V6z M9 12l2 2l4-5','M3 7h18M12 3v17m-5 0h10M6 7l-4 8q4 3 8 0z M18 7l-4 8q4 3 8 0z','M10 13q-2-3 1-6l3-3a4.25 4.25 0 0 1 6 6l-3 3 M14 11q2 3-1 6l-3 3a4.25 4.25 0 0 1-6-6l3-3'];
let data, source='example', worker, upload='', fileVersion=0, running=false, active, cached;
const message=value=>$('message').textContent=value;
function current() {
  if (source==='example') return data?.examples[$('sample').selectedIndex]||{text:''};
  if (source==='paste') return {title:'Pasted contract text',text:$('input').value};
  return {title:$('file').files[0]?.name,text:upload};
}
function press(selector,button){all(selector).forEach(b=>b.setAttribute('aria-pressed',String(b===button)));}
all('[data-page]').forEach(button=>button.onclick=()=>{
  press('[data-page]',button);
  all('main>section').forEach(e=>e.hidden=e.id!==button.dataset.page);
});
function refresh(){
  if(running){worker?.terminate();worker=null;running=false;}
  $('analyze').textContent='Analyze contract';
  if(active) message('Select Analyze contract to refresh the findings.');
  else message('');
  active=null;
  $('output').hidden=true;$('scope').hidden=false;
  const doc=current();
  $('original').hidden=source==='paste'||!doc.text;
  $('original').open=false;$('sourceText').textContent=doc.text;
  if(source==='example'&&doc.text) $('meta').textContent=doc.text.trim().split(/\s+/).length.toLocaleString('en-US')+' words  ·  CUAD test set  ·  CC BY 4.0';
  $('hint').textContent=$('model').value==='keyword'?'Keyword rules give the same flags in both modes.':'Catch more potential clauses at the cost of more false alarms.';
  if(source!=='example') $('hint').textContent+= $('model').value==='finetuned'?' First use loads a 266 MB model in your browser. Use public text only.':' Processing stays in your browser. Use public text only.';
  $('analyze').disabled=!data||!doc.text.trim();
}
all('[data-source]').forEach(button=>button.onclick=()=>{
  if(source===button.dataset.source)return;
  press('[data-source]',button);source=button.dataset.source;
  for(const id of ['paste','upload','example']) $(id).hidden=id!==source;
  refresh();
});
for (const id of ['sample','model','broad']) $(id).onchange=refresh;
$('input').oninput=refresh;
$('file').onchange=async()=>{
  const version=++fileVersion,file=$('file').files[0];
  upload='';refresh();
  if(!file)return;
  $('fileInfo').textContent='Reading document…';
  try{
    if(file.size>20000000) throw Error('Choose a file up to 20 MB.');
    let text='';
    if(/\.pdf$/i.test(file.name)){
      const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
      const pdf=await import(base+'pdf.min.mjs');
      pdf.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
      const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
      for(let i=1;i<=doc.numPages&&text.length<=200000;i++){
        if(version!==fileVersion)return;
        const page=await doc.getPage(i), content=await page.getTextContent();
        text+=(i===1?'':'\n\n')+content.items.map(t=>t.str+(t.hasEOL?'\n':' ')).join('').trim();
      }
      await doc.destroy();
    }else if(/\.txt$/i.test(file.name)) text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    else throw Error('Choose a searchable PDF or UTF-8 TXT.');
    if(version!==fileVersion)return;
    if(!text.trim())throw Error('No readable text. Run OCR on scans or paste the original wording.');
    if(text.length>200000)throw Error('Please use an excerpt of at most 200,000 characters.');
    upload=text;$('fileInfo').textContent=text.length.toLocaleString()+' characters · Verify extracted text before analysis.';
    if(source==='upload')refresh();
  }catch(e){if(version===fileVersion)$('fileInfo').textContent='Unable to read this file. '+e.message+' Try pasting text.';}
};
function analyze(){
  if(running){refresh();return;}
  const doc=current(),model=$('model').value;
  if(!doc.text.trim())return;
  if(active&&active.model===model&&active.doc.text===doc.text){showResults();return;}
  if(source==='example'){render(doc,model,{windows:doc.windows,scores:doc[model]});return;}
  if(cached&&cached.text===doc.text&&cached.model===model){render(doc,model,cached.result);return;}
  running=true;$('analyze').textContent='Cancel analysis';message('Reading contract…');
  function failure(error){
    refresh();message('Could not finish the review. '+error+' Try TF-IDF or the public example.');
  }
  try{
    worker ||= new Worker('inference.js');
    worker.onerror=e=>failure(e.message||'The browser worker did not start.');
    worker.onmessage=({data:res})=>{
      if(res.status){message(res.status);return;}
      if(res.error){failure(res.error);return;}
      cached={text:doc.text,model,result:res};
      running=false;$('analyze').textContent='Analyze contract';render(doc,model,res);
    };
    worker.postMessage({model,text:doc.text});
  }catch(e){failure(e.message);}
}
$('analyze').onclick=analyze;
function showResults(){
  $('output').hidden=false;$('scope').hidden=true;
  $('summary').focus({preventScroll:true});$('summary').scrollIntoView({block:'start'});
}
function render(doc,model,result){
  message('');
  const broad=$('broad').checked, limits=data.thresholds[model][Number(broad)], chars=Array.from(doc.text);
  const passages=result.windows.map(([a,b],i)=>({a,b,index:i+1,text:chars.slice(a,b).join(''),scores:result.scores[i],max:Math.max(...result.scores[i])}));
  const flags=passages.flatMap(p=>p.scores.map((score,j)=>({p,j,score,label:data.labels[j],note:''})).filter(f=>f.score>=limits[f.j])).sort((a,b)=>b.score-a.score);
  active={flags,limits,doc,model,broad,passages};
  $('counts').replaceChildren();
  for(const [label,count] of [['Passages reviewed',passages.length],['Passages flagged',new Set(flags.map(f=>f.p.index)).size],['Provision types flagged',new Set(flags.map(f=>f.j)).size]]){
    const card=element('div',label);card.append(element('strong',count));$('counts').append(card);
  }
  $('runMode').textContent=(source==='example'?'Saved CUAD test predictions':'Live browser inference')+' · '+names[model]+' · '+(broad?'Broader':'Standard')+' review';
  $('budget').value='20';ranking();
  $('filters').replaceChildren();
  for(const label of data.labels){
    const b=element('button',label);b.setAttribute('aria-pressed','true');
    b.onclick=()=>{b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true');evidence();};
    $('filters').append(b);
  }
  evidence();
  $('checklist').hidden=!flags.length;$('rows').replaceChildren();
  flags.forEach(f=>{
    const row=element('tr'), cell=element('td'), box=element('textarea');
    box.rows=2;box.placeholder='Add note';box.setAttribute('aria-label','Analyst notes · '+f.label+' · Passage '+f.p.index);
    box.oninput=()=>f.note=box.value;cell.append(box);
    row.append(element('td',f.p.index),element('td',f.label),cell,element('td',f.score.toFixed(4)),element('td',data.questions[f.label]));
    $('rows').append(row);
  });
  showResults();
}
function ranking(){
  const ranked=[...active.passages].sort((a,b)=>b.max-a.max).slice(0,Math.ceil(active.passages.length*Number($('budget').value)/100));
  $('rankSelect').replaceChildren(...ranked.map((p,i)=>option('#'+(i+1)+' · Passage '+p.index+' · '+data.labels[p.scores.indexOf(p.max)],i)));
  $('selected').textContent=ranked.length+' of '+active.passages.length+' passages selected after rounding up.';
  $('rankSelect').onchange=()=>$('rankQuote').textContent=ranked[$('rankSelect').selectedIndex].text;
  $('rankSelect').onchange();
}
$('budget').onchange=ranking;
function evidence(){
  const enabled=all('#filters button').map(b=>b.getAttribute('aria-pressed')==='true');
  $('cards').replaceChildren();
  for(const f of active.flags.filter(f=>enabled[f.j])){
    const row=element('details'), head=element('summary'), inner=element('div');inner.className='inner';
    head.append(element('span','Score '+f.score.toFixed(4)),f.label+' · Passage '+f.p.index);
    inner.append(element('b',data.questions[f.label]),element('blockquote',f.p.text),element('p','Threshold '+active.limits[f.j].toFixed(2)+' · Characters '+f.p.a+'–'+f.p.b+' · '+(active.doc.name||active.doc.title)));
    row.append(head,inner);$('cards').append(row);
  }
  if(!$('cards').children.length)$('cards').append(element('p','No flags match these filters. Relevant clauses may still be present.'));
}
function csvCell(value){
  let s=String(value);
  if(/^\s*[=+@-]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
$('download').onclick=()=>{
  const rows=[['Source','Model','Review mode','Window','Category','Model score','Review question','Source start','Source end','Evidence','Analyst notes']];
  for(const f of active.flags)rows.push([active.doc.title,$('model').selectedOptions[0].text,active.broad?'Broader':'Standard',f.p.index,f.label,f.score.toFixed(4),data.questions[f.label],f.p.a,f.p.b,f.p.text,f.note]);
  const blob=new Blob([rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const link=element('a');link.href=URL.createObjectURL(blob);link.download='deallens_diligence_checklist.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
};
$('chart').onchange=()=>{$('plot').src=$('chart').value+'.png';$('plot').alt=$('chart').selectedOptions[0].text;};
fetch('contracts.json').then(r=>r.json()).then(dataset=>{
  data=dataset;
  data.examples.forEach((d,i)=>$('sample').append(option(d.name,i)));
  data.labels.forEach((label,i)=>{
    const chip=element('span'),icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),line=document.createElementNS(icon.namespaceURI,'path');
    icon.setAttribute('viewBox','0 0 24 24');line.setAttribute('d',icons[i]);icon.append(line);
    chip.append(icon,label.replace(' For ',' for '));document.querySelector('.types').append(chip);
    const q=element('p');q.append(element('b',label),data.questions[label]);$('questions').append(q);
  });
  Object.entries(data.metrics).sort((a,b)=>b[1].macro_f1-a[1].macro_f1).forEach(([name,m])=>{
    const row=element('tr');row.append(element('td',names[name]));
    for(const key of ['macro_f1','macro_recall','macro_precision'])row.append(element('td',m[key].toFixed(3)));
    row.append(element('td',m.macro_f1_ci95.map(n=>n.toFixed(3)).join(' – ')));$('stats').append(row);
  });
  refresh();
}).catch(()=>message('The examples could not load. Please reload the page.'));

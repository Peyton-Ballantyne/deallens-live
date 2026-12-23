/* Run models in a worker. Only static assets are fetched. Text never enters a URL. */
'use strict';
const ortBase='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
let vocab, baseline, session;
const notify = status => postMessage({status});
async function asset(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error('Could not load '+path+'. Check your internet connection and try again.');
  return response;
}
async function transformer() {
  if (session) return session;
  notify('Loading the trained transformer on this device…');
  if (!self.ort) importScripts(ortBase+'ort.min.js');
  ort.env.wasm.wasmPaths = ortBase;
  ort.env.wasm.numThreads = 1;
  const files = await (await asset('model.json')).json();
  const buffer = new Uint8Array(files.reduce((n,f)=>n+f.length,0));
  let offset=0;
  for (const f of files) {
    const bytes=await (await asset(f.name)).arrayBuffer();
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if (Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==f.sha256)
      throw Error('Model integrity check failed. Refresh the page to load the latest files.');
    buffer.set(new Uint8Array(bytes),offset); offset+=bytes.byteLength;
    notify('Loading DistilBERT · '+Math.round(100*offset/buffer.length)+'%');
  }
  notify('Preparing the transformer…');
  session=await ort.InferenceSession.create(buffer,{executionProviders:['wasm']});
  return session;
}

// Uncased WordPiece. Offsets are Unicode character indices, as in the Python app.
function tokenize(text) {
  const tokens=[], chars=Array.from(text);
  let word=[], offsets=[];
  function flush() {
    if (!word.length) return;
    const parts=[];
    let start=0;
    while (start<word.length && word.length<=100) {
      let end=word.length;
      while (end>start) {
        const id=vocab.get((start?'##':'')+word.slice(start,end).join(''));
        if (id!==undefined) { parts.push([id,offsets[start],offsets[end-1]+1]);break; }
        end--;
      }
      if (start===end) break;
      start=end;
    }
    if (start!==word.length) tokens.push([100,offsets[0],offsets[offsets.length-1]+1]);
    else tokens.push(...parts);
    word=[];offsets=[];
  }
  chars.forEach((ch,i)=>{
    if (/\s/u.test(ch)) {flush();return;}
    if (/[\p{C}\uFFFD]/u.test(ch)) return;
    if (/[!-/:-@\[-`{-~\p{P}\p{Script=Han}]/u.test(ch)) {
      flush();tokens.push([vocab.get(ch)??100,i,i+1]);return;
    }
    for (const part of ch.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu,'')) {
      word.push(part); offsets.push(i);
    }
  });
  flush();
  return tokens;
}
const rules=[/change\s+(?:in|of)\s+control|changes?\s+of\s+ownership|controlling\s+interest/i,
 /terminat\w*.{0,70}(?:convenience|without\s+cause|any\s+reason)|(?:convenience|without\s+cause).{0,70}terminat/is,
 /exclusiv\w*|sole\s+(?:supplier|distributor|provider)/i,
 /non[ -]?compet\w*|covenant\s+not\s+to\s+compete/i,
 /assign\w*.{0,100}(?:consent|approval)|(?:consent|approval).{0,100}assign/is];
function tfidf(text) {
  const words=text.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu)||[];
  const counts=new Map();
  for(const term of words.concat(words.slice(1).map((w,i)=>words[i]+' '+w))) {
    const index=baseline.dict.get(term);
    if (index!==undefined) counts.set(index,(counts.get(index)||0)+1);
  }
  const values=Array.from(counts,([i,c])=>[i,(1+Math.log(c))*baseline.idf[i]]);
  const norm=Math.sqrt(values.reduce((a,[,v])=>a+v*v,0))||1;
  return baseline.coef.map((row,k)=>1/(1+Math.exp(-baseline.bias[k]-values.reduce((a,[i,v])=>a+v*row[i],0)/norm)));
}
async function predict(text,model) {
  if (!vocab) vocab=new Map((await (await asset('vocab.txt')).text()).split(/\r?\n/).map((v,i)=>[v,i]));
  const chars=Array.from(text), tokens=tokenize(text), windows=[], scores=[];
  if (!tokens.length) throw Error('The document contains no readable text.');
  if (model==='tfidf' && !baseline) {
    baseline=await (await asset('baseline.json')).json();
    baseline.dict=new Map(baseline.vocab.map((v,i)=>[v,i]));
  }
  if (model==='finetuned') await transformer();
  for (let i=0;i<tokens.length;i+=190) {
    const end=Math.min(i+254,tokens.length);
    const a=tokens[i][1], b=tokens[end-1][2], passage=chars.slice(a,b).join('');
    windows.push([a,b]);
    if (model==='keyword') scores.push(rules.map(re=>Number(re.test(passage))));
    else if (model==='tfidf') scores.push(tfidf(passage));
    else {
      const pieces=tokenize(passage).slice(0,254).map(t=>t[0]);
      const ids=BigInt64Array.from([101,...pieces,102],BigInt);
      const result=await session.run({ids:new ort.Tensor('int64',ids,[1,ids.length])});
      scores.push(Array.from(result.scores.data));
      notify('Analyzing passage '+scores.length+' of '+(1+Math.ceil(Math.max(0,tokens.length-254)/190))+'…');
    }
    if (end===tokens.length) break;
  }
  return {windows,scores};
}
self.onmessage=async ({data})=>{
  try { postMessage(await predict(data.text,data.model)); }
  catch(e) { postMessage({error:e.message||String(e)}); }
};

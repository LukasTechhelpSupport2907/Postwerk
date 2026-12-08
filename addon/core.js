const DEFAULTS={provider:"ollama",key:{},model:{},ollama:"https://ollama.com",openai:"https://api.openai.com/v1",maxOut:0,maxChars:4000,maxDay:0,maxMails:100,temp:0,lang:"Deutsch",extra:"",sysSort:"Du sortierst E-Mails.",sysSum:"Fasse die Mail kurz zusammen und nenne Aufgaben und Fristen.",sysReply:"Schreibe eine kurze Antwort in der Sprache der Mail. Keine unklaren Zusagen.",junk:0,unread:false,skip:"",used:{},verified:{},
prompts:[{name:"Übersetzen",text:"Übersetze ins {%lang%}:\n{%mail_body%}"},{name:"Fehler korrigieren",text:"Korrigiere Rechtschreibung und Grammatik:\n{%mail_body%}"}],auto:false,move:true,tag:true,minConf:60,
cats:[["Wichtig","Persönlich oder dringend, braucht eine Antwort","#d7263d"],["Rechnungen","Rechnungen, Zahlungen, Bestellungen","#1b8a5a"],["Arbeit","Beruf und Projekte","#2438c8"],["Newsletter","Newsletter und Werbung","#8a5cf6"],["Verdächtig","Spam oder Phishing","#e8710a"]].map(([name,desc,color])=>({name,desc,color}))};
const settings=async()=>({...DEFAULTS,...await messenger.storage.local.get()});
async function http(url,opt={}){
  const r=await fetch(url,{...opt,signal:AbortSignal.timeout(120000)});
  if(!r.ok) throw new Error(`Fehler ${r.status}: ${(await r.text()).slice(0,200)}`);
  return r.json();
}
const post=(url,headers,body)=>http(url,{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
const G="https://generativelanguage.googleapis.com/v1beta/";
const claudeHead=k=>({"x-api-key":k,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"});
const auth=k=>k?{authorization:"Bearer "+k}:{};
const opt=(name,v)=>v>0?{[name]:v}:{};
const P={
 ollama:{list:async(s,k)=>{
   const l=(await http(s.ollama+"/api/tags",{headers:auth(k)})).models.map(m=>m.name);
   const r=await fetch(s.ollama+"/api/chat",{method:"POST",headers:auth(k),body:JSON.stringify({model:l[0],stream:false,messages:[{role:"user",content:"1"}],options:{num_predict:1}})});
   if(r.status==401) throw new Error("Der API-Schlüssel wurde abgelehnt.");
   return l;},
  ask:async(s,m,sys,t,k)=>{const r=await post(s.ollama+"/api/chat",auth(k),{model:m,stream:false,messages:[{role:"system",content:sys},{role:"user",content:t}],options:{...opt("num_predict",s.maxOut),...opt("temperature",s.temp)}});
   return [r.message.content,(r.prompt_eval_count||0)+(r.eval_count||0)];}},
 claude:{list:async(s,k)=>(await http("https://api.anthropic.com/v1/models?limit=1000",{headers:claudeHead(k)})).data.map(m=>m.id),
  ask:async(s,m,sys,t,k)=>{const r=await post("https://api.anthropic.com/v1/messages",claudeHead(k),{model:m,max_tokens:s.maxOut||4096,...opt("temperature",s.temp),system:sys,messages:[{role:"user",content:t}]});
   return [r.content.map(c=>c.text||"").join(""),r.usage.input_tokens+r.usage.output_tokens];}},
 gemini:{list:async(s,k)=>(await http(G+"models?pageSize=1000",{headers:{"x-goog-api-key":k}})).models.filter(m=>m.supportedGenerationMethods.includes("generateContent")).map(m=>m.name.replace("models/","")),
  ask:async(s,m,sys,t,k)=>{const r=await post(`${G}models/${m}:generateContent`,{"x-goog-api-key":k},{systemInstruction:{parts:[{text:sys}]},contents:[{parts:[{text:t}]}],generationConfig:{...opt("maxOutputTokens",s.maxOut),...opt("temperature",s.temp)}});
   return [r.candidates[0].content.parts.map(p=>p.text||"").join(""),r.usageMetadata?.totalTokenCount||0];}},
 openai:{list:async(s,k)=>(await http(s.openai+"/models",{headers:auth(k)})).data.map(m=>m.id),
  ask:async(s,m,sys,t,k)=>{const r=await post(s.openai+"/chat/completions",auth(k),{model:m,...opt("max_completion_tokens",s.maxOut),...opt("temperature",s.temp),messages:[{role:"system",content:sys},{role:"user",content:t}]});
   return [r.choices[0].message.content,r.usage?.total_tokens||0];}}
};
async function ask(s,sys,text){
  const m=s.model[s.provider];
  if(!m) throw new Error("Bitte zuerst in den Einstellungen ein Modell wählen.");
  const day=new Date().toDateString();
  let {used={}}=await messenger.storage.local.get("used");
  if(used.day!=day) used={day,n:0};
  if(s.maxDay>0&&used.n>=s.maxDay) throw new Error("Das Tageslimit für Tokens ist erreicht.");
  const [out,n]=await P[s.provider].ask(s,m,`${sys}\n${s.extra}`,text,s.key[s.provider]);
  await messenger.storage.local.set({used:{day,n:used.n+n}});
  return out;
}

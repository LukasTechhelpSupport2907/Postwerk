const DEFAULTS={provider:"gemini",key:{},model:{},openai:"https://api.openai.com/v1",maxOut:0,maxChars:4000,maxDay:0,maxMails:100,temp:0,lang:"Deutsch",extra:"",sysSort:"Du sortierst E-Mails.",sysSum:"Fasse die Mail kurz zusammen und nenne Aufgaben und Fristen.",sysReply:"Schreibe eine kurze Antwort in der Sprache der Mail. Keine unklaren Zusagen.",junk:0,unread:false,skip:"",used:{},profiles:{},verified:{},
prompts:[{name:"Übersetzen",text:"Übersetze ins {%lang%}:\n{%mail_body%}"},{name:"Fehler korrigieren",text:"Korrigiere Rechtschreibung und Grammatik:\n{%mail_body%}"}],auto:false,move:true,tag:true,minConf:60,
cats:[["Wichtig","Persönlich oder dringend, braucht eine Antwort","#d7263d"],["Rechnungen","Rechnungen, Zahlungen, Bestellungen","#1b8a5a"],["Arbeit","Beruf und Projekte","#2438c8"],["Newsletter","Newsletter und Werbung","#8a5cf6"],["Verdächtig","Spam oder Phishing","#e8710a"]].map(([name,desc,color])=>({name,desc,color}))};
const settings=async acc=>{
  const base={...DEFAULTS,...await messenger.storage.local.get()};
  const s=structuredClone({...base,...(acc?base.profiles[acc]:null),profiles:base.profiles});
  if(!["claude","gemini","openai"].includes(s.provider))s.provider=DEFAULTS.provider;
  s.acc=acc||"";return s;
};
async function http(url,opt={}){
  let r;
  for(let i=0;;i++){
    try{r=await fetch(url,{...opt,signal:AbortSignal.timeout(120000)});}
    catch(e){throw new Error(`Keine Verbindung zu ${new URL(url).hostname}. Prüfe Internet, Firewall und Adresse.`);}
    if(![429,503,529].includes(r.status)||i==2) break;
    await new Promise(done=>setTimeout(done,3000*(i+1)));
  }
  if(!r.ok) throw new Error(`Fehler ${r.status}: ${(await r.text()).slice(0,200)}`);
  return r.json();
}
const post=(url,headers,body)=>http(url,{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
const G="https://generativelanguage.googleapis.com/v1beta/";
const claudeHead=k=>({"x-api-key":k,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"});
const auth=k=>k?{authorization:"Bearer "+k}:{};
const opt=(name,v)=>v>0?{[name]:v}:{};
const P={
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
  const day=new Date().toDateString(), slot="used_"+s.acc;
  let used=(await messenger.storage.local.get(slot))[slot]||{};
  if(used.day!=day) used={day,n:0};
  if(s.maxDay>0&&used.n>=s.maxDay) throw new Error("Das Tageslimit für Tokens ist erreicht.");
  const [out,n]=await P[s.provider].ask(s,m,`${sys}\n${s.extra}`,text,s.key[s.provider]);
  await messenger.storage.local.set({[slot]:{day,n:used.n+n}});
  return out;
}

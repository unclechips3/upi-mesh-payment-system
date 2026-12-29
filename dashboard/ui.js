const $ = id => document.getElementById(id);
const money = paise => (paise/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
let token, accounts, grant, pending, storageKey, round=0, busy=false;
const selected=()=>accounts.find(a=>a.accountNumber===$("account").value);
const notice=text=>$("notice").textContent=text;
const network=()=>window.mesh.simulate(pending?.payload||"practice",Number($("ttl").value));
const coords={Sender:[55,139],Aman:[218,63],Priya:[218,219],Kabir:[381,63],Neha:[381,219],"Bridge A":[555,63],"Bridge B":[555,219]};
function draw(){
    const sim=network();
    const visited=new Map([["Sender",Number($("ttl").value)]]);
    const path=new Set();
    for(const {from,to,ttl} of sim.rounds.slice(0,round).flat()){
        visited.set(to,ttl); path.add(from+to);
    }
    const graph=$("graph");
    graph.replaceChildren();
    function node(type,attrs,text=""){
        const el=document.createElementNS("http://www.w3.org/2000/svg",type);
        for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
        el.textContent=text; graph.append(el);
    }
    for(const [a,b] of window.mesh.links){
        const [x1,y1]=coords[a], [x2,y2]=coords[b];
        node("line",{x1,y1,x2,y2,class:path.has(a+b)?"on":""});
    }
    for(const [label,[x,y]] of Object.entries(coords)){
        const arrived=visited.has(label);
        node("circle",{cx:x,cy:y,r:29,class:arrived?"on":""});
        node("text",{x,y:y+6},arrived?String(visited.get(label)):"–");
        node("text",{x,y:y+53},label);
    }
    const n=window.mesh.bridges.filter(b=>visited.has(b)).length;
    $("round").textContent=round+" / "+sim.rounds.length;
    $("reached").textContent=n+" / 2";
    $("pending").textContent=pending?"1 packet":"Empty";
    $("trace").textContent=round===0?"Numbers show remaining hops. Step through the path to see which phones receive a copy.":
        sim.rounds[round-1].map(e=>e.from+" → "+e.to).join("   ·   ")+(round===sim.rounds.length?(n===2?"   ·   Both bridges reached.":"   ·   Increase the hop limit to 3."):"");
    $("phase").textContent=pending?"Queued":grant?"Authorized":"Practice";
    $("step").disabled=round>=sim.rounds.length;
    $("action").disabled=busy||Boolean(pending&&n!==2);
    $("action").textContent=pending?"Send ₹"+pending.amount+" via both bridges":grant?"Encrypt & queue":"Authorize up to ₹100";
    $("hint").textContent=pending?"Saved in this browser only. Upload requires connectivity.":grant?"Permit held in memory. Keep this page open while offline.":"Practice mode uses no funds.";
    $("pinbox").hidden=Boolean(grant||pending);
    $("amount").disabled=Boolean(pending||busy);
    $("account").disabled=Boolean(grant||pending||busy);
    if(pending) $("amount").value=pending.amount;
    $("balance").textContent=money(selected().balance);
}
async function api(route,body,relay=false){
    const headers={"Content-Type":"application/json"};
    if(token&&!relay) headers.Authorization="Bearer "+token;
    const response=await fetch("/api/"+route,{method:body?"POST":"GET",headers,
        body:body?JSON.stringify(body):undefined,redirect:"error",signal:AbortSignal.timeout(25000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw Error(data.message||("HTTP "+response.status+" • Check your login or connection."));
    return data;
}
async function refresh(){
    const [list,ledger]=await Promise.all([api("accounts"),api("payments")]);
    if(!list.accounts.length) throw Error("This demo requires an existing virtual account.");
    const previous=$("account").value;
    accounts=list.accounts;
    storageKey="relay-pending-v1-"+accounts[0].userId;
    pending=JSON.parse(localStorage.getItem(storageKey)||"null");
    const wanted=pending?.from||previous||"8484170976";
    $("account").replaceChildren(...accounts.map(a=>new Option(a.bankName+" • "+a.accountNumber,a.accountNumber)));
    if(accounts.some(a=>a.accountNumber===wanted)) $("account").value=wanted;
    $("rows").replaceChildren();
    if(!ledger.payments.length) $("rows").textContent="No settled payments yet.";
    for(const p of ledger.payments){
        const out=accounts.some(a=>a.accountNumber===p.from);
        const row=document.createElement("div"); row.className="entry";
        const fields=[["span",out?p.upiId:"From •"+p.from.slice(-4)],["small",new Date(p.createdAt).toLocaleString("en-IN")],["small",p._id],["strong",(out?"−":"+")+money(p.amountPaise)]];
        for(const [tag,value] of fields){
            const field=document.createElement(tag);field.textContent=value;row.append(field);
        }
        $("rows").append(row);
    }
}
function run(task){
    return async e=>{
        e.preventDefault(); if(busy)return;
        busy=true;notice("");$("action").disabled=true;$("refresh").disabled=true;
        $("account").disabled=true;$("amount").disabled=true;
        try{await task()}catch(err){notice(err.message)}
        finally{busy=false;$("refresh").disabled=false;if(!$("desk").hidden)draw()}
    };
}
$("login").onsubmit=run(async()=>{
    const password=$("password").value; $("password").value="";
    token=(await api("auth/login",{email:$("email").value.trim(),password})).token;
    await refresh();$("gate").hidden=true;$("desk").hidden=false;
});
$("exit").onclick=()=>location.reload();
$("refresh").onclick=run(refresh);
$("step").onclick=()=>{round++;draw()};
$("ttl").onchange=$("reset").onclick=$("account").onchange=()=>{round=0;draw()};

// Web Crypto returns the GCM tag appended to the ciphertext.
// Separate it to match the existing Node.js packet reader.
async function seal({permit,publicKey},amountPaise){
    const b64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
    const der=Uint8Array.from(atob(publicKey.split("\n").filter(x=>!x.startsWith("---")).join("")),c=>c.charCodeAt(0));
    const subtle=crypto.subtle;
    const rsa=await subtle.importKey("spki",der,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
    const raw=crypto.getRandomValues(new Uint8Array(32));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const aes=await subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"]);
    const plain=new TextEncoder().encode(JSON.stringify({permit,amountPaise}));
    const encrypted=new Uint8Array(await subtle.encrypt({name:"AES-GCM",iv},aes,plain));
    const wrapped=new Uint8Array(await subtle.encrypt({name:"RSA-OAEP"},rsa,raw));
    return {wrapped:b64(wrapped),iv:b64(iv),data:b64(encrypted.slice(0,-16)),tag:b64(encrypted.slice(-16))};
}
$("action").onclick=run(async()=>{
    if(pending){
        const current=network();
        if(round!==current.rounds.length||current.arrivals.length!==2) return;
        if(!confirm("Submit this virtual ₹"+pending.amount+" payment to Rahul Demo through both bridges?"))return;
        const results=await window.mesh.deliver(current.arrivals,body=>api("offline/ingest",JSON.parse(body),true));
        localStorage.removeItem(storageKey);pending=null;round=0;
        const message="One receipt • "+results[0].receipt+" • "+(results.every(r=>r.replayed)?"Already settled":"Duplicate confirmed");
        try{await refresh();notice(message)}catch{notice(message+" • Sign back in to refresh.")}
    }else if(grant){
        const amount=Number($("amount").value);
        if(!Number.isInteger(amount)||amount<1||amount>100)throw Error("Choose whole rupees from 1 to 100.");
        if(localStorage.getItem(storageKey))throw Error("Refresh to see an existing packet.");
        const packet={amount,from:selected().accountNumber,payload:JSON.stringify(await seal(grant,amount*100))};
        localStorage.setItem(storageKey,JSON.stringify(packet));
        pending=packet;grant=null;round=0;notice("Encrypted and queued. No debit yet.");
    }else{
        const pin=$("pin").value;$("pin").value="";
        grant=await api("offline/permit",{from:selected().accountNumber,to:"7000000001",upiId:"rahul-demo@mesh",pin});
        round=0;notice("Authorized for one payment. You can now queue offline.");
    }
});


/* ===== v11.2: the page for the GP, and the waiting-room screen =====
   Both only rearrange what the person entered. Nothing is added, scored, ranked by risk or interpreted. */

/* ---------- 1. the page for the GP: the third kind of summary, full==="gp" ---------- */
var GPNOTE="Written by the patient, not checked by a clinician. Skipped questions are left out. They do not mean \u201cno\u201d.";
function pick12(){return sub.full===undefined?"gp":sub.full}
/* one line of label and answer. "I'm not sure" is shown as "not sure", never dropped */
function ans12(x){return /^I(\u2019|')m not sure|^I can(\u2019|')t remember/.test(x)?"not sure":lcf(x)}
function clip12(t){t=t.trim().replace(/\s+/g," ");if(t.length<=220)return "\u201c"+t+"\u201d";return "\u201c"+t.slice(0,200).replace(/\s+\S*$/,"")+"\u2026\u201d (the rest is in my full notes)"}
function same12(a,b){return String(a).trim().toLowerCase()===String(b).trim().toLowerCase()}
function gpBrief(){
 var gl=[],de=[],qs=[],more=[],no=[],E=S.edits||{},t3=(S.top3||[]).map(function(x){return String(x||"").trim()}).filter(Boolean);
 /* wording changed by hand in another summary is respected here too, so nothing the person took out comes back */
 function ed(k){return E[k]!=null?E[k].split(/\n+/).map(function(x){return x.trim()}).filter(Boolean):null}
 function line(to,label,v,from){var own=from?ed(from):null;v=own?own.join(" "):v;if(v&&String(v).trim())to.push(label+": "+String(v).trim())}
 var first=t3[0]||"",M=S.symptoms.filter(function(s){return same12(s.name,first)})[0]||null,lead=first;
 if(!first){M=symOf(S.mainSymptom)||S.symptoms[0]||null;lead=M?M.name:S.wantMain||S.wants[0]||""}
 var s=M||symOf(S.mainSymptom)||S.symptoms[0]||null,me=ed("main"),hist=ed("hist"),meds=ed("meds"); /* s: the symptom the dates are about */
 /* ----- at a glance ----- */
 var loc=M?(M.painLoc||[]).filter(function(x){return M.name.toLowerCase().indexOf(x.toLowerCase())<0}).map(lcf).join(", "):"",sd=M&&M.side?ans12(M.side):"";if(sd==="not sure")sd="";
 var where=[loc,sd].filter(Boolean).join(", ");
 if(me&&M)gl.push(me.join(" "));else if(lead)gl.push(ucf(lead)+(where?" ("+where+")":""));
 if(s&&!me){var st=s.exN&&s.exU?"about "+s.exN+" "+(s.exN==="1"?s.exU.toLowerCase().replace(/s$/,""):s.exU.toLowerCase())+" ago":s.start?(/^I have had/.test(s.start)?"a long time ago":ans12(s.start)):"";
  var c=s.change?ans12(s.change):"",tl=[st?"started "+(st==="not sure"?"(not sure when)":st):"",s.how?(ans12(s.how)==="not sure"?"not sure how it began":ans12(s.how)):"",s.often?(ans12(s.often)==="not sure"?"not sure how often":ans12(s.often)):"",c?(c==="not sure"?"not sure if it has changed":c):"",s.still==="No"?"not happening now":""].filter(Boolean).join(", ");
  if(tl)gl.push(M?ucf(tl)+".":"About my "+lcf(s.name)+": "+tl+".")}
 /* every other thing they want to raise, by name. This list is never cut short, whatever its length */
 var also=t3.slice(1);S.symptoms.forEach(function(x){if(x!==M&&!same12(first,x.name)&&!also.some(function(y){return same12(y,x.name)}))also.push(x.name)});
 (S.myelomaPrompts||[]).forEach(function(x){also.push(x)});line(gl,"Also to cover",also.join("; "),"other");
 line(gl,"Effect on daily life",S.impact.map(lcf).join(", ")+(S.help?(S.impact.length?". ":"")+S.help:""),"impact");
 var own=ed("own"),wor=ed("worry"),worry=S.concern.trim()?clip12(S.concern):S.worryText.trim()?clip12(S.worryText):S.worries.map(lcf).join(", ");
 line(gl,"What worries me most",own?own.join(" "):wor?wor.join(" "):worry);
 if(!own)line(gl,"What I hope to leave with",S.hope.trim()?clip12(S.hope):"");
 var al=S.allergyType==="No known allergies"?"none that I know of":[S.allergyType&&(S.allergyItems||[]).length?"":S.allergyType?lcf(S.allergyType):"",(S.allergyItems||[]).join(", ")].filter(Boolean).join(": ");
 if(hist)line(gl,"Allergies and health history",hist.join(" "));else line(gl,"Allergies",al);
 line(gl,"Medicines",S.meds.map(function(m){return [m.name,m.strength,m.qty?"takes "+m.qty+" "+(m.unit||""):"",m.freq?m.freq.toLowerCase():"",(m.status||[]).filter(function(x){return x!=="Currently taking"}).join(", ").toLowerCase()].filter(Boolean).join(" ").trim()}).concat(S.medFlags.map(lcf)).join("; "),"meds");
 var q=S.questions.slice();if(S.qMain)q=[S.qMain].concat(q.filter(function(x){return x!==S.qMain}));q=q.filter(function(x){return !t3.some(function(y){return same12(x,y)})});
 if(!ed("qs"))line(gl,"My main question",q[0]||"");
 line(gl,"To help me in the room",S.support.map(lcf).join("; "),"comm");
 /* ----- more detail ----- */
 if(s&&!me){
  line(de,"When",(s.when||[]).map(function(x){return /^There is no/.test(x)?"no obvious pattern":lcf(x).replace(/^when /,"")}).join(", "));
  line(de,"Each time lasts",s.lasts?(ans12(s.lasts)==="it does not stop"?"it does not stop":ans12(s.lasts)):"");
  line(de,"Feels",(s.feel||[]).map(lcf).join(", "));line(de,"Worse with",(s.worse||[]).map(ans12).join(", "));line(de,"Helped by",(s.helps||[]).map(ans12).join(", "));
  line(de,"How much it troubles me",s.trouble?ans12(s.trouble):"");line(de,"Noticed with it",(s.prompts||[]).map(function(x){return lcf(x.replace(/\?$/,""))}).join("; "));
  line(de,"In my own words",s.note?clip12(s.note):"");line(de,"Reported by",s.reporter?lcf(s.reporter):"")}
 line(de,"Already tried",S.tried.map(lcf).join(", "),"tried");
 line(de,"Seen or tested already",S.care.map(function(v){return [v.who,v.what.join(", "),v.outcome.join(", "),v.when].filter(Boolean).join(", ")}).join("; "),"care");
 if(!hist)line(de,"Conditions",S.conds.map(function(x){return x.name+(x.status?" ("+x.status.toLowerCase()+")":"")}).join(", "));
 if(!own)line(de,"What I think it might be",S.ideas.trim()?clip12(S.ideas):"");
 if(!wor&&worry&&S.worries.length&&(S.concern.trim()||S.worryText.trim()))line(de,"Other worries",S.worries.map(lcf).join(", "));
 var w=(S.wantMain?[S.wantMain].concat(S.wants.filter(function(x){return x!==S.wantMain})):S.wants).filter(function(x){return !same12(x,lead)});line(de,"I would like help with",w.map(lcf).join(", "),"wants");
 qs=ed("qs")||q.slice(1,3);
 if(q.length>3&&!ed("qs"))more.push(q.length===4?"1 more question":(q.length-3)+" more questions");
 if(S.symptoms.length>1)more.push("details of each symptom");if(S.histOther.length)more.push("other health history");if(S.family.length)more.push("family history");if((S.diary||[]).length)more.push("symptom diary");
 if(S.agreed.length||S.agreedText||S.followUp||S.understood)more.push("what was agreed");
 if(!al&&!hist)no.push("allergies");if(!S.meds.length&&!S.medFlags.length&&!meds)no.push("medicines");
 var a=[];function sec(k,t,p,l){var o=ed("gp:"+k);if(o){p=o;l=[]}if((p&&p.length)||(l&&l.length))a.push({k:"gp:"+k,t:t,p:p||[],l:l||[]})}
 if(!gl.length&&!de.length&&!qs.length)return a;
 if(S.who&&S.who!=="Myself")sec("for","Who this is about",ed("for")||["These notes are about "+DATA.who3[S.who]+", prepared by the person helping."]);
 sec("glance","At a glance",gl);
 /* an empty allergy or medicine answer is said out loud, not left for the GP to guess */
 if(no.length)sec("gaps","Not filled in",["I have not filled in my "+no.join(" or my ")+". Please ask me."]);
 sec("detail","More detail",de);sec("qs","Other questions",[],qs);
 if(more.length)sec("more","In my full notes",[ucf(more.join(", "))+"."]);
 return a}
var _sec112=sections;sections=function(full){if(full!=="gp")return _sec112.apply(this,arguments);packSync();return gpBrief()};
var _sheet112=sheetDOM;sheetDOM=function(full,cls){if(full!=="gp")return _sheet112.apply(this,arguments);
 var d=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}),r=h("article",{class:"sheet gp12 "+(cls||"")},h("h2",{},"For my GP"),h("p",{class:"when12"},"Prepared on "+d)),sec=gpBrief();
 if(!sec.length)r.append(h("p",{class:"nk"},"Nothing has been added yet."));
 sec.forEach(function(s){var g=s.k==="gp:glance",b=h("section",{class:"s12"+(g?" big12":"")+(s.k==="gp:gaps"?" gap12":"")},h("h3",{},s.t));
  s.p.forEach(function(x,i){var c=x.indexOf(": "),lb=c>0&&c<34&&!(g&&i===0)&&(g||s.k==="gp:detail");b.append(lb?h("p",{},h("strong",{},x.slice(0,c+1)+" "),x.slice(c+2)):h("p",{class:g&&i===0?(x.length>90?"lead12 long12":"lead12"):null},x))});
  if(s.l.length)b.append(h("ul",{},s.l.map(function(x){return h("li",{},x)})));r.append(b)});
 r.append(h("p",{class:"nk"},GPNOTE+" Made with My GP Notes from Taylor Tailored. Not medical advice."));return r};
var _text112=sheetText;sheetText=function(full){if(full!=="gp")return _text112.apply(this,arguments);
 var d=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}),o=["FOR MY GP","Prepared on "+d,""];
 gpBrief().forEach(function(s){o.push(s.t.toUpperCase());s.p.forEach(function(x){o.push(x)});s.l.forEach(function(x){o.push("\u2022 "+x)});o.push("")});o.push(GPNOTE);return o.join("\n")};

/* ---------- 2. the waiting-room screen: three things and one question, then one large screen ---------- */
var _blank112=blank;blank=function(){var o=_blank112();o.waitQ="";return o};S=Object.assign(blank(),S);
var wake12=null;
function wakeOff(){if(wake12){try{wake12.release()}catch(e){}wake12=null}}
function wakeOn(){try{if(navigator.wakeLock&&!wake12)navigator.wakeLock.request("screen").then(function(w){if(mode==="wait"&&sub.show)wake12=w;else w.release()},function(){})}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState!=="visible"){wake12=null;return}if(mode==="wait"&&sub.show)wakeOn()});
function openWait(){sub={};mode="wait";route()}
function waitView(){return sub.show?waitShow():waitAsk()}
function waitAsk(){
 var w=h("div",{class:"wait12"}),ins=[],seen=[];w.append(banner(),h("h1",{},"What matters most today?"),h("p",{class:"lead"},"Write up to three things, most important first. A few words each is enough. It takes about a minute."));
 /* things already in their notes, one tap to use */
 function add(x){x=String(x||"").trim();if(x&&!seen.some(function(y){return same12(x,y)}))seen.push(x)}
 var M=symOf(S.mainSymptom);if(M)add(M.name);S.symptoms.forEach(function(s){add(s.name)});S.worries.forEach(function(x){if(!ex(x))add(x)});S.wants.forEach(function(x){if(!ex(x))add(x)});
 var chips=h("div",{class:"chipbox"}),pick=h("section",{class:"card","aria-label":"From my notes"},h("h2",{},"From my notes"),h("p",{class:"muted"},"Tap one to use it."),chips),err=h("p",{class:"err12",role:"alert"},"");
 function draw(){chips.innerHTML="";var left=seen.filter(function(x){return !S.top3.some(function(y){return same12(x,y||"")})}).slice(0,8);pick.hidden=!left.length;
  left.forEach(function(x){chips.append(h("button",{type:"button",class:"chip",onclick:function(){var i=[0,1,2].filter(function(n){return !(S.top3[n]||"").trim()})[0];if(i===undefined){err.textContent="All three are filled. Clear one first.";return}S.top3[i]=x;ins[i].value=x;err.textContent="";draw();say("Added as number "+(i+1)+": "+x);var n=$(".chip",chips)||ins[i];n.focus()}},x))})}
 var form=h("div",{class:"card"});
 [0,1,2].forEach(function(i){var id=nid("w3"),t=h("input",{type:"text",id:id,maxlength:"120",autocomplete:"off",enterkeyhint:i<2?"next":"done"});t.value=S.top3[i]||"";
  t.oninput=function(){S.top3[i]=t.value;err.textContent="";draw()};t.onkeydown=function(e){if(e.key!=="Enter")return;e.preventDefault();if(ins[i+1])ins[i+1].focus();else qi.focus()};
  ins.push(t);form.append(h("label",{class:"f",for:id},["Most important","Second (optional)","Third (optional)"][i]),t)});
 var qid=nid("wq"),qi=h("input",{type:"text",id:qid,maxlength:"160",autocomplete:"off",enterkeyhint:"done"});qi.value=S.waitQ||S.qMain||"";qi.onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();done()}};
 form.append(h("label",{class:"f",for:qid},"The one question I must ask (optional)"),qi);
 function done(){var v=ins.map(function(t){return t.value.trim()}).filter(Boolean),q=qi.value.trim();
  if(!v.length&&!q){err.textContent="Write at least one thing first.";ins[0].focus();return}
  snap();S.top3=[v[0]||"",v[1]||"",v[2]||""];
  if(q!==(S.waitQ||S.qMain||"")||!S.waitQ){var old=S.waitQ;if(old&&old!==q){var k=S.questions.indexOf(old);if(k>-1)S.questions.splice(k,1);if(S.qMain===old)S.qMain=""}
   if(q){var had=S.questions.indexOf(q)>-1;if(!had)S.questions.push(q);S.qMain=q;S.waitQ=had?"":q}else S.waitQ=""}
  sub={show:true};route()}
 w.append(pick,form,err,h("div",{class:"row"},h("button",{class:"btn full",type:"button",onclick:done},"Show my screen")),
  h("p",{class:"note"},"If you feel worse while you are waiting, tell the staff straight away. No one is watching what you write here."),
  h("div",{class:"row"},h("button",{class:"btn sec",type:"button",onclick:function(){sub={};mode="home";route()}},"\u2190 Back")));
 draw();view(w,"What matters most today?")}
function waitShow(){
 var v=S.top3.filter(function(x){return (x||"").trim()}),q=S.waitQ||S.qMain;
 if(!v.length&&!q){sub={};return waitAsk()}
 var w=h("div",{class:"wait12 show12"});w.append(banner(),h("h1",{},v.length>1?"What matters most to me today":"What I am here about"));
 if(S.who&&S.who!=="Myself")w.append(h("p",{class:"for12"},"This is about "+DATA.who3[S.who]+"."));
 function tick(key,label){var on=!!S.discussed[key],b=h("button",{type:"button",class:"done12","aria-pressed":on?"true":"false","aria-label":"Covered: "+label},h("span",{"aria-hidden":"true"},on?"\u2714":""));
  b.onclick=function(){S.discussed[key]=!S.discussed[key];var li=b.closest(".it12"),n=tick(key,label);li.classList.toggle("off12",!!S.discussed[key]);b.replaceWith(n);n.focus();say(label+(S.discussed[key]?": covered":": not covered yet"))};return b}
 var ol=h("ol",{class:"big3"});v.forEach(function(x,i){var k="3:"+x;ol.append(h("li",{class:"it12"+(S.discussed[k]?" off12":"")},h("span",{class:"n12","aria-hidden":"true"},String(i+1)),h("span",{class:"t12"},x),tick(k,x)))});if(v.length)w.append(ol);
 if(q)w.append(h("section",{class:"ask12 it12"+(S.discussed[q]?" off12":"")},h("div",{},h("h2",{},"I need to ask"),h("p",{class:"t12"},q)),tick(q,q)));
 w.append(h("p",{class:"muted tip12"},"Tap a circle once you have covered it. Written by the patient, not checked by a clinician."),
  h("div",{class:"row"},h("button",{class:"btn",type:"button",onclick:function(){sub={};mode="output";route()}},"Show the page for my GP"),h("button",{class:"btn sec",type:"button",onclick:function(){sub={};route()}},"Change these")),
  h("div",{class:"row"},h("button",{class:"btn sec",type:"button",onclick:function(){sub={};mode="after";route()}},"Note what we agreed"),h("button",{class:"btn sec",type:"button",onclick:function(){sub={};mode="home";route()}},"\u2190 Back to the start")));
 view(w,"What matters most to me today");wakeOn()}
var _route112=route;route=function(){if(mode==="wait")return waitView();wakeOff();return _route112()};
/* words typed in the waiting room are kept as a choice in the "My top three" lists on the tick screen */
var _tick112=tickView;tickView=function(){_tick112();$$("#app select").forEach(function(s){if(!/^t3/.test(s.id))return;var i=$$("#app select").filter(function(x){return /^t3/.test(x.id)}).indexOf(s),v=S.top3[i];
 if(v&&s.value!==v){s.append(h("option",{value:v},v));s.value=v}})};
/* the way in from the first screen, and a direct address: gp-notes/#waiting */
function decor12(){var hero=$(".landhero",app);if(!hero||$("#wait12",app))return;hero.insertAdjacentElement("afterend",h("section",{class:"card way12",id:"wait12","aria-labelledby":"h2w12"},h("div",{},h("h2",{id:"h2w12"},"In the waiting room now?"),h("p",{},"Pick your top three in about a minute and show them on one large screen.")),h("button",{class:"btn sec",type:"button",onclick:openWait},"Start the one-minute version")))}
var _home112=home;home=function(){_home112();decor12()};
function wait112(){if(location.hash!=="#waiting")return;try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}openWait()}
window.addEventListener("hashchange",wait112);if(mode==="home")decor12();wait112();

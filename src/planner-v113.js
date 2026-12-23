
/* ===== v11.3: after the appointment, and a shorter first screen =====
   Next steps are the person's own record. Nothing here says what should happen, or how urgent it is. */
var _blank113=blank;blank=function(){var o=_blank113();o.steps=[];o.worse="";return o};S=Object.assign(blank(),S);
var WHO13=["Me","The GP surgery","The hospital","A pharmacist","Someone helping me","I am not sure"],WHEN13=[["In a few days",3],["In one week",7],["In two weeks",14],["In four weeks",28],["In six weeks",42],["In three months",91],["In six months",182],["On a date I choose",-1],["I was not told",-2]];
var STEP13=["Have a test","Get my test results","Hear about a referral","Start or change a medicine","Book another appointment","Contact the surgery","Keep a symptom diary"];
function iso13(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function day13(x){var p=String(x).split("-");if(p.length!==3)return "";return new Date(+p[0],+p[1]-1,+p[2]).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}
function openSteps(){return (S.steps||[]).filter(function(x){return !x.done&&x.what.trim()})}
function late13(x){return x.date&&x.date<iso13(new Date())}
function stepText(x){var t=[x.who?(x.who==="I am not sure"?"not sure who does this":"by "+(x.who==="Me"?"me":lcf(x.who))):"",x.date?(late13(x)&&!x.done?"was due "+day13(x.date):"due "+day13(x.date)):x.when==="I was not told"?"I was not told when":""].filter(Boolean).join(", ");return x.what.trim()+(t?" ("+t+")":"")+(x.done?", done":"")}
/* what they came to say or ask, with whether it was covered. The same ticks as the waiting-room screen */
function asks13(){var a=[];(S.top3||[]).forEach(function(x){x=String(x||"").trim();if(x)a.push({k:"3:"+x,t:x})});var q=S.questions.slice();if(S.qMain)q=[S.qMain].concat(q.filter(function(x){return x!==S.qMain}));q.forEach(function(x){a.push({k:x,t:x,q:1})});return a}

after=function(){
 var w=h("div",{class:"after13"});w.append(banner(),h("h1",{},"What happens next?"),h("p",{class:"lead"},"Write it down while it is fresh. This is your own record. It is not a medical record and does not replace what your clinician told you."));
 var asks=asks13();
 if(asks.length){var c=h("section",{class:"card","aria-label":"Did you cover everything?"},h("h2",{},"Did you cover everything?"),h("p",{class:"muted"},"Tick what you talked about. Anything left can be kept for next time."));
  asks.forEach(function(x){c.append(h("label",{class:"opt"},h("input",{type:"checkbox",checked:S.discussed[x.k]?true:false,onchange:function(e){S.discussed[x.k]=e.target.checked}}),h("span",{},x.t)))});w.append(c)}
 var box=h("section",{class:"card","aria-label":"Next steps"}),list=h("ul",{class:"steps13"}),chips=h("div",{class:"chipbox"});
 function row(x,focus){var li=h("li",{class:x.done?"done13":""}),a=nid("sa"),b=nid("sb"),d=nid("sc"),dn=nid("sd");
  var t=h("input",{type:"text",id:a,maxlength:"120",autocomplete:"off"});t.value=x.what;t.oninput=function(){x.what=t.value};
  function sel(id,opts,val,fn){var s=h("select",{id:id},h("option",{value:""},"Choose\u2026"),opts.map(function(o){return h("option",{value:o},o)}));s.value=val||"";s.onchange=function(){fn(s.value)};return s}
  var due=h("p",{class:"due13"}),dbox=h("div",{});
  function show(){due.textContent=x.date?(late13(x)&&!x.done?"Was due ":"Due ")+day13(x.date):"";due.hidden=!x.date;dbox.innerHTML="";if(x.when==="On a date I choose"){var di=h("input",{type:"date",id:dn});di.value=x.date||"";di.onchange=function(){x.date=di.value;due.textContent=x.date?"Due "+day13(x.date):"";due.hidden=!x.date};dbox.append(h("label",{class:"f",for:dn},"Date"),di)}}
  li.append(h("label",{class:"f",for:a},"What"),t,h("div",{class:"two13"},h("div",{},h("label",{class:"f",for:b},"Who does it?"),sel(b,WHO13,x.who,function(v){x.who=v})),h("div",{},h("label",{class:"f",for:d},"By when?"),sel(d,WHEN13.map(function(o){return o[0]}),x.when,function(v){x.when=v;var o=WHEN13.filter(function(z){return z[0]===v})[0];if(o&&o[1]>0){var dd=new Date();dd.setDate(dd.getDate()+o[1]);x.date=iso13(dd)}else x.date="";show()}))),dbox,due,
   h("div",{class:"row"},h("label",{class:"opt"},h("input",{type:"checkbox",checked:x.done?true:false,onchange:function(e){x.done=e.target.checked;li.classList.toggle("done13",x.done);show()}}),h("span",{},"Done")),h("button",{type:"button",class:"btn sec sm","aria-label":"Remove: "+(x.what||"this step"),onclick:function(){var i=S.steps.indexOf(x);if(i<0)return;S.steps.splice(i,1);draw();undoBar(function(){S.steps.splice(i,0,x);draw()})}},"Remove")));
  show();list.append(li);if(focus)(x.what?$("select",li):t).focus()}
 function draw(last){list.innerHTML="";S.steps.forEach(function(x,i){row(x,last&&i===S.steps.length-1)});chips.innerHTML="";STEP13.filter(function(n){return !S.steps.some(function(x){return same12(x.what,n)})}).concat(["Something else"]).forEach(function(n){chips.append(h("button",{type:"button",class:"chip",onclick:function(){S.steps.push({what:n==="Something else"?"":n,who:"",when:"",date:"",done:false});draw(true)}},"+ "+n))})}
 box.append(h("h2",{},"My next steps"),list,h("p",{class:"muted"},"Tap to add one. Then say who does it and by when."),chips);draw();w.append(box);
 var f=h("section",{class:"card","aria-label":"In my own words"});
 f.append(field("What were you told to do if it gets worse, or does not get better?",S.worse,function(v){S.worse=v},{area:true,hint:"Write what you were told. If you were not told, you can ask the surgery."}),field("What did you understand? (optional)",S.understood,function(v){S.understood=v},{area:true,hint:"Written by you. Clearly marked as patient-recorded."}));w.append(f);
 var m=h("details",{class:"cat"},h("summary",{},"More to record"),h("div",{})),mb=m.lastChild;if(S.agreed.length||S.followUp||S.agreedText)m.open=true;
 mb.append(multi({legend:"What was agreed?",opts:DATA.agreed,arr:S.agreed,limit:8}));var dt=h("div");
 function drawDt(){dt.innerHTML="";if(S.followUp==="A specific date"){var id=nid("dt"),i=h("input",{type:"date",id:id,onchange:function(e){S.followDate=e.target.value}});i.value=S.followDate;dt.append(h("label",{class:"f",for:id},"Date (optional)"),i)}}
 mb.append(radio({legend:"When is the follow-up?",opts:DATA.followUp,get:function(){return S.followUp},set:function(v){S.followUp=v},select:true,onChange:drawDt}),dt,field("Anything else to note? (optional)",S.agreedText,function(v){S.agreedText=v},{area:true}));drawDt();w.append(m);
 w.append(h("section",{class:"card","aria-label":"Reminder"},h("h2",{},"Reminder"),h("p",{},"Save a file for your calendar with the dates above. Each entry says only \u201cContact my GP surgery\u201d or \u201cCheck my GP notes\u201d. It contains none of your answers, and nothing is sent anywhere."),h("button",{class:"btn sec",type:"button",onclick:icsFile},"Save a calendar reminder file"),h("p",{id:"outStatus",role:"status"})));
 w.append(h("div",{class:"row"},h("button",{class:"btn",type:"button",onclick:function(){mode="output";sub={full:true};route()}},"See my notes"),h("button",{class:"btn sec",type:"button",onclick:nextDlg},"Finish, and start notes for next time")),h("div",{class:"row"},h("button",{class:"btn sec",type:"button",onclick:function(){sub={};mode="home";route()}},"\u2190 Back to the start")));
 view(w,"What happens next?")};

/* one calendar file with every date. No health words are ever put in it */
icsFile=function(){var off={"Today":0,"Tomorrow":1,"Within a few days":3,"One week":7,"Two weeks":14,"Four weeks":28,"Six weeks":42,"Three months":91,"Six months":182},ev=[],d;
 if(S.followUp==="A specific date"&&S.followDate)ev.push([S.followDate,"Contact my GP surgery"]);else if(S.followUp in off){d=new Date();d.setDate(d.getDate()+off[S.followUp]);ev.push([iso13(d),"Contact my GP surgery"])}
 openSteps().forEach(function(x){if(x.date)ev.push([x.date,"Check my GP notes"])});
 if(!ev.length){outStatus("Give a next step a date first.");return}
 var c=function(x){return x.replace(/-/g,"")},L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Taylor Tailored//GP notes//EN"],now=Date.now();
 ev.forEach(function(e,i){var p=e[0].split("-"),n=new Date(+p[0],+p[1]-1,+p[2]+1);L.push("BEGIN:VEVENT","UID:"+now+"-"+i+"@gp-notes.local","DTSTAMP:"+c(iso13(new Date()))+"T000000Z","DTSTART;VALUE=DATE:"+c(e[0]),"DTEND;VALUE=DATE:"+c(iso13(n)),"SUMMARY:"+e[1],"END:VEVENT")});L.push("END:VCALENDAR");
 var b=new Blob([L.join("\r\n")],{type:"text/calendar"}),u=URL.createObjectURL(b),a=h("a",{href:u,download:"gp-reminder.ics"});document.body.append(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);outStatus("Saved gp-reminder.ics with "+(ev.length===1?"1 date":ev.length+" dates")+". Open it to add "+(ev.length===1?"it":"them")+" to your calendar.")};

/* next steps in the quick and full summaries, and so in the saved history */
var _sec113=sections;sections=function(full){var a=_sec113.apply(this,arguments);if(full==="gp")return a;var st=(S.steps||[]).filter(function(x){return x.what.trim()});
 if(st.length)a.push({k:"steps",t:"My next steps (recorded by me)",p:[],l:st.map(stepText)});if(S.worse.trim())a.push({k:"worse",t:"What I was told to do if it gets worse (recorded by me)",p:["\u201c"+S.worse.trim()+"\u201d"],l:[]});return a};

/* close this appointment: keep the full notes in the history, carry forward only what is still true or still open */
function nextDlg(){var left=asks13().filter(function(x){return !S.discussed[x.k]}).length,os=openSteps().length;
 var b=h("div",{},h("p",{},"This saves these notes to your past appointments on this device, then starts a fresh set."),h("p",{},h("strong",{},"Kept: "),"medicines, allergies, conditions, family history, diary and what helps you in the room"+(left?", "+left+(left===1?" thing":" things")+" you did not cover":"")+(os?", "+os+" next "+(os===1?"step":"steps")+" not done yet":"")+"."),h("p",{},h("strong",{},"Cleared: "),"symptoms, how they affect you, worries and what was agreed. They stay in your past appointments."));
 var d;b.append(h("div",{class:"row"},h("button",{class:"btn full",type:"button",onclick:function(){d.close();startNext()}},"Save and start fresh")));d=dlg("Start notes for next time?",b,{close:"Not yet"});var nb=$$(".btn",d).pop();if(nb){nb.style.transition="none";nb.classList.add("sec")}}
function startNext(){
 if(example){toast("This is the example. Nothing was saved.");return}
 var a=loadHist(),tt=(symOf(S.mainSymptom)||{}).name||String((S.top3||[])[0]||"");a.push({id:String(Date.now()),t:Date.now(),title:tt,text:sheetText(true)});
 if(!saveHist(a)){toast("This browser would not save your notes, so nothing was cleared.");return}
 snap();var o=S,n=blank();["who","support","meds","medFlags","allergyType","allergyItems","conds","histOther","family","diary"].forEach(function(k){if(o[k]!==undefined)n[k]=o[k]});
 var un=asks13().filter(function(x){return !o.discussed[x.k]});n.questions=un.filter(function(x){return x.q}).map(function(x){return x.t});un.filter(function(x){return !x.q}).forEach(function(x,i){n.top3[i]=x.t});
 if(n.questions.indexOf(o.qMain)>-1)n.qMain=o.qMain;n.steps=openSteps();S=n;sub={};mode="home";route();toast("Saved to your past appointments. Fresh notes are ready.",true)}

/* ---------- the first screen: before, during and after, with everything else folded away ---------- */
function fold13(t,nodes,id){var d=h("details",{class:"cat",id:id},h("summary",{},t),h("div",{}));nodes.forEach(function(n){d.lastChild.append(n)});return d}
function decor13(){var hero=$(".landhero",app);if(!hero||$("#way13",app))return;
 function way(id,t,p,b,fn){return h("section",{class:"card way12",id:id,"aria-label":t},h("div",{},h("h2",{},t),h("p",{},p)),h("button",{class:"btn sec",type:"button",onclick:fn},b))}
 var g=h("div",{id:"way13",class:"way13"},way("wait12","In the waiting room now?","Pick your top three in about a minute and show them on one large screen.","Start the one-minute version",openWait),way("after13","Just seen your GP?","Write down what happens next, who does it and by when.","Record what happens next",function(){sub={};mode="after";route()}));
 hero.insertAdjacentElement("afterend",g);
 var os=example?[]:openSteps();if(os.length)g.insertAdjacentElement("beforebegin",h("section",{class:"card todo13","aria-label":"Still to do"},h("h2",{},"Still to do"),h("ul",{},os.map(function(x){return h("li",{class:late13(x)?"late13":""},stepText(x))})),h("button",{class:"btn sec",type:"button",onclick:function(){sub={};mode="after";route()}},"Update my next steps")));
 var tiles=$(".tiles",app),th=tiles&&tiles.previousElementSibling,ap=$(".applane",app),cta=$(".cta",app),more=$$("details.cat",app).pop();
 if(tiles&&more){if(th&&th.tagName==="H2")th.remove();var f=fold13("Go straight to one thing",[tiles],"go13");more.insertAdjacentElement("beforebegin",f);if(ap){ap.classList.remove("card");more.insertAdjacentElement("beforebegin",fold13("Keep it on your phone",[ap],"phone13"))}}
 if(cta)cta.remove()}
var _home113=home;home=function(){_home113();decor13()};
if(mode==="home")decor13();

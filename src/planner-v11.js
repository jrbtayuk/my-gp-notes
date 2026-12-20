
/* ===== v11 (20 Dec 2026): part of Taylor Tailored Health ===== */
/* The health notebook lives one level up, on this same address. The old in-planner lists now open there. */
var HUBURL=(function(){try{return new URL("../",location.href).href}catch(e){return "../"}})();
function goHub(hash){var u=HUBURL+(hash||"");try{if(window.self!==window.top)window.open(u,"_top");else location.href=u}catch(e){location.href=u}}
hubView=function(){mode="home";goHub("#/home")};
backupView=function(){mode="home";goHub("#/settings/privacy")};
passView=function(){mode="home";goHub("#/passport")};
summaryView=function(){mode="home";goHub("#/reports")};
listView=function(){mode="home";goHub("#/home")};
/* "Delete everything" means everything this site keeps on the device, for every person */
var _clr11=clearDlg;clearDlg=function(){_clr11();setTimeout(function(){var d=$("dialog"),b=d&&$(".btn.warn",d);if(!b||b.__v11)return;b.__v11=1;
 var p=$("p",d);if(p)p.textContent="This removes everything you have entered on this device: your appointment notes, the past notes you kept, and your whole Taylor Tailored Health notebook, for every person. It cannot be recovered. Undo, straight afterwards, brings back only the appointment notes on this page.";
 var o=b.onclick;b.onclick=function(e){try{var ks=[],i,k;for(i=0;i<localStorage.length;i++){k=localStorage.key(i);if(k&&(k.indexOf("tth_")===0||(k.indexOf("ttgp_")===0&&k!=="ttgp_prefs"&&k!=="ttgp_save")))ks.push(k)}ks.forEach(function(x){localStorage.removeItem(x)});lastSaved="";try{var sk=[],j,q;for(j=0;j<sessionStorage.length;j++){q=sessionStorage.key(j);if(q&&q.indexOf("ttgpm")===0)sk.push(q)}sk.forEach(function(x){sessionStorage.removeItem(x)});sessionStorage.removeItem("tth_active");sessionStorage.removeItem("tth_k");sessionStorage.removeItem("tth_act")}catch(y){}try{indexedDB.deleteDatabase("tth-photos")}catch(y){}}catch(x){}return o.call(this,e)}},0)};
$("#btnClear").onclick=clearDlg;
/* a link back to the notebook, and a clear label when these notes are for someone else */
(function(){var tools=$(".tools");if(tools){var b=h("button",{class:"btn sec sm",id:"btnHub",type:"button",onclick:function(){goHub("#/home")}},"My health notebook");tools.insertBefore(b,tools.firstChild)}
 /* whose notes these are: always shown once the notebook holds more than one person */
 if(PSFX||PMANY){var top=$("header.top");if(top)top.insertAdjacentElement("afterend",h("div",{class:"who11",role:"status"},h("span",{},PSFX?"These appointment notes are for "+PNAME+".":"These appointment notes are your own."),h("button",{class:"btn sec sm",type:"button",onclick:function(){goHub("#/people")}},"Change person")))}})();
/* If the person was changed in the notebook while this page sat in the browser's back and forward cache, or the person
   these notes are for was removed in another tab, start again so the page and its label match what will be saved. */
window.addEventListener("pageshow",function(e){if(e.persisted&&_who11().s!==PSFX)location.reload()});
window.addEventListener("storage",function(e){if((e.key!=="tth_v1"&&e.key!=="tth_pub")||!PSFX)return;var a=null;try{a=sessionStorage.getItem("tth_active")}catch(x){}if(a&&_who11().s!==PSFX)location.reload()});
/* opened from the notebook's "Prepare my notes" button: go straight to the planner */
function prep11(){if(location.hash!=="#prepare")return;try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}mode="tick";route()}
window.addEventListener("hashchange",prep11);prep11();

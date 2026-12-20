/* My GP Notes under the passphrase lock. Runs before anything else on the page.
   With the lock on, appointment notes are never written to this device in readable form: this page works from
   the tab's own copy (session storage) and every change is sealed into one encrypted item.
   Without this tab's key, the page shows nothing and sends the person to the lock screen. */
(function(){
"use strict";
var LS,SS;try{LS=window.localStorage;SS=window.sessionStorage;LS.getItem("x")}catch(e){return}
var P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;
function locked(){try{return g.call(LS,"tth_v1_locked")!=null}catch(e){return false}}
var was=locked();
/* the lock turned on or off in another tab: start again in the right mode */
window.addEventListener("storage",function(e){if(e.key==="tth_v1_locked"&&((e.newValue!=null)!==was))location.reload()});
if(!was)return;
function sens(k){return typeof k==="string"&&(k.indexOf("ttgp_draft")===0||k.indexOf("ttgp_hist")===0)}
var raw=g.call(SS,"tth_k"),dead=!raw||!g.call(SS,"ttgpm_on");
/* left alone for longer than the automatic lock allows */
var auto=15;try{var pb=JSON.parse(g.call(LS,"tth_pub")||"{}");if(typeof pb.auto==="number")auto=pb.auto}catch(e){}
function idle(){var a=Number(g.call(SS,"tth_act"))||0;return !!auto&&!!a&&Date.now()-a>auto*60000}
function toLock(){try{s.call(SS,"tth_next","gp-notes/")}catch(e){}location.replace("../")}
P.getItem=function(k){if(this===LS&&sens(k)&&locked())return dead?null:g.call(SS,"ttgpm:"+k);return g.call(this,k)};
P.setItem=function(k,v){if(this===LS&&sens(k)&&locked()){if(!dead){s.call(SS,"ttgpm:"+k,String(v));mark()}return}return s.call(this,k,v)};
P.removeItem=function(k){if(this===LS&&sens(k)&&locked()){if(!dead){r.call(SS,"ttgpm:"+k);mark()}return}return r.call(this,k)};
/* no key in this tab, or idle too long: show nothing here. The notebook asks for the passphrase (and seals anything this tab still held). */
if(dead||idle()){dead=true;document.documentElement.style.visibility="hidden";toLock();return}
function b64e(u){var o="",i;for(i=0;i<u.length;i+=8192)o+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(o)}
function b64d(t){var a=atob(t),u=new Uint8Array(a.length),i;for(i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u}
var key=null,busy=false,again=false;
function snap(){var m={},i,k;for(i=0;i<SS.length;i++){k=SS.key(i);if(k&&k.indexOf("ttgpm:")===0)m[k.slice(6)]=g.call(SS,k)}return m}
function flush(){if(dead)return Promise.resolve();if(busy){again=true;return Promise.resolve()}busy=true;again=false;
 var text=JSON.stringify(snap()),iv=crypto.getRandomValues(new Uint8Array(12));
 return (key?Promise.resolve(key):crypto.subtle.importKey("raw",b64d(raw),{name:"AES-GCM"},false,["encrypt","decrypt"])).then(function(k){key=k;return crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,new TextEncoder().encode(text))})
 .then(function(ct){if(dead||!locked())return;s.call(LS,"ttgp_locked",JSON.stringify({v:1,iv:b64e(iv),data:b64e(new Uint8Array(ct))}));if(!again)r.call(SS,"ttgpm_dirty")})
 .catch(function(){}).then(function(){busy=false;if(again)return flush()})}
function mark(){try{s.call(SS,"ttgpm_dirty","1")}catch(e){}flush()}
window.__ttgpFlush=flush;
/* another tab sealed newer appointment notes: take them, unless this tab has changes of its own on the way */
window.addEventListener("storage",function(e){if(e.key!=="ttgp_locked"||dead)return;if(e.newValue==null){if(!locked())location.reload();return}
 if(busy||g.call(SS,"ttgpm_dirty"))return;var box;try{box=JSON.parse(e.newValue)}catch(x){return}
 (key?Promise.resolve(key):crypto.subtle.importKey("raw",b64d(raw),{name:"AES-GCM"},false,["encrypt","decrypt"])).then(function(k){key=k;return crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(box.iv)},k,b64d(box.data))})
 .then(function(pt){var m=JSON.parse(new TextDecoder().decode(pt)),old=snap(),k,same=true;for(k in m)if(m[k]!==old[k])same=false;for(k in old)if(!(k in m))same=false;if(same)return;
  for(k in old)r.call(SS,"ttgpm:"+k);for(k in m)if(sens(k)&&typeof m[k]==="string")s.call(SS,"ttgpm:"+k,m[k]);location.reload()}).catch(function(){})});
/* automatic lock while this page is open */
function act(){try{s.call(SS,"tth_act",String(Date.now()))}catch(e){}}
act();["pointerdown","keydown","input","scroll"].forEach(function(n){window.addEventListener(n,act,{passive:true,capture:true})});
function check(){if(dead||!locked())return;if(idle()){flush().then(function(){dead=true;toLock()})}}
setInterval(check,20000);document.addEventListener("visibilitychange",function(){if(!document.hidden)check()});
})();

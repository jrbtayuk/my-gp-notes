#!/usr/bin/env python3
"""Build the My GP Notes planner for v11 from the pristine v10.3.0 file: same engine, new styles, linked to the notebook.
usage: patch-planner.py <extracted dir> <out file> <version> <date>"""
import re, sys, pathlib
ext, out, ver, date = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3], sys.argv[4]
root = ext.parent
s = (ext / 'planner-v10.3.0.html').read_text(encoding='utf-8')
n_total = [0]
def rep(old, new, count=1):
    global s
    c = s.count(old)
    if c != count: raise SystemExit(f'patch expected {count} of {old[:70]!r}, found {c}')
    s = s.replace(old, new); n_total[0] += c
short = '.'.join(ver.split('.')[:2])
rep('<meta name="ttgp-version" content="10.3.0 (2026-12-19)">', f'<meta name="ttgp-version" content="{ver} ({date})">\n<script>' + (root / 'src/planner-lock.js').read_text(encoding='utf-8') + '</script>')
rep("font-src data:;", "font-src 'self' data:;")
# fonts: the four embedded files go; the same faces now come from this site's own font files (shared with the notebook)
before = len(s); s, k = re.subn(r'@font-face\{[^}]*url\(data:[^}]*\}', '', s)
if k != 4: raise SystemExit(f'expected 4 embedded fonts, found {k}')
css = (root / 'src/planner-v11.css').read_text(encoding='utf-8') + (root / 'src/planner-v112.css').read_text(encoding='utf-8') + (root / 'src/planner-v113.css').read_text(encoding='utf-8')
i = s.index('</style>'); s = s[:i] + css + s[i:]
# markup
rep('aria-label="My GP Notes by Taylor Tailored"><svg', 'aria-label="My GP Notes, part of Taylor Tailored Health"><svg')
rep('<span class="wm">MY GP NOTES</span><span class="by">by Taylor Tailored</span>', '<span class="wm">My GP Notes</span><span class="by">Taylor Tailored Health</span>')
rep('<p class="muted">Free from <a href="https://www.taylortailored.co.uk" target="_top">Taylor Tailored</a>. <span class="ver">Version 10.3.</span></p>',
    f'<p class="muted">Part of <a href="../" target="_top">Taylor Tailored Health</a>, free from <a href="https://www.taylortailored.co.uk" target="_top">Taylor Tailored</a>. <a href="../privacy/" target="_top">Privacy</a>. <a href="../accessibility/" target="_top">Accessibility</a>.</p>')
# script: notes are kept per person, so a carer's notes for someone else never mix with their own
rep('"use strict";var EMS=', '"use strict";function _who11(){var r={s:"",n:"",m:false};try{var s=JSON.parse(localStorage.getItem("tth_v1")||"null");if(!s||!s.profiles){var q=JSON.parse(localStorage.getItem("tth_pub")||"null");if(q&&q.ids&&q.ids.length){s={active:q.active,profiles:[]};for(var j=0;j<q.ids.length;j++)s.profiles.push({id:String(q.ids[j])})}}if(!s||!s.profiles||!s.profiles.length)return r;r.m=s.profiles.length>1;var a=null;try{a=sessionStorage.getItem("tth_active")}catch(e){}var f=function(id){for(var i=0;i<s.profiles.length;i++){var p=s.profiles[i];if(p&&p.id===id)return p}return null};var p=(a&&f(a))||f(s.active);if(p&&p.id!=="me"&&/^[a-z0-9]+$/i.test(p.id)){r.s="::"+p.id;r.n=(typeof p.name==="string"&&p.name)||"someone you support"}}catch(e){}return r}var _w11=_who11(),PSFX=_w11.s,PNAME=_w11.n,PMANY=_w11.m;function _reg11(){var r="";try{var s=JSON.parse(localStorage.getItem("tth_v1")||"null");if(s&&s.settings&&typeof s.settings.region==="string")r=s.settings.region;if(!r){var q=JSON.parse(localStorage.getItem("tth_pub")||"null");if(q&&typeof q.region==="string")r=q.region}}catch(e){}if(!r){try{r=JSON.parse(localStorage.getItem("ttgp_health")||"{}").region||""}catch(e){}}return r||"uk"}var EMS=')
rep('function EM(){var r="uk";try{r=JSON.parse(localStorage.getItem("ttgp_health")||"{}").region||"uk"}catch(e){}return EMS[r]===undefined?"999":EMS[r]}', 'function EM(){var r=_reg11();return EMS[r]===undefined?"999":EMS[r]}')
rep('function regionKey(){return hLoad().region||"uk"}', 'function regionKey(){return _reg11()}')
rep('var SAVEKEY="ttgp_draft",', 'var SAVEKEY="ttgp_draft"+PSFX,')
rep('localStorage.getItem("ttgp_hist")', 'localStorage.getItem("ttgp_hist"+PSFX)')
rep('localStorage.setItem("ttgp_hist",', 'localStorage.setItem("ttgp_hist"+PSFX,')
rep('localStorage.removeItem("ttgp_hist")', 'localStorage.removeItem("ttgp_hist"+PSFX)')
# read aloud only ever uses a voice stored on the device, so the words are never sent to an online voice service
rep('function speak(txt){if(!speechOK)return;lastSpoken=txt;speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(txt);u.lang="en-GB";u.rate=P.slow?.7:.9;speechSynthesis.speak(u)}',
    'function localVoice(){var vs=[];try{vs=speechSynthesis.getVoices().filter(function(v){return v.localService})}catch(e){}var f=function(re){for(var i=0;i<vs.length;i++)if(re.test(vs[i].lang))return vs[i];return null};return f(/^en[-_]GB/i)||f(/^en/i)||vs[0]||null}\n'
    'try{if(speechOK){speechSynthesis.getVoices();speechSynthesis.addEventListener("voiceschanged",function(){})}}catch(e){}\n'
    'function speak(txt){if(!speechOK)return;lastSpoken=txt;var go=function(last){var v=localVoice();if(!v){if(!last){setTimeout(function(){go(true)},700);return}toast("Read aloud needs a voice stored on this device, and none was found. Nothing was read out or sent anywhere.");return}speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(txt);u.voice=v;u.lang=v.lang||"en-GB";u.rate=P.slow?.7:.9;speechSynthesis.speak(u)};go(false)}')
# wording
rep('"Free · No account needed · Your notes are not sent anywhere"', '"Free. No account needed. Your notes are not sent anywhere."')
rep('+". Nobody else can see them."', '+". They are not sent anywhere."')
rep('+". Nobody else can see it.")', '+". It is not sent anywhere.")')
rep('h("span",{class:"wm","aria-hidden":"true"},"MY GP NOTES"),h("span",{class:"by","aria-hidden":"true"},"by Taylor Tailored")', 'h("span",{class:"wm","aria-hidden":"true"},"My GP Notes"),h("span",{class:"by","aria-hidden":"true"},"Taylor Tailored Health")')
rep('role:"img","aria-label":"My GP Notes by Taylor Tailored"}', 'role:"img","aria-label":"My GP Notes, part of Taylor Tailored Health"}')
rep('/Producer (My GP notes 10.3)', f'/Producer (My GP notes {short})')
rep(',v:"10.3.0",', f',v:"{ver}",')
# v11.2: a third summary, "gp", chosen first. History always keeps the full notes, not the short page
rep('!!sub.full', 'pick12()', 3)
rep('var base=P.print==="2"?19:P.print==="1"?15:12,W=595.28,H=841.89,M=56,', 'var base=P.print==="2"?19:P.print==="1"?15:full==="gp"?11:12,W=595.28,H=841.89,M=full==="gp"?50:56,')
rep('s.p.forEach(function(x){add(x,0,base,{before:base*.45})});', 's.p.forEach(function(x,i){var L=s.k==="gp:glance"&&i===0&&x.length<=90;add(x,L?1:0,L?base*1.35:base,{before:base*.45})});')
rep('blocks.push({rules:8,', 'blocks.push({rules:full==="gp"?5:8,')
rep('for(var i=0;i<8;i++)d.append(h("div",{class:"write"}))}a.append(d)', 'for(var i=0;i<(full==="gp"?5:8);i++)d.append(h("div",{class:"write"}))}a.append(d)')
rep('text:sheetText(full)', 'text:sheetText(full==="gp"?true:full)')
rep('h("button",{class:"btn "+(full?"sec":""),type:"button","aria-pressed":full?"false":"true",onclick:function(){sub.full=false;route()}},"Quick summary")',
    'h("button",{class:"btn "+(full==="gp"?"":"sec"),type:"button","aria-pressed":full==="gp"?"true":"false",onclick:function(){sub.full="gp";route()}},"For my GP"),h("button",{class:"btn "+(full===false?"":"sec"),type:"button","aria-pressed":full===false?"true":"false",onclick:function(){sub.full=false;route()}},"Quick summary")')
rep('h("button",{class:"btn "+(full?"":"sec"),type:"button","aria-pressed":full?"true":"false",onclick', 'h("button",{class:"btn "+(full===true?"":"sec"),type:"button","aria-pressed":full===true?"true":"false",onclick')
rep('add("My GP appointment notes \\u2013 "+(full?"full summary":"quick summary"),1', 'add(full==="gp"?"For my GP":"My GP appointment notes \\u2013 "+(full?"full summary":"quick summary"),1')
js = (root / 'src/planner-v11.js').read_text(encoding='utf-8') + (root / 'src/planner-v112.js').read_text(encoding='utf-8') + (root / 'src/planner-v113.js').read_text(encoding='utf-8')
rep('\nwindow.__gp={', js + '\nwindow.__gp={save:function(){lastSaved="";autosave()},open:function(m){sub={};mode=m;route()},')
out.parent.mkdir(parents=True, exist_ok=True); out.write_text(s, encoding='utf-8')
print(f'planner {ver}: {n_total[0]} patches, {len(s.encode("utf-8")):,} bytes (was 335,100)')

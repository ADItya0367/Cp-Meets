// Moderation page. It contains no data itself: it asks for the admin token, then loads reports through /admin/api.
// Everything user-written is inserted with textContent, never as HTML, so a hostile report cannot run code in this page.
export const adminHtml = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cp Talks moderation</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:820px;margin:0 auto;padding:20px;background:#0b0b12;color:#eee}h1{margin:0 0 12px}h2{margin-top:28px}input{padding:10px;border-radius:8px;border:1px solid #333;background:#15151f;color:#eee;width:260px}button{padding:10px 16px;border-radius:8px;border:0;background:#5b5bff;color:#fff;font-weight:600;cursor:pointer;margin-right:8px}button.o{background:#2a2a3a}button.d{background:#c0392b}.c{background:#15151f;border:1px solid #2a2a3a;border-radius:12px;padding:14px;margin:12px 0}.m{color:#9a9ab0;font-size:13px}pre{white-space:pre-wrap;background:#0b0b12;border-radius:8px;padding:10px;margin:8px 0}</style></head>
<body><h1>Moderation</h1><div><input id="tok" type="password" placeholder="Admin token" autocomplete="off"> <button id="go">Load</button></div><p id="msg" class="m"></p>
<h2>Open reports</h2><div id="rep"></div><h2>Suspended accounts</h2><div id="ban"></div>
<script>
var T='';function $(s){return document.querySelector(s)}
function el(tag,txt,cls){var e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
async function api(path,method){var r=await fetch('/admin/api/'+path,{method:method||'GET',headers:{'x-admin-token':T}});var j={};try{j=await r.json()}catch(e){}if(!r.ok)throw new Error(j.error||'Request failed');return j}
function act(label,cls,fn){var b=el('button',label,cls);b.onclick=async function(){try{await fn();await load()}catch(e){$('#msg').textContent=e.message}};return b}
async function load(){
  T=$('#tok').value||T;$('#msg').textContent='';
  try{
    var r=await api('reports'),rep=$('#rep');rep.textContent='';
    if(!r.reports.length)rep.append(el('p','No open reports.','m'));
    r.reports.forEach(function(x){
      var c=el('div',undefined,'c');
      c.append(el('b',(x.reported||'(deleted user)')+'  ·  '+x.total+' report'+(x.total===1?'':'s')+' in total'+(x.banned?'  ·  SUSPENDED':'')));
      c.append(el('div','Reported by '+(x.reporter||'(deleted user)')+'  ·  '+x.reason+'  ·  '+new Date(x.created).toLocaleString(),'m'));
      c.append(el('pre',x.context||'(no caption lines attached)'));
      c.append(act('Dismiss','o',function(){return api('reports/'+x.id+'/dismiss','POST')}));
      if(!x.banned)c.append(act('Suspend account','d',function(){return api('reports/'+x.id+'/ban','POST')}));
      rep.append(c)});
    var b=await api('banned'),bn=$('#ban');bn.textContent='';
    if(!b.users.length)bn.append(el('p','Nobody is suspended.','m'));
    b.users.forEach(function(u){var c=el('div',undefined,'c');c.append(el('b',u.name+'  ·  '+u.email));c.append(act('Restore account','o',function(){return api('users/'+u.id+'/unban','POST')}));bn.append(c)});
  }catch(e){$('#msg').textContent=e.message}
}
$('#go').onclick=load;
</script></body></html>`;

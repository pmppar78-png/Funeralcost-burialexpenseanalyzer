"use strict";
(function(){

function cmpMoney(n){return '$'+Math.round(n).toLocaleString('en-US');}
function cmpNum(t){return parseInt(String(t).replace(/[^0-9]/g,''),10);}
function cmpCell(t){var m=String(t).replace(/^About\s+/,'').split(' to ');return m.length===2?'<span>'+m[0]+'</span><span>to '+m[1]+'</span>':String(t);}
function cmpRows(a,b,meas,data){var h='';for(var i=0;i<meas.length;i++){var k=meas[i][1];var two=/projection/.test(k);h+='<tr><th scope="row">'+meas[i][0]+'</th><td'+(two?' class="cmp-v2"':'')+'>'+cmpCell(data[a][k])+'</td><td'+(two?' class="cmp-v2"':'')+'>'+cmpCell(data[b][k])+'</td></tr>';}return h;}
function cmpSummary(a,b,data){if(a===b)return 'You picked the same state twice. Choose a second state to see the gap.';var fa=cmpNum(data[a]['Traditional Funeral']),fb=cmpNum(data[b]['Traditional Funeral']),ta=cmpNum(data[a]['Full Burial Total']),tb=cmpNum(data[b]['Full Burial Total']);
 if(fa===fb)return a+' and '+b+' have the same traditional funeral estimate ('+cmpMoney(fa)+'). Full burial totals: '+cmpMoney(ta)+' in '+a+' and '+cmpMoney(tb)+' in '+b+'.';
 var hi=fa>fb?a:b,lo=fa>fb?b:a,d=Math.abs(fa-fb),p=Math.round(d/Math.min(fa,fb)*100),td=ta-tb,s=hi+' costs '+cmpMoney(d)+' more than '+lo+' for a traditional funeral ('+p+'% higher)';
 var tHi=ta>tb?a:b,tLo=ta>tb?b:a;
 if(td===0)return s+', and the two states have the same full burial total.';
 if(tHi===hi)return s+', and '+cmpMoney(Math.abs(td))+' more for a full burial including the cemetery.';
 return s+', although a full burial including the cemetery costs '+cmpMoney(Math.abs(td))+' more in '+tHi+'.';}
var MEAS=[["Rank in the 50-state table","Rank"],["Traditional funeral","Traditional Funeral"],["Cremation with service","Cremation w/ Service"],["Direct cremation","Direct Cremation"],["Burial plot","Burial Plot"],["Full burial total","Full Burial Total"],["Cremation rate (rough estimate)","Cremation Rate"],["Traditional funeral, 2027 projection (estimate)","Traditional funeral, 2027 projection"],["Direct cremation, 2027 projection (estimate)","Direct cremation, 2027 projection"]];
var T=document.getElementById("state-index-table"),B=document.getElementById("compare-box");if(!T||!B||!T.tBodies.length)return;
var data={};
function cell(tr,l){var c=tr.querySelector('[data-label="'+l+'"]');return c?c.textContent.replace(/\s+/g," ").trim():"";}
Array.prototype.forEach.call(T.tBodies[0].rows,function(tr){var n=cell(tr,"State");data[n]={};["Rank","Traditional Funeral","Cremation w/ Service","Direct Cremation","Burial Plot","Full Burial Total","Cremation Rate","Traditional funeral, 2027 projection","Direct cremation, 2027 projection"].forEach(function(k){data[n][k]=cell(tr,k);});});
var sa=document.getElementById("cmp-a"),sb=document.getElementById("cmp-b"),body=document.getElementById("cmp-body"),ha=document.getElementById("cmp-ha"),hb=document.getElementById("cmp-hb"),sum=document.getElementById("cmp-summary");
function render(){var a=sa.value,b=sb.value;if(!data[a]||!data[b])return;ha.textContent=a;hb.textContent=b;body.innerHTML=cmpRows(a,b,MEAS,data);sum.textContent=cmpSummary(a,b,data);}
sa.disabled=false;sb.disabled=false;sa.addEventListener("change",render);sb.addEventListener("change",render);render();
})();
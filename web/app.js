'use strict';
const $=id=>document.getElementById(id);
const {model,report:R,rows,mixes,low,high}=DATA;
const labels=['Xi măng','Xỉ lò cao','Tro bay','Nước','Phụ gia siêu dẻo','Cốt liệu lớn','Cốt liệu nhỏ'];
let en=new URLSearchParams(location.search).get("lang")==="en", audit=false, age=28, mix=mixes[2], other=mixes[1], x=mix.x.slice();
const T=(vi,eng)=>en?eng:vi;
const fmt=(v,k=2)=>v.toFixed(k).replace('.',T(',','.'));
const pct=v=>fmt(100*v,1)+'%';
const name=m=>'M'+String(m.id).padStart(3,'0');
const days=[1,3,7,14,28,56,90,180,365];
const elem=(s)=>document.querySelectorAll(s);
function predict(features){
 if(model.constant!==undefined)return model.constant;
 if(model.weights)return model.weights.reduce((v,w,i)=>v+w*features[i],model.bias);
 const f=features.map(Math.fround);
 return model.forest.reduce((sum,tree)=>{
  let i=0;
  while(tree[i].length>1){
   const [col,t,right]=tree[i];
   i=f[col]<=t?i+1:right;
  }
  return sum+tree[i][0];
 },0)/model.forest.length;
}
function poreArt(){
 let seed=13;
 const rand=()=> (seed=(seed*16807)%2147483647)/2147483647;
 let dots='';
 for(let i=0;i<1200;i++)dots+='<ellipse cx="'+(60+160*rand())+'" cy="'+(25+170*rand())+'" rx="'+(.2+rand()**4*1.9)+'" ry="'+(.3+rand()**3*1.4)+'" fill="'+(rand()>.5?'#fff':'#211e15')+'" opacity="'+(.06+rand()*.31)+'"/>';
 $('pores').innerHTML=dots;
}
function controls(){
 document.documentElement.lang=en?'en':'vi';
 elem('[data-en]').forEach(el=>{el.dataset.vi??=el.textContent;el.textContent=el.dataset[en?'en':'vi']});
 $('lang').textContent=en?'VI':'EN';
 $('lang').setAttribute('aria-label',en?'VI — Chuyển sang tiếng Việt':'EN — Switch to English');
 $('heading').textContent=audit?T('Kiểm định mô hình','Model validation'):T('Dự đoán cường độ chịu nén','Compressive strength prediction');
 for(const id of ['a','b']){
  const sel=$(id);
  sel.innerHTML=mixes.map(m=>'<option value="'+m.id+'">'+name(m)+'</option>').join('');
  sel.value=(id==='a'?mix:other).id;
 }
 $('age').innerHTML=days.map(d=>'<option value="'+d+'">'+d+T(' ngày',d===1?' day':' days')+'</option>').join('');
 $('age').value=age;
 $('fields').innerHTML=x.map((v,i)=>{
  const title=T(labels[i],R.columns[i]);
  return '<div class="field"><label for="n'+i+'">'+title+'<input aria-label="'+title+' slider" id="r'+i+'" type="range" min="'+low[i]+'" max="'+high[i]+'" step="any" value="'+v+'"></label><input type="number" min="0" max="5000" step="any" id="n'+i+'" aria-label="'+title+' kg/m³" value="'+v+'"></div>';
 }).join('');
 x.forEach((v,i)=>{
  const n=$('n'+i),r=$('r'+i);
  r.oninput=()=>{n.value=Number((+r.value).toFixed(2));x[i]=+n.value;update()};
  n.oninput=()=>{n.removeAttribute('aria-invalid');if(n.value!==''&&n.validity.valid){x[i]=+n.value;r.value=x[i];update()}else n.setAttribute('aria-invalid','true')};
  n.onchange=n.onblur=()=>{n.value=x[i];n.removeAttribute('aria-invalid');update()};
 });
 update();
}
function svg(w,h,objects){return '<svg role="img" aria-label="'+T('Biểu đồ cường độ MPa','Strength chart in MPa')+'" class="plot" viewBox="0 0 '+w+' '+h+'">'+objects+'</svg>'}
function line(a,b,c,d,color,dash=''){return '<path d="M'+a+' '+b+'L'+c+' '+d+'" fill="none" stroke="'+color+'" stroke-dasharray="'+dash+'"/>'}
function text(a,b,label,anchor='middle'){return '<text x="'+a+'" y="'+b+'" fill="#545e59" text-anchor="'+anchor+'">'+label+'</text>'}
function dot(a,b,color,label,size=4){return '<circle cx="'+a+'" cy="'+b+'" r="'+size+'" fill="'+color+'" stroke="white" stroke-width="1.3"><title>'+label+'</title></circle>'}
const orange='#e95718',teal='#087971';
function curve(measured){
 const w=Math.max(285,$('chart').clientWidth),h=w<440?225:268;
 const ages=[...new Set(days.concat(measured.map(r=>r[8])))].sort((a,b)=>a-b);
 const points=ages.map(d=>[d,predict([...x,d]),predict([...other.x,d])]);
 const ceiling=Math.ceil(Math.max(...points.map(r=>Math.max(r[1]+R.radius,r[2])),...measured.map(r=>r[9]))/20)*20;
 const floor=Math.min(0,Math.floor((Math.min(...points.map(r=>r[1]))-R.radius)/20)*20);
 const X=d=>32+Math.log(d)/Math.log(365)*(w-50),Y=y=>22+(ceiling-y)/(ceiling-floor)*(h-54);
 let body=text(5,12,'MPa','start');
 for(let y=floor;y<=ceiling;y+=20)body+=line(32,Y(y),w-18,Y(y),'#e1e5de')+text(24,Y(y)+4,y,'end');
 for(let d of (w<430?[1,3,7,14,28,90,365]:days))body+=text(X(d),h-9,d);
 const path=(col,offset=0,reverse=false)=> (reverse?[...points].reverse():points).map(p=>X(p[0])+','+Y(p[col]+offset)).join(' ');
 body+='<polygon points="'+path(1,R.radius)+' '+path(1,-R.radius,true)+'" fill="#ff7d361f"/>';
 body+=line(X(age),16,X(age),h-32,'#6e7269','4 4');
 for(const [col,color] of [[2,teal],[1,orange]]){
  body+='<polyline fill="none" stroke="'+color+'" stroke-width="2.8" stroke-linejoin="round" points="'+path(col)+'"/>';
  for(const p of points)body+=dot(X(p[0]),Y(p[col]),color,p[0]+' d · '+fmt(p[col])+' MPa',p[0]===age?6:3);
 }
 for(const r of measured)body+=dot(X(r[8]),Y(r[9]),'#202722',fmt(r[9])+' MPa',4.6);
 $('chart').innerHTML=svg(w,h,body);
}
function update(){
 const current=mixes.find(m=>m.x.every((v,i)=>v===x[i]));
 const measured=current?rows.filter(r=>r[0]===current.id):[];
 const actual=measured.filter(r=>r[8]===age).map(r=>fmt(r[9]));
 const a=predict([...x,age]),b=predict([...other.x,age]);
 const outside=x.some((v,i)=>v<low[i]||v>high[i])||age<low[7]||age>high[7];
 x.forEach((v,i)=>{
  $('r'+i).style.setProperty('--fill',Math.min(100,Math.max(0,(v-low[i])/(high[i]-low[i])*100))+'%');
 });
 $('tag').textContent='A · '+(current?name(current):T('Tùy chỉnh','Custom'))+'  /  '+fmt(x.reduce((a,b)=>a+b),1);
 $('warning').className=outside?'alert':'';
 $('warning').textContent=outside?T('Ngoài miền huấn luyện. Kết quả chỉ để thăm dò.','Outside training ranges. Exploratory estimate only.'):T('Chỉnh mẫu A để thử nghiệm. Mẫu B là đối chứng.','Edit A to explore. B stays fixed for comparison.');
 $('eyebrow').textContent=T('Mẫu A · ','Mix A · ')+age+T(' ngày',age===1?' day':' days');
 $('score').textContent=fmt(a);
 $('interval').textContent=T('Khoảng 90%','90% interval')+'   '+fmt(a-R.radius)+' – '+fmt(a+R.radius)+' MPa';
 $('real').textContent=T('Đo thực tế A · ','Measured A · ')+(actual.length?actual.join(' / ')+' MPa':T('Chưa có số đo','No observation'));
 $('legend').innerHTML='<b>━ A · '+fmt(a)+'</b><b>━ B · '+fmt(b)+'</b><span>● '+T('Đo thực tế A','Observed A')+'</span>';
 $('info').textContent=T('Tuổi mẫu (ngày, thang log) · Vùng cam là khoảng dự đoán cho A, mục tiêu phủ 90% nhóm. Ở ngày ','Age (days, log scale) · Orange band targets 90% group coverage for A. On day ')+age+', A − B = '+fmt(a-b)+' MPa.';
 curve(measured);
}
function validation(){
 const w=460,h=335,X=v=>44+v*4.8,Y=v=>295-v*3.05;
 let body='';
 for(let i=0;i<=80;i+=20)body+=line(44,Y(i),440,Y(i),'#dedfd9')+text(36,Y(i)+4,i,'end')+text(X(i),314,i);
 body+=text(10,18,T('Dự đoán (MPa)','Predicted (MPa)'),'start')+text(439,332,T('Thực tế (MPa)','Measured (MPa)'),'end')+line(X(0),Y(0),X(82),Y(82),'#363632','4 4');
 for(const r of rows)body+=dot(X(r[9]),Y(r[10]),Math.abs(r[9]-r[10])>R.radius?orange:teal,'M'+r[0]+' · '+fmt(r[9])+' → '+fmt(r[10]));
 const table=(heads,rs)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>'<tr class="'+(r[0]===R.winner?'win':'')+'">'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const tiles=[['MAE',fmt(R.test.mae)+' MPa'],['RMSE',fmt(R.test.rmse)+' MPa'],[T('Độ phủ theo nhóm','Group coverage'),pct(R.group_coverage)],[T('Độ phủ theo mẫu','Row coverage'),pct(R.test.coverage)]];
 const card=(title,content)=>'<div class="card"><h2>'+title+'</h2>'+content+'</div>';
 $('validation').innerHTML='<div class="tiles">'+tiles.map(t=>'<div class="card">'+t[0]+'<b>'+t[1]+'</b></div>').join('')+'</div><div class="bench">'+
 card(T('Kiểm thử · 195 mẫu','Test · 195 samples'),svg(w,h,body)+'<p>'+T('Đường chéo là dự đoán hoàn hảo. Điểm cam nằm ngoài khoảng dự đoán. Sai số lớn nhất ở M077 ngày 28, đo được 16,50 MPa nhưng dự đoán 32,57 MPa.','Diagonal shows perfect predictions. Orange points fall outside the interval. Worst case M077 at 28 days measured 16.50 MPa against 32.57 MPa predicted.')+'</p>')+
 card(T('So sánh trên 5 phần dữ liệu','Five-fold comparison'),table([T('Phương pháp','Method'),'MAE (MPa)'],Object.entries(R.cv).map(([k,v])=>[k,fmt(v.mae)]).concat([[T('Bỏ tuổi mẫu','Without age'),fmt(R.without_age.mae)],[T('Chia theo dòng','Random rows'),fmt(R.random_rows.mae)]]))+'<p>'+T('Chọn ExtraTrees theo MAE trung bình trên 648 mẫu huấn luyện, giữ riêng toàn bộ công thức giữa các phần. Hai dòng cuối là thí nghiệm bổ sung. Khi chia ngẫu nhiên theo dòng, 59–71 công thức bị trùng giữa hai phía mỗi lượt, làm đánh giá lạc quan hơn.','Selected ExtraTrees by mean fold MAE on 648 training samples with disjoint formulas. Last two rows are diagnostics. Random row splitting shared 59–71 formulas per fold and gave a more optimistic estimate.')+'</p>')+
 card(T('Sai số theo tuổi','Error by age'),table([T('Ngày','Days'),'N','MAE (MPa)',T('Độ phủ','Coverage')],Object.entries(R.age_bands).map(([k,v])=>[k,v.n,fmt(v.mae),pct(v.coverage)])))+
 card(T('Khoảng dự đoán','Prediction intervals'),'<p>'+T('Dùng sai số lớn nhất của mỗi nhóm trong 86 công thức hiệu chỉnh. Giá trị thứ 79 cho biên ±12,52 MPa. Khoảng này bao phủ mọi số đo của 82/86 nhóm kiểm thử. Mục tiêu 90% giả định các nhóm có thể hoán đổi. Không đảm bảo cho từng công thức mới hay mọi ngày chưa đo.','The 79th ordered maximum error across 86 calibration formulas sets a ±12.52 MPa band. All measurements fell inside for 82/86 test groups. The 90% target assumes exchangeable groups and does not guarantee coverage for any specific mix or unobserved day.')+'</p>')+'</div>';
}
function render(){
 $('lab').setAttribute('aria-pressed',!audit);
 $('audit').setAttribute('aria-pressed',audit);
 $('sim').hidden=audit;
 $('validation').hidden=!audit;
 controls();if(audit)validation();
}
$('lab').onclick=()=>{audit=false;render()};
$('audit').onclick=()=>{audit=true;render()};
$('lang').onclick=()=>{en=!en;
 const url=new URL(location.href);
 if(en) url.searchParams.set("lang","en"); else url.searchParams.delete("lang");
 if(location.protocol.startsWith("http")) history.replaceState(history.state,"",url);
 render()};
$('reset').onclick=()=>{x=mix.x.slice();age=28;controls()};
$('a').onchange=e=>{mix=mixes.find(m=>m.id===+e.target.value);x=mix.x.slice();controls()};
$('b').onchange=e=>{other=mixes.find(m=>m.id===+e.target.value);update()};
$('age').onchange=e=>{age=+e.target.value;update()};
$('save').onclick=()=>{
 const csv=audit?[['group',...R.columns,'prediction_MPa'],...rows]:
 [['series',...R.columns.slice(0,8),'prediction_MPa','low_MPa','high_MPa'],...[x,other.x].flatMap((v,i)=>days.map(d=>{const p=predict([...v,d]);return [i?'B':'A',...v,d,p,p-R.radius,p+R.radius]}))];
 const a=document.createElement('a');
 a.download=audit?'MixLab-test.csv':'MixLab-comparison.csv';
 a.href=URL.createObjectURL(new Blob([csv.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
window.onresize=()=>{if(!audit)update()};
poreArt();render();

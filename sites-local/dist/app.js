'use strict';
const pages = [
 ['opening','Wajah digital','⌂'],
 ['overview','Potret digital','◫'],
 ['comparison','Kabupaten vs kota','⇄'],
 ['wilayah','Bandingkan dua wilayah','⌁'],
 ['closing','Temuan & rekomendasi','✓']
];
const labels={IMDI_Pilar:'Pilar Infrastruktur & Ekosistem IMDI',Penggunaan_Internet:'Penggunaan internet',Kepemilikan_HP:'Kepemilikan HP',Penggunaan_Komputer:'Penggunaan komputer'};
const $=id=>document.getElementById(id);
const label=k=>labels[k]??k;
const number=(n,d=2)=>Number(n).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});
const unit=k=>k==='IMDI_Pilar'?' poin':'%';
const fmt=(v,k)=>v==null?'Belum ada data':number(v)+unit(k);
const valid=(r,k)=>r.map(x=>x[k]).filter(Number.isFinite).sort((a,b)=>a-b);
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const quantile=(values,q)=>{
 const a=[...values].sort((x,y)=>x-y);
 if(!a.length)return null;
 const pos=(a.length-1)*q,lo=Math.floor(pos),hi=Math.ceil(pos);
 return a[lo]+(a[hi]-a[lo])*(pos-lo);
};
function indicatorStory(rows,k){
 const values=rows.filter(row=>Number.isFinite(row[k])).sort((a,b)=>a[k]-b[k]);
 if(!values.length)return '<p>Data indikator belum tersedia dalam cakupan ini.</p>';
 const low=values[0],high=values.at(-1),q1=quantile(values.map(row=>row[k]),.25),q3=quantile(values.map(row=>row[k]),.75);
 const lowCount=values.filter(row=>row[k]<=q1).length;
 const unit=k==='IMDI_Pilar'?'poin':'poin persentase';
 return '<p>Tertinggi: <b>'+escapeHTML(high.Wilayah)+'</b> ('+fmt(high[k],k)+'); terendah: <b>'+
  escapeHTML(low.Wilayah)+'</b> ('+fmt(low[k],k)+'), selisih <b>'+number(high[k]-low[k])+' '+unit+
  '</b>. Kuartil bawah–atas: '+fmt(q1,k)+'–'+fmt(q3,k)+'; '+lowCount+' wilayah berada pada atau di bawah kuartil bawah.</p>';
}
function stats(r,k){
 const a=valid(r,k),n=a.length;
 if(!n)return [0,null,null,null,null,null];
 const m=a.reduce((s,x)=>s+x,0)/n;
 return [n,m,(a[(n-1)>>1]+a[n>>1])/2,n>1?Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(n-1)):null,a[0],a.at(-1)];
}
const statHead=['Indikator','N','Rata-rata','Median','Simpangan baku','Minimum','Maksimum'];
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const statRows=(r,keys)=>keys.map(k=>[label(k),...stats(r,k)]);
const statsTable=(r,keys)=>table(statHead,statRows(r,keys).map(([k,n,...vals])=>[k,n,...vals.map(x=>x==null?'—':number(x))]));
const title=(h,sub)=>'<div class="intro"><h1>'+h+'</h1><p>'+sub+'</p></div>';
const panel=(h,body,cls='')=>'<section class="panel '+cls+'"><h2>'+h+'</h2>'+body+'</section>';
const chart=(id,cls='chart')=>'<div id="'+id+'" class="'+cls+'"></div>';
const metric=(h,v,detail='')=>'<div class="metric"><span>'+h+'</span><strong>'+v+'</strong><small>'+detail+'</small></div>';
const groupColors={Kabupaten:'#167b75',Kota:'#7952ae'};
const theme={paper_bgcolor:'transparent',plot_bgcolor:'transparent',font:{family:'Atkinson Hyperlegible Next, sans-serif',color:'#344e69',size:12},margin:{l:48,r:16,t:28,b:49},hoverlabel:{bgcolor:'#0b1b35',font:{color:'#fff'}},legend:{orientation:'h',y:1.12}};
function plot(id,traces,layout={}){
 if(!$(id))return Promise.resolve();
 return Plotly.newPlot(id,traces,{...theme,...layout},{responsive:true,displayModeBar:false,scrollZoom:false,topojsonURL:location.origin+"/"});
}
const source=()=>'<p class="source">Tahun pengamatan '+state.year+' · IMDI Pilar Infrastruktur dan Ekosistem · BPS Statistik Kesejahteraan Rakyat. KPI dan tren provinsi menggunakan data resmi provinsi; analisis wilayah menggunakan 38 kabupaten/kota.</p>';
const state={year:2025,group:'Semua',region:'',access:'Hiburan',rankGroup:'Semua',profile:'',a:'',b:''};
let data,geo,indonesia,activeMap;
const all=()=>data.rows.filter(x=>Number(x.Tahun)===Number(state.year));
const province=year=>data.province_rows?.find(x=>Number(x.Tahun)===Number(year))??null;
const provincialValue=(key,year=state.year)=>{
 const row=province(year);
 return row&&Number.isFinite(row[key])?row[key]:null;
};
const provincialBenchmark=key=>provincialValue(key);
const visiblePurposes=()=>data.purposes.filter(k=>!(
 Number(state.year)===2022 &&
 ['Pembuatan konten digital','Lainnya'].includes(k)
));
const ranked=(r,k)=>r.filter(x=>Number.isFinite(x[k])).sort((a,b)=>b[k]-a[k]);
const rankTable=(r,k)=>table(['Peringkat','Wilayah',label(k)],ranked(r,k).map((x,i)=>[i+1,x.Wilayah,fmt(x[k],k)]));
const option=(v,l)=>'<option value="'+v+'">'+l+'</option>';
function select(id,h,options,selected){
 return '<label for="'+id+'">'+h+'<select id="'+id+'">'+options.map(([v,l])=>option(v,l)).join('')+'</select></label>';
}
function setSelect(id,value,func){
 const el=$(id);if(!el)return;
 el.value=value;el.onchange=()=>func(el.value);
}
function profile(r){
 if(!r)return '<p>Pilih wilayah pada peta untuk melihat profil digitalnya.</p>';
 return '<div class="pill">'+r.Kelompok+'</div><h3 class="profiletitle">'+r.Wilayah+'</h3>'+
 table(['Indikator','Nilai'],data.core.map(k=>[label(k),fmt(r[k],k)]))+
 '<details><summary>Tujuan penggunaan internet</summary>'+table(['Tujuan','Pengguna internet'],visiblePurposes().map(k=>[k,fmt(r[k],k)]))+'</details>';
}
const mapColors={Kabupaten:'#268780',Kota:'#7854ad'};
const mapLegend='<div class="map-legend"><span><i class="kab-swatch"></i>Kabupaten</span><span><i class="kota-swatch"></i>Kota</span><span><i class="context-swatch"></i>Di luar pilihan</span></div>';
const mapHelp='<p>Gunakan + / − untuk zoom, geser untuk menjelajah, dan klik wilayah untuk membuka profil. Titik ungu membantu menemukan kota kecil.</p>';
function map(id,rows,{focus='',onSelect}={}){
 const el=$(id),scope=new Set(rows.map(x=>x.key)),byKey=new Map(all().map(r=>[r.key,r]));
 const layers=new Map();
 const view=L.map(el,{scrollWheelZoom:false,zoomAnimation:false,minZoom:3,maxZoom:14,attributionControl:false});
 activeMap=view;
 L.geoJSON(indonesia,{interactive:false,style:{color:'#8fa7b5',weight:1,fillColor:'#b9ccd4',fillOpacity:.48}}).addTo(view);
 let current=focus;
 const style=key=>{
  const row=byKey.get(key),active=scope.has(key),selected=key===current;
  return {color:selected?'#102544':active?'#ffffff':'#8b9cb1',weight:selected?3:active?1.35:1,
          fillColor:active?mapColors[row.Kelompok]:'#c6d1de',fillOpacity:active?.76:.53};
 };
 const pick=key=>{
  const old=current;
  current=key;
  if(layers.has(old))layers.get(old).setStyle(style(old));
  layers.get(key).setStyle(style(key)).bringToFront();
  if(onSelect)onSelect(byKey.get(key));
  else if($('profile'))$('profile').innerHTML=profile(byKey.get(key));
 };
 const boundaries=L.geoJSON(geo,{style:f=>style(f.id),onEachFeature:(f,layer)=>{
  const key=f.id,row=byKey.get(key);
  layers.set(key,layer);
  const tooltip=row.Wilayah+(!scope.has(key)?' · di luar filter':'');
  layer.bindTooltip(tooltip,{sticky:true});
  layer.on('click',()=>pick(key));
  if(row.Kelompok==='Kota'){
   const marker=L.marker(layer.getBounds().getCenter(),{
    icon:L.divIcon({className:'city-marker-wrap',html:'<span class="city-marker'+(scope.has(key)?'':' muted')+'"></span>',iconSize:[16,16],iconAnchor:[8,8]}),
    title:row.Wilayah,alt:row.Wilayah,keyboard:true
   }).bindTooltip(tooltip,{direction:'top'}).on('click',()=>pick(key)).addTo(view);
  }
 }}).addTo(view);
 const bounds=rows.length===1?layers.get(rows[0].key).getBounds():boundaries.getBounds();
 const fit=()=>view.fitBounds(bounds,{padding:[22,24],maxZoom:rows.length===1?12:8,animate:false});
 fit();
 const reset=L.control({position:'topright'});
 reset.onAdd=()=>{
  const button=L.DomUtil.create('button','map-reset');
  button.type='button';button.textContent='Atur ulang';
  L.DomEvent.disableClickPropagation(button);
  button.addEventListener('click',event=>{
   event.preventDefault();
   event.stopPropagation();
   view.stop();
   view.invalidateSize({animate:false,pan:false});
   fit();
  });
  return button;
 };
 reset.addTo(view);
 const locator=L.control({position:'bottomright'});
 locator.onAdd=()=>{
  const img=L.DomUtil.create('img','map-locator');
  img.src='indonesia-locator.svg';img.alt='Letak Jawa Timur di Indonesia';return img;
 };
 locator.addTo(view);
}
function network(){
 const c=$('network');if(!c)return;
 const w=c.clientWidth,h=c.clientHeight;
 c.width=w*devicePixelRatio;c.height=h*devicePixelRatio;
 const ctx=c.getContext('2d');ctx.scale(devicePixelRatio,devicePixelRatio);
 const pts=[], rings=[];
 for(const f of geo.features){
  const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const poly of polys)rings.push(poly[0].map(([x,y])=>[(x-110.85)/4.75*w,( -5.65-y)/3.6*h]));
  const ring=polys[0][0];
  let x=0,y=0;for(const p of ring){x+=p[0];y+=p[1];}
  pts.push([(x/ring.length-110.85)/4.75*w,(-5.65-y/ring.length)/3.6*h]);
 }
 ctx.strokeStyle='#287686';ctx.lineWidth=.6;ctx.fillStyle='#174760';
 for(const ring of rings){ctx.beginPath();ring.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.stroke();}
 for(const [x,y] of pts){
  for(const [a,b] of pts.filter(([a,b])=>Math.hypot(a-x,b-y)<w*.12)){
   ctx.strokeStyle='#55d6d060';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  }
  ctx.fillStyle='#8bf3eb';ctx.shadowColor='#55d6d0';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 }
}
function bars(id,r,k){
 const a=ranked(r,k).slice(0,12).reverse();
 plot(id,[{type:'bar',orientation:'h',x:a.map(x=>x[k]),y:a.map(x=>x.Wilayah),marker:{color:a.map(x=>groupColors[x.Kelompok])},hovertemplate:'%{y}<br>%{x:.2f}'+unit(k)+'<extra></extra>'}],{margin:{l:135,r:15,t:10,b:35},xaxis:{ticksuffix:unit(k)}});
}
function boxes(id,r,k){
 plot(id,Object.keys(groupColors).filter(g=>r.some(x=>x.Kelompok===g)).map(g=>({type:'box',name:g,y:r.filter(x=>x.Kelompok===g).map(x=>x[k]),text:r.filter(x=>x.Kelompok===g).map(x=>x.Wilayah),boxpoints:false,marker:{color:groupColors[g]}})),{showlegend:false,yaxis:{ticksuffix:unit(k)}});
}
function histogram(id,r,k){
 plot(id,[{type:'histogram',x:valid(r,k),nbinsx:10,marker:{color:'#167b75',line:{color:'#fff',width:1}},hovertemplate:'Rentang %{x}<br>%{y} wilayah<extra></extra>'}],{yaxis:{title:'Wilayah'},xaxis:{ticksuffix:unit(k)}});
}
function meanComparison(id,names,means,percent=false){
 const groups=Object.keys(groupColors);
 const differences=means.map(values=>{
  if(values[0]==null||values[1]==null)return 'Data tidak tersedia';
  const gap=values[1]-values[0];
  return (gap>0?'+':'')+number(gap)+(percent?' pp':' poin');
 });
 const hitPoints=means.flatMap((values,index)=>{
  const [start,end]=values;
  if(!Number.isFinite(start)||!Number.isFinite(end)||start===end)return [];
  return Array.from({length:39},(_,i)=>{
   const ratio=(i+1)/40;
   return {x:start+(end-start)*ratio,y:names[index],difference:differences[index]};
  });
 });
 plot(id,[
  {type:'scatter',mode:'lines',x:means.flatMap(v=>[...v,null]),y:names.flatMap(n=>[n,n,null]),
   customdata:differences.flatMap(value=>[value,value,null]),
   hovertemplate:'%{y}<br>Kota − Kabupaten: %{customdata}<extra></extra>',
   showlegend:false,line:{color:'#a0b8c5',width:4}},
  {type:'scatter',mode:'markers',x:hitPoints.map(point=>point.x),y:hitPoints.map(point=>point.y),
   customdata:hitPoints.map(point=>point.difference),
   marker:{size:22,color:'rgba(11,27,53,0.01)',line:{width:0}},
   hovertemplate:'%{y}<br>Kota − Kabupaten: %{customdata}<extra></extra>',showlegend:false},
  ...groups.map((g,j)=>({type:'scatter',mode:'markers',name:g,x:means.map(v=>v[j]),y:names,
   marker:{color:groupColors[g],size:13,line:{color:'#f4fbfc',width:1.5}},
   hovertemplate:'%{y}<br>%{x:.2f}'+(percent?'%':'')+'<extra>%{fullData.name}</extra>'}))
 ],{margin:{l:percent?143:103,r:18,t:40,b:39},xaxis:percent?{range:[0,100],ticksuffix:'%'}:{},
    yaxis:{categoryorder:'array',categoryarray:names,autorange:'reversed'}});
}
function benchmark(row){
 const peers=all().filter(x=>x.Kelompok===row.Kelompok);
 const rows=keys=>keys.map(k=>{
  const mean=stats(peers,k)[1],actual=row[k];
  const provincialMean=provincialBenchmark(k),gap=actual-mean;
  const groupPosition=gap===0?'setara dengan':gap>0?'di atas':'di bawah';
  const provincialPosition=actual>=provincialMean?'di atas':'di bawah';
  return '<div class="benchmark-row"><b>'+label(k)+'</b><div class="benchmark-track" aria-hidden="true">'+
   '<span style="width:'+actual+'%"></span><i style="left:'+mean+'%"></i></div>'+
   '<div class="benchmark-values"><strong>'+fmt(actual,k)+'</strong><span>Rata-rata '+row.Kelompok.toLowerCase()+' '+fmt(mean,k)+'</span></div>'+
   '<p class="benchmark-story">'+escapeHTML(row.Wilayah)+' '+groupPosition+' rata-rata '+row.Kelompok.toLowerCase()+
   ' sebesar '+fmt(mean,k)+' dan '+provincialPosition+' rata-rata provinsi sebesar '+fmt(provincialMean,k)+'.</p></div>';
 }).join('');
 return panel('Profil digital · '+row.Wilayah,
  '<p>Bagaimana posisi '+escapeHTML(row.Wilayah)+' dibandingkan rata-rata '+row.Kelompok.toLowerCase()+
  ' dan rata-rata provinsi? Batang menunjukkan nilai wilayah; garis vertikal menandai rata-rata kelompok.</p>'+
  '<div class="benchmark"><h3>Infrastruktur dan ekosistem · skor 0–100</h3>'+rows(data.core.slice(0,1))+
  '<h3>Pemanfaatan teknologi · persentase</h3>'+rows(data.core.slice(1))+'</div>','section');
}
function comparison(r){
 const keys=data.core;
 const groups=Object.keys(groupColors);
 const values=keys.map(k=>groups.map(g=>stats(r.filter(x=>x.Kelompok===g),k)[1]));
 const stories=keys.map((k,i)=>{
  const kab=values[i][0],kota=values[i][1];
  if(kab==null||kota==null)return '<p>'+label(k)+': data belum cukup untuk dibandingkan.</p>';
  const gap=kota-kab,higher=gap>0?'Kota':gap<0?'Kabupaten':'Kota dan kabupaten';
  return '<p>Untuk <b>'+label(k)+'</b>, rata-rata '+higher+' '+(gap===0?'sama':('lebih tinggi sebesar <b>'+
   number(Math.abs(gap))+(k==='IMDI_Pilar'?' poin':' poin persentase')+'</b> daripada kelompok lainnya.'))+'</p>';
 }).join('');
 return {html:panel('Rata-rata kabupaten dan kota',chart('dumbbell')+'<p>Setiap titik menandai rata-rata kabupaten atau kota. Arahkan kursor atau ketuk garis untuk melihat selisih kota − kabupaten. Skor IMDI dalam poin, indikator TIK dalam persen.</p>')+
 panel('Apa yang terlihat dari perbandingan?',stories+'<p>Perbandingan ini menggunakan wilayah sebagai unit analisis, bukan penduduk perorangan, sehingga tidak menyimpulkan bahwa setiap warga kota lebih unggul.</p>')+
 '<div class="intro"><h2>Sebaran nilai dalam tiap kelompok</h2><p>Garis di dalam kotak menunjukkan median. Kotak mencakup 50% nilai di tengah.</p></div>'+
 '<div class="grid equal">'+keys.map((k,i)=>panel(label(k),chart('comp'+i))).join('')+'</div>',
 draw(){
  const names=['IMDI (poin)','Internet (%)','HP (%)','Komputer (%)'];
  meanComparison('dumbbell',names,values);
  keys.forEach((k,i)=>boxes('comp'+i,r,k));
 }};
}
function regionComparison(rows){
 const choices=all().map(r=>[r.key,r.Wilayah]);
 const heading=title('Dua Wilayah, Dua Kondisi Digital','Pilih dua wilayah untuk membandingkan pilar IMDI, akses internet, kepemilikan perangkat, penggunaan komputer, dan tujuan pemanfaatan internet.');
 $('content').innerHTML=heading+'<div class="grid">'+panel('Peta pembanding',mapHelp+mapLegend+chart('compareMap','map'))+
 panel('Pilih wilayah pembanding','<div class="region-controls">'+select('a','Wilayah A',choices)+select('b','Wilayah B',choices)+
 select('mapTarget','Ubah pilihan saat peta diklik',[['a','Wilayah A'],['b','Wilayah B']])+'</div><div id="compareTwo" class="details"></div>')+
 '</div><div class="grid equal">'+data.core.map((k,i)=>panel(label(k),chart('regionChart'+i,'small-chart'))).join('')+
 '</div>'+
 panel('Tujuan penggunaan internet','<p>Persentase dari pengguna internet di wilayah terpilih. Responden dapat memilih beberapa tujuan.</p>'+chart('regionPurpose','purpose-chart'))+'<a class="next-link" href="#evolution">Lanjut: perkembangan digital →</a>'+source();
 const update=()=>{
  const a=all().find(row=>row.key===state.a),b=all().find(row=>row.key===state.b);
  const delta=k=>{
   const d=b[k]-a[k];
   return (d>0?'+':'')+number(d)+(k===data.core[0]?' poin':' pp');
  };
  const same=a.key===b.key;
  const coreGaps=data.core.map(k=>[k,b[k]-a[k]]);
  const largest=coreGaps.reduce((best,current)=>Math.abs(current[1])>Math.abs(best[1])?current:best,coreGaps[0]);
  const aheadA=coreGaps.filter(([,gap])=>gap<0).map(([k])=>label(k));
  const aheadB=coreGaps.filter(([,gap])=>gap>0).map(([k])=>label(k));
  const purposeGap=visiblePurposes().map(k=>[k,b[k]-a[k]]).reduce((best,current)=>Math.abs(current[1])>Math.abs(best[1])?current:best);
  const summary=same?'<p class="callout">Pilih dua wilayah berbeda untuk membaca selisih.</p>':
   '<p class="callout"><b>'+escapeHTML(a.Wilayah)+'</b> unggul pada '+(aheadA.length?aheadA.map(escapeHTML).join(', '):'tidak ada indikator utama')+
   '; <b>'+escapeHTML(b.Wilayah)+'</b> unggul pada '+(aheadB.length?aheadB.map(escapeHTML).join(', '):'tidak ada indikator utama')+
   '. Selisih terbesar ada pada <b>'+label(largest[0])+'</b> ('+delta(largest[0])+'). Untuk tujuan internet, selisih terbesar adalah <b>'+
   escapeHTML(purposeGap[0])+'</b> ('+(purposeGap[1]>0?'+':'')+number(purposeGap[1])+' poin persentase).</p>';
  $('compareTwo').innerHTML=summary+
   table(['Indikator','A','B','B − A'],data.core.map(k=>[label(k),fmt(a[k],k),fmt(b[k],k),delta(k)]))+
   '<details><summary>Lihat selisih penggunaan internet</summary><div id="purposeTable"></div></details>';
  const purposeRows=visiblePurposes().map(k=>({key:k,gap:b[k]-a[k]}))
   .sort((left,right)=>Math.abs(right.gap)-Math.abs(left.gap));
  $('purposeTable').innerHTML=table(['Tujuan penggunaan internet','A','B','B − A'],
   purposeRows.map(({key})=>[key,fmt(a[key],key),fmt(b[key],key),delta(key)]));
  data.core.forEach((k,i)=>plot('regionChart'+i,[{type:'bar',x:['A','B'],y:[a[k],b[k]],text:[fmt(a[k],k),fmt(b[k],k)],textposition:'auto',marker:{color:['#167b75','#7952ae']},customdata:[a.Wilayah,b.Wilayah],hovertemplate:'%{customdata}<br>%{text}<extra></extra>'}],{yaxis:{range:[0,100],ticksuffix:k===data.core[0]?'':'%'},margin:{l:46,r:12,t:8,b:28}}));
  const purposeTrace=(row,color)=>({type:'bar',orientation:'h',name:row.Wilayah,x:visiblePurposes().map(k=>row[k]),y:visiblePurposes(),marker:{color},hovertemplate:'%{y}<br>%{x:.2f}%<extra></extra>'});
  plot('regionPurpose',[purposeTrace(a,'#167b75'),purposeTrace(b,'#7952ae')],{barmode:'group',margin:{l:165,r:18,t:30,b:32},xaxis:{range:[0,100],ticksuffix:'%'},yaxis:{autorange:'reversed'}});
 };
 for(const key of ['a','b'])setSelect(key,state[key],value=>{state[key]=value;update();});
 map('compareMap',rows,{focus:state.a,onSelect:row=>{const key=$('mapTarget').value;state[key]=row.key;$(key).value=row.key;update();}});
 update();
}
function policy(r){
 const [imdi,internet,hp,computer]=data.core;
 const productivePurposes=['Pembelajaran online','Pembelian barang/jasa','Penjualan barang/jasa','Pembuatan konten digital','E-banking']
 .filter(k=>visiblePurposes().includes(k));
 const findingLine=k=>{
  const threshold=provincialBenchmark(k);
   const benchmark='capaian provinsi';
  const below=Number.isFinite(threshold)?r.filter(row=>Number.isFinite(row[k])&&row[k]<threshold):[];
  const examples=below.length?' Contoh: '+below.slice(0,3).map(row=>escapeHTML(row.Wilayah)).join(', ')+'.':'';
  return '<li><b>'+escapeHTML(label(k))+'</b>: '+below.length+' dari '+r.length+
   ' wilayah berada di bawah '+benchmark+' provinsi ('+fmt(threshold,k)+').'+examples+'</li>';
 };
 const purposeGroups=[
  ['Aktivitas pembelajaran dan ekonomi',productivePurposes],
  ['Aktivitas internet lainnya',visiblePurposes().filter(k=>!productivePurposes.includes(k))]
 ];
 const findingGroups=[['Empat indikator utama',data.core],...purposeGroups];
 const singleFindings=findingGroups.map(([heading,keys])=>{
  const entries=keys.map(k=>{
   const threshold=provincialBenchmark(k),observed=r[0][k];
    if(!Number.isFinite(observed)||!Number.isFinite(threshold)||observed>=threshold)return '';
    const benchmark='capaian provinsi';
   return '<li><b>'+escapeHTML(label(k))+'</b>: '+fmt(observed,k)+', di bawah '+benchmark+
    ' provinsi ('+fmt(threshold,k)+').</li>';
  }).filter(Boolean);
  return entries.length?'<h3>'+heading+'</h3><ul>'+entries.join('')+'</ul>':'';
 }).join('');
 const completeFindings=r.length===1
  ?panel('Temuan untuk wilayah terpilih',
   '<p>Hanya menampilkan indikator yang berada di bawah patokan provinsi.</p>'+
   (singleFindings||'<p class="callout">Tidak ada indikator yang berada di bawah patokan provinsi.</p>'))
  :panel('Temuan lengkap: jumlah wilayah di bawah patokan',
   '<p>Cakupan terpilih: '+r.length+' dari '+all().length+' wilayah. Jumlah dan contoh mengikuti pilihan saat ini; patokan tetap berdasarkan provinsi.</p>'+
   '<h3>Empat indikator utama</h3><ul>'+data.core.map(findingLine).join('')+'</ul>'+
   purposeGroups.map(([heading,keys])=>'<h3>'+heading+'</h3><ul>'+keys.map(findingLine).join('')+'</ul>').join(''));
 const priorities=[
  [internet,'Pemeriksaan konektivitas','Penggunaan internet relatif rendah dapat menjadi alasan untuk memeriksa ketersediaan, kualitas, dan keterjangkauan layanan. Dataset tidak mengukur kualitas sinyal atau blank spot.'],
  [computer,'Akses komputer bersama','Penggunaan komputer yang relatif rendah dapat menjadi alasan untuk menilai kebutuhan perangkat bersama dan pendampingan di perpustakaan, sekolah, atau balai warga.'],
  ['Penjualan barang/jasa','Pelatihan pemasaran digital UMKM','Pemanfaatan penjualan digital relatif rendah dapat menjadi dasar pelatihan praktik pemasaran, transaksi, dan keamanan digital.'],
  ['Pembelajaran online','Pendampingan belajar digital','Pemanfaatan pembelajaran online relatif rendah dapat menjadi dasar penyediaan pendamping dan akses sumber belajar.'],
  ['Pembuatan konten digital','Pelatihan pembuatan konten','Pemanfaatan pembuatan konten relatif rendah dapat menjadi dasar pelatihan konten produk dan keterampilan digital praktis.']
 ];
 const findings=priorities.map(([k,title,action])=>{
  const threshold=provincialBenchmark(k);
   const benchmark='capaian provinsi';
  const below=Number.isFinite(threshold)?r.filter(row=>Number.isFinite(row[k])&&row[k]<threshold).sort((a,b)=>a[k]-b[k]):[];
  if(!below.length)return '';
  return '<article class="policy-option"><h3>'+title+'</h3><p><b>'+label(k)+'</b> berada di bawah '+benchmark+' provinsi ('+
   fmt(threshold,k)+') pada '+below.length+' dari '+r.length+' wilayah dalam pilihan.</p><p>'+action+'</p><p class="policy-example">Contoh wilayah: '+
   below.slice(0,3).map(row=>escapeHTML(row.Wilayah)).join(', ')+'</p></article>';
 }).filter(Boolean);
 const meanInternet=stats(r,internet)[1],meanComputer=stats(r,computer)[1];
 const accessGap=meanInternet==null||meanComputer==null?'': '<p>Dalam cakupan ini, penggunaan internet rata-rata '+fmt(meanInternet,internet)+
  ', sementara penggunaan komputer '+fmt(meanComputer,computer)+'. Selisih ini menunjukkan kesenjangan akses dan perangkat yang layak ditelusuri, bukan menjelaskan penyebabnya.</p>';
 const existing='<div class="policy-options">'+
  '<article class="policy-option"><h3>TPBIS · kebijakan yang sudah ada</h3><p>Pergub Jawa Timur Nomor 86 Tahun 2023 mengembangkan perpustakaan sebagai pusat pembelajaran masyarakat berbasis TIK. Temuan komputer atau pembelajaran relatif rendah dapat menjadi dasar evaluasi fasilitas dan pendampingan digital perpustakaan.</p></article>'+
  '<article class="policy-option"><h3>BAKTI Komdigi · kebijakan yang sudah ada</h3><p>BTS 4G, SATRIA-1, Palapa Ring, serta akses internet pada titik pelayanan publik relevan untuk pemeriksaan konektivitas. Penggunaan internet yang rendah tidak membuktikan bahwa suatu wilayah adalah blank spot.</p></article>'+
  '<article class="policy-option"><h3>Pelatihan digital Komdigi · kebijakan yang sudah ada</h3><p>Digital Talent Scholarship dan pelatihan pemasaran digital UMKM oleh BLSDM Komdigi Surabaya dapat menjadi rujukan ketika pemanfaatan penjualan atau konten digital relatif rendah.</p></article></div>';
 const proposal='<section class="panel section"><h2>JATIM DIGITAL BERDAYA</h2><p><b>Usulan baru, bukan program resmi yang sudah berjalan:</b> Penguatan Pusat Akses dan Pendampingan Digital Berbasis Kebutuhan Wilayah.</p>'+
  '<p>Mengintegrasikan perpustakaan TPBIS, balai desa, pusat kegiatan masyarakat, dan fasilitas publik sebagai pusat akses: komputer bersama, internet layak, layanan publik digital, pelatihan sesuai kebutuhan, serta pendamping digital lokal.</p>'+
  '<p><b>Penargetan:</b> wilayah dengan konektivitas yang perlu diverifikasi diarahkan ke pemeriksaan infrastruktur; penggunaan komputer rendah ke perangkat bersama dan pendampingan; pemanfaatan produktif rendah ke pelatihan keterampilan yang sesuai.</p>'+
  '<p><b>Tahapan:</b> (1) pemetaan kebutuhan dan verifikasi lapangan; (2) pilot project pada wilayah yang paling membutuhkan; (3) integrasi fasilitas, konektivitas, pelatihan, dan pendamping; (4) evaluasi perubahan keterampilan dan pemanfaatan.</p>'+
  '<p><b>Kolaborasi:</b> Diskominfo provinsi dan kabupaten/kota, Dinas Perpustakaan dan Kearsipan, BLSDM Komdigi Surabaya, pemerintah desa/kelurahan, sekolah, perguruan tinggi, komunitas, pelaku usaha, dan mitra swasta.</p>'+
  '<p><b>Indikator keberhasilan:</b> pusat akses aktif dan pengguna bulanan; penyelesaian pelatihan; kenaikan skor keterampilan sebelum–sesudah; UMKM yang mulai memakai kanal pemasaran digital; perubahan pemanfaatan komputer dan internet produktif; serta ketersediaan dan kualitas konektivitas.</p>'+
  '<p class="policy-note">Pengukuran dampak membutuhkan pemantauan lanjutan. Data 2025 tidak dapat digunakan untuk mengklaim dampak program yang belum diterapkan.</p></section>';
 const references='<details><summary>Sumber data, metodologi, dan referensi kebijakan</summary>'+
  '<ul><li>Indeks Masyarakat Digital Indonesia (IMDI) Tahun 2022–2025, khususnya Pilar Infrastruktur dan Ekosistem.</li><li>Statistik Telekomunikasi/TIK BPS Tahun 2022–2025 untuk indikator penggunaan internet, kepemilikan HP, dan penggunaan komputer.</li><li>BPS Susenas Maret Tahun 2022–2025 untuk indikator tujuan penggunaan internet.</li><li>Data mencakup 38 kabupaten/kota di Jawa Timur selama periode pengamatan 2022–2025.</li><li>Data digabung berdasarkan nama wilayah yang dinormalisasi dan divalidasi satu-ke-satu.</li>'+
  '<li><a href="https://jdih.perpusnas.go.id/file_peraturan/Pergub_No_86_Tahun_2023_Provinsi_Jawa_Timur_TPBIS.pdf" target="_blank" rel="noopener">Pergub Jawa Timur Nomor 86 Tahun 2023 tentang TPBIS</a>.</li>'+
  '<li><a href="https://jdih.perpusnas.go.id/file_peraturan/Peraturan_Perpustakaan_Nasional_Nomor_3_Tahun_2023_tentang_Transformasi_Perpustakaan_Berbasis_Inklusi_Sosial_salinan.pdf" target="_blank" rel="noopener">Peraturan Perpusnas Nomor 3 Tahun 2023 tentang TPBIS</a>.</li>'+
  '<li><a href="https://api.minio.jatimprov.go.id/kominfo-jatim/files/RENSTRA%20DISKOMINFO%202025-2029%20-%20lampiran%20pergub%20%28revisi%29%2016-10-2025%20versi%20cetak.pdf" target="_blank" rel="noopener">Renstra Diskominfo Jawa Timur 2025–2029</a>.</li>'+
  '<li><a href="https://bpsdm.komdigi.go.id/upt/surabaya/berita-blsdm-komdigi-surabaya-bekali-umkm-strategi-pemasaran-digital-dasar-melalui-5-151" target="_blank" rel="noopener">Pelatihan digital UMKM BLSDM Komdigi Surabaya</a>.</li></ul></details>';
 return '<p>Patokan menggunakan capaian resmi Provinsi Jawa Timur pada tahun terpilih. Perbandingan ini merupakan petunjuk pemetaan kebutuhan, bukan klasifikasi resmi atau penjelasan sebab-akibat.</p>'+
  completeFindings+
  (findings.length?'<div class="policy-options">'+findings.join('')+'</div>':'<p class="callout">Tidak ada indikator prioritas pada cakupan pilihan ini; tetap tinjau variasi wilayah dan kebutuhan lapangan.</p>')+
  accessGap+panel('Kebijakan yang sudah diterapkan',existing)+proposal+
  '<p class="callout"><b>Transformasi digital bukan sekadar terhubung, tetapi juga berdaya.</b><br>Pemerataan digital bukan hanya tentang menghadirkan jaringan internet di setiap wilayah, tetapi memastikan setiap masyarakat memiliki kesempatan untuk mengakses, menggunakan, dan memperoleh manfaat dari teknologi digital.</p>'+
  '<p class="policy-note">Faktor kualitas jaringan, harga layanan, dan kondisi sosial ekonomi tidak tercakup dalam indikator ini.</p>'+references;
}
function render(){
 if(activeMap){activeMap.remove();activeMap=null;}
 document.querySelectorAll('.js-plotly-plot').forEach(el=>Plotly.purge(el));
 const route=location.hash.slice(1);
 const oldGroup=new Map([['kabupaten','Kabupaten'],['kota','Kota']]).get(route);
 if(oldGroup){state.group=oldGroup;history.replaceState(null,'','#overview');}
 const page=pages.find(p=>p[0]===(route==='gap'?'wilayah':route==='access'?'comparison':oldGroup?'overview':route))??pages[0], id=page[0];
 $('crumb').textContent=page[1];
 if($('year-label')){
 $('year-label').textContent='● DATA '+state.year;
}
 document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('active',a.hash==='#'+id);if(a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 const group=state.group;
 const base=all().filter(x=>group==='Semua'||x.Kelompok===group);
 const selected=base.some(x=>x.key===state.region)?state.region:'';
 const r=base.filter(x=>!selected||x.key===selected);
 const k=data.core[0];
 const keys=id==='comparison'?[...data.core,...visiblePurposes()]:data.core;
$('filters').innerHTML='<div class="controls">'+
select('year','Tahun pengamatan',[
 ['2022','2022'],
 ['2023','2023'],
 ['2024','2024'],
 ['2025','2025']
])+ 
(['opening','wilayah'].includes(id)?'':
 (id==='comparison'?'': 
 select('group','Cakupan',[
  ['Semua','Semua wilayah'],
  ['Kabupaten','Kabupaten'],
  ['Kota','Kota']
 ])+
 select('region','Wilayah',[
  ['','Semua dalam cakupan'],
  ...base.map(x=>[x.key,x.Wilayah])
 ]))
 )+
 '<button id="download">Unduh data CSV</button></div>';

setSelect('year',String(state.year),v=>{
 state.year=Number(v);
 state.region='';
 render();
});
 setSelect('group',group,v=>{state.group=v;state.region='';render();});
 setSelect('region',selected,v=>{state.region=v;state.profile=v;render();});
 const exportCSV=(name,rows)=>{
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 if($('download'))$('download').onclick=()=>{
   const rows=id==='comparison'?all():r;
   const excluded=Number(state.year)===2022?['Pembuatan konten digital','Lainnya']:[];
   const fields=Object.keys(rows[0]||{}).filter(key=>!excluded.includes(key));
   exportCSV('jatim-wilayah-'+state.year+'.csv',[fields,...rows.map(x=>fields.map(key=>x[key]))]);
  };
 if(id==='wilayah'){regionComparison(all());return;}
 const metrics=(rows=all())=>{
   const useProvince=state.group==='Semua'&&!state.region&&rows.length===all().length;
   return '<div class="metrics">'+data.core.map(x=>metric(label(x),
    fmt(useProvince?provincialValue(x):stats(rows,x)[1],x),
    useProvince?'Capaian resmi Provinsi Jawa Timur':'Rata-rata antarwilayah')).join('')+'</div>';
  };
 const mapProfile=(h)=>'<div class="grid">'+panel(h,mapHelp+mapLegend+chart('map','map'))+panel('Profil kabupaten/kota','<div id="profile">'+profile(r.find(x=>x.key===state.profile)||r[0])+'</div>')+'</div>';
 const rank=ranked(r,k),top=rank[0],low=rank.at(-1);
 const range=top?'<div class="callout"><b>'+label(k)+'</b> berkisar dari '+fmt(low[k],k)+' di '+low.Wilayah+' hingga '+fmt(top[k],k)+' di '+top.Wilayah+'.</div>':'<div class="callout">Data indikator belum tersedia untuk pilihan ini.</div>';
 let html,draw=()=>{};

if(id==='opening'){
   const palette=['#2878B5','#F28E2B','#2A9D65','#D94B4B'];

const series=data.core.map((key,i)=>({
 type:'scatter',
 mode:'lines+markers',
 name:label(key),
 x:data.years,
 y:data.years.map(year=>provincialValue(key,year)),
 connectgaps:false,
 line:{
  color:palette[i],
  width:3.5,
  shape:'spline'
 },
 marker:{
  color:palette[i],
  size:9,
  line:{color:'#ffffff',width:1.5}
 },
 hovertemplate:
  '<b>'+label(key)+'</b>'+
  '<br>Tahun: %{x}'+
  '<br>Nilai: %{y:.2f}'+
  (key==='IMDI_Pilar'?' poin':'%')+
  '<extra></extra>'
}));

   html='<section class="hero"><div><div class="overline">Analisis digital Jawa Timur · '+state.year+'</div><h1>Jatim Digital<br><em>Pulse</em></h1><p>Menelusuri kesenjangan akses, perangkat, dan pemanfaatan teknologi digital di 38 kabupaten/kota Jawa Timur selama periode 2022-2025.</p><p><b>Pertanyaan utama:</b> Apakah kesempatan memanfaatkan teknologi digital sudah merata?</p><a class="action" href="#overview">Jelajahi data →</a></div><div class="hero-map-frame"><canvas id="network" aria-label="Ilustrasi jaringan digital Jawa Timur"></canvas></div></section>'+
   '<div class="metrics home-metrics">'+metric('Wilayah dianalisis','38','Kabupaten dan kota')+metric('Kabupaten','29')+metric('Kota','9')+metric('Tahun',state.year,'Periode pengamatan')+'</div>'+
   panel('Perkembangan Digital Jawa Timur 2022–2025',
 '<p>Perkembangan empat indikator berdasarkan angka resmi Provinsi Jawa Timur.</p>'+
 '<div id="provinceTrend" class="chart" style="height:460px;min-height:460px;width:100%;margin:8px 0 18px;"></div>'+
 '<p class="policy-note" style="display:block;clear:both;position:relative;margin:16px 0 0;line-height:1.6;">Catatan: IMDI menggunakan satuan poin, sedangkan indikator TIK menggunakan persen. Data kosong tidak dihubungkan dalam grafik.</p>')+
   '<div class="grid">'+panel('Peta digital Jawa Timur',mapHelp+mapLegend+chart('map','map'))+
   panel('Dari akses hingga pemanfaatan','<p>Transformasi digital perlu didukung jaringan, perangkat, dan kemampuan untuk memanfaatkan teknologi dalam pendidikan, ekonomi, serta kehidupan sehari-hari.</p><p>Dashboard membaca Pilar Infrastruktur dan Ekosistem IMDI bersama penggunaan internet, kepemilikan HP, komputer, dan tujuan penggunaan internet.</p><div id="profile" class="details">'+profile(all().find(x=>x.key===state.profile))+'</div>','home-story')+'</div>';

   draw=()=>{
 network();
 map('map',all(),{focus:state.profile});

plot('provinceTrend',series,{
 height:430,
 autosize:true,
 margin:{l:65,r:30,t:75,b:85},
 hovermode:'x unified',

 xaxis:{
  title:{
   text:'Tahun pengamatan',
   standoff:12
  },
  dtick:1,
  automargin:true,
  showgrid:false,
  zeroline:false,
  tickfont:{size:12}
 },

 yaxis:{
  title:'Nilai indikator',
  rangemode:'tozero',
  automargin:true,
  gridcolor:'rgba(90,120,145,0.18)',
  zeroline:false
 },

 legend:{
  orientation:'h',
  y:1.12,
  x:0,
  font:{size:11}
 }
});
};

 }else if(id==='overview'){
  const single=r.length===1;
  const histogramGrid='<div class="grid equal">'+data.core.map((x,i)=>panel('Distribusi · '+label(x),chart('hist'+i))).join('')+'</div>';
  const rankPanel=group==='Semua'
   ?panel('Skor IMDI · lima tertinggi dan lima terendah',table(['Kelompok peringkat','Wilayah',label(k)],[...rank.slice(0,5).map(x=>['Tertinggi',x.Wilayah,fmt(x[k],k)]),...rank.slice(-5).reverse().map(x=>['Terendah',x.Wilayah,fmt(x[k],k)])]))
   :panel('Tiga '+group.toLowerCase()+' teratas · '+label(k),rankTable(rank.slice(0,3),k));
  html=title('Apakah Kemajuan Digital Jawa Timur Sudah Merata?',single?'Bagaimana posisi '+escapeHTML(r[0].Wilayah)+' dibandingkan wilayah sejenis dan rata-rata provinsi?':r.length+' wilayah dalam pilihan · Di balik capaian provinsi, kondisi kabupaten dan kota berbeda-beda.')+
  (single?benchmark(r[0]):metrics(r))+
  mapProfile('Peta '+(group==='Semua'?'Jawa Timur':group.toLowerCase()))+
  (single?'':panel('Apa arti sebaran capaian?',data.core.map(key=>'<div class="section"><h3>'+label(key)+'</h3>'+indicatorStory(r,key)+'</div>').join(''))+
   range+histogramGrid+'<div class="grid equal">'+rankPanel+panel('Statistik deskriptif',statsTable(r,data.core))+'</div>');
  draw=()=>{map('map',r,{focus:selected});if(!single)data.core.forEach((x,i)=>histogram('hist'+i,r,x));};
 }else if(id==='comparison'){
  const usage=route==='access';
  const heading=usage
   ?title('Internet Digunakan untuk Apa: Produktivitas atau Hiburan?','Melihat tujuan internet yang dominan dan perbedaan pola penggunaannya di kabupaten dan kota.')
   :title('Apakah Tinggal di Kota Memberikan Keunggulan Digital?','Wilayah perkotaan sering diasosiasikan dengan kemudahan akses teknologi. Apakah perbedaan itu tampak pada empat indikator digital dan cara masyarakat menggunakan internet?');
  const sections='<div class="section-nav" role="group" aria-label="Bagian perbandingan">'+
   '<a href="#comparison" '+(!usage?'aria-current="true"':'')+'>Capaian empat indikator</a>'+
   '<a href="#access" '+(usage?'aria-current="true"':'')+'>Tujuan penggunaan internet</a></div>';
  if(!usage){
   const core=comparison(all());
   html=heading+sections+core.html;
   draw=core.draw;
  }else{
   const rows=all(),groups=Object.keys(groupColors),purpose=state.access;
   const byGroup=groups.map(g=>rows.filter(row=>row.Kelompok===g));
   const purposes=[...visiblePurposes()].sort((a,b)=>stats(rows,b)[1]-stats(rows,a)[1]);
   const means=purposes.map(k=>byGroup.map(bucket=>stats(bucket,k)[1]));
   const [kab,kota]=means[purposes.indexOf(purpose)];
   const rankRows=ranked(rows.filter(row=>state.rankGroup==='Semua'||row.Kelompok===state.rankGroup),purpose);
   const signedGap=number(kota-kab)+' poin persentase';
   const productive=['Pembelajaran online','Pembelian barang/jasa','Penjualan barang/jasa','Pembuatan konten digital','E-banking'].filter(p=>visiblePurposes().includes(p));
   const productiveValues=productive.map(p=>[p,stats(byGroup[0],p)[1],stats(byGroup[1],p)[1]]);
   const largestProductiveGap=productiveValues.map(([p,kabValue,kotaValue])=>[p,kotaValue-kabValue])
    .reduce((best,current)=>Math.abs(current[1])>Math.abs(best[1])?current:best);
   const higherProductive=productiveValues.filter(([,kabValue,kotaValue])=>kotaValue>kabValue).length;
   const purposeSummary=list=>list.map(p=>'<b>'+escapeHTML(p)+'</b> '+fmt(stats(rows,p)[1],p)).join(' · ');
   const purposeStory='<ul>'+
    '<li><b>Tujuan paling umum:</b> '+purposeSummary(purposes.slice(0,3))+'.</li>'+
    '<li><b>Tujuan paling jarang:</b> '+purposeSummary(purposes.slice(-3).reverse())+'.</li>'+
    '<li><b>Tujuan belajar dan ekonomi ('+productive.length+' tujuan):</b> '+productive.map(escapeHTML).join(', ')+
    '. Rata-rata kota lebih tinggi pada '+higherProductive+
    ' dari 5 tujuan; selisih terbesar pada <b>'+largestProductiveGap[0]+'</b> ('+
    (largestProductiveGap[1]>0?'+':'')+number(largestProductiveGap[1])+' poin persentase).</li></ul>';
   const filters='<div class="controls">'+select('accessPurpose','Tujuan untuk peringkat',purposes.map(p=>[p,p]))+
    select('accessGroup','Cakupan peringkat',[['Semua','Semua wilayah'],['Kabupaten','Kabupaten'],['Kota','Kota']])+'</div>';
   html=heading+sections+
    panel('Pemanfaatan internet · kabupaten vs kota','<p>Rata-rata persentase pengguna internet menurut tujuan, dihitung dari 29 kabupaten dan 9 kota.</p>'+chart('accessBars','purpose-chart'),'comparison-focus')+
    panel('Temuan utama',purposeStory,'section')+
    '<div class="section">'+filters+'<div class="callout"><b>'+purpose+'</b> · Kabupaten '+fmt(kab,purpose)+
     ' · Kota '+fmt(kota,purpose)+' · Selisih kota − kabupaten '+signedGap+'.</div></div>'+
    '<div class="grid equal">'+panel('Wilayah teratas penggunaan internet untuk '+purpose.toLowerCase(),chart('accessRank'))+
     panel('Peringkat lengkap · '+purpose,'<div id="accessRanking"></div><div class="rank-nav">'+
      '<button type="button" id="rankPrev">Sebelumnya</button><span id="rankStatus" role="status"></span>'+
      '<button type="button" id="rankNext">Berikutnya</button></div>')+'</div>';
   draw=()=>{
    meanComparison('accessBars',purposes,means,true);
    bars('accessRank',rankRows,purpose);
    const size=10,last=Math.ceil(rankRows.length/size)-1;
    let page=0;
    const paint=()=>{
     const start=page*size,end=Math.min(start+size,rankRows.length);
     $('accessRanking').innerHTML=table(['Peringkat','Wilayah',purpose],rankRows.slice(start,end).map((r,i)=>[start+i+1,r.Wilayah,fmt(r[purpose],purpose)]));
     $('rankStatus').textContent=(start+1)+'–'+end+' dari '+rankRows.length;
     $('rankPrev').disabled=page===0;
     $('rankNext').disabled=page===last;
    };
    $('rankPrev').onclick=()=>{page=Math.max(0,page-1);paint();};
    $('rankNext').onclick=()=>{page=Math.min(last,page+1);paint();};
    paint();
    setSelect('accessGroup',state.rankGroup,v=>{state.rankGroup=v;render();$('accessGroup').focus({preventScroll:true});});
    setSelect('accessPurpose',purpose,v=>{state.access=v;render();$('accessPurpose').focus({preventScroll:true});});
   };
  }
 }else if(id==='evolution'){
    const palette=['#2878B5','#F28E2B','#2A9D65','#D94B4B'];

  const series=data.core.map((key,i)=>({
   type:'scatter',
   mode:'lines+markers',
   name:label(key),
   x:data.years,
   y:data.years.map(year=>provincialValue(key,year)),
   connectgaps:false,
   line:{
    color:palette[i],
    width:3.5
   },
   marker:{
    color:palette[i],
    size:9,
    line:{color:'#ffffff',width:1.5}
   },
   hovertemplate:
    '<b>'+label(key)+'</b>'+
    '<br>Tahun: %{x}'+
    '<br>Nilai: %{y:.2f}'+
    (key==='IMDI_Pilar'?' poin':'%')+
    '<extra></extra>'
  }));
  html=title('Perkembangan Digital Jawa Timur 2022–2025',
   'Perubahan capaian resmi Provinsi Jawa Timur pada Pilar Infrastruktur dan Ekosistem IMDI serta indikator TIK. Grafik menggunakan data provinsi, bukan rata-rata 38 kabupaten/kota.')+
   panel('Tren indikator digital Provinsi Jawa Timur',chart('provinceTrend'))+
   '<p class="policy-note">Catatan: IMDI ditampilkan dalam poin, sedangkan indikator TIK ditampilkan dalam persen. Nilai yang tidak tersedia pada sumber tetap ditampilkan sebagai data kosong.</p>';
  draw=()=>plot('provinceTrend',series,{
   height:420,
   margin:{l:65,r:30,t:65,b:95},
   hovermode:'x unified',
   xaxis:{
    title:{text:'Tahun pengamatan',standoff:20},
    dtick:1,
    automargin:true,
    showgrid:false,
    zeroline:false,
    tickfont:{size:12}
   },
   yaxis:{
    title:'Nilai indikator',
    rangemode:'tozero',
    automargin:true,
    gridcolor:'rgba(90,120,145,0.18)',
    zeroline:false
   },
   legend:{
    orientation:'h',
    y:1.16,
    x:0,
    font:{size:11}
   }
});
 }else{
  const [,internet,hp,pc]=data.core;
  const useProvince=state.group==='Semua'&&!state.region&&r.length===all().length;
  const current=Object.fromEntries(data.core.map(k=>[k,Number((useProvince?provincialValue(k):stats(r,k)[1])?.toFixed(2))]));
  const detail=useProvince?'Capaian resmi Provinsi Jawa Timur':r.length===1?r[0].Wilayah:'Rata-rata antarwilayah';
  html=title('Dari Kesenjangan Menuju Solusi: Jawa Timur yang Inklusif Digital','Temuan dan kebutuhan prioritas dari '+r.length+' wilayah dalam pilihan.')+
  '<div class="metrics">'+[internet,hp,pc].map(k=>metric(label(k),fmt(current[k],k),detail)).join('')+'</div>'+
  panel('Temuan lengkap dan opsi rekomendasi kebijakan',policy(r),'section');

 }
 const next=pages[pages.indexOf(page)+1];
 $('content').innerHTML=html+(next?'<a class="next-link" href="#'+next[0]+'">Lanjut: '+next[1]+' →</a>':'')+source();draw();
}
document.querySelector('nav').innerHTML=pages.map(([id,h,icon])=>'<a href="#'+id+'"><span aria-hidden="true">'+icon+'</span>'+h+'</a>').join('');
Promise.all(['data.json','jatim.geojson','indonesia.geojson'].map(path=>fetch(path).then(r=>{if(!r.ok)throw Error(path);return r.json();}))).then(([d,g,country])=>{
 data=d;geo=g;indonesia=country;if(!Array.isArray(d.province_rows))throw Error('province_rows tidak ditemukan dalam data.json. Gunakan data.json revisi yang menyertakan data provinsi.');state.a=d.rows[0].key;state.b=d.rows.at(-1).key;
 render();window.addEventListener('hashchange',()=>{state.region='';window.scrollTo(0,0);render();});
 window.addEventListener('resize',network);
}).catch(error=>{$('content').textContent='Data dashboard belum berhasil dimuat. Muat ulang halaman.';console.error(error);});

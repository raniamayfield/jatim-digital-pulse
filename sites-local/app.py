import json
from html import escape

import folium

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from streamlit_folium import st_folium

from prepare import CORE, PURPOSES, ROOT, load_data

st.set_page_config(page_title='Jatim Digital Pulse', page_icon='📊', layout='wide')
LABELS = dict(zip(CORE, ['Pilar Infrastruktur dan Ekosistem IMDI','Penggunaan internet','Kepemilikan HP','Penggunaan komputer']))
COLORS = {'Kabupaten':'#167b75','Kota':'#7952ae'}
MAP_COLORS = {'Kabupaten':'#268780','Kota':'#7854ad'}

@st.cache_data
def inputs():
    return load_data(), json.loads((ROOT/'assets/jatim.geojson').read_text()), json.loads((ROOT/'assets/indonesia.geojson').read_text())

def value(x,k):
    if pd.isna(x):
        return 'Belum ada data'
    return f'{x:.2f}'+(' poin' if k==CORE[0] else '%')

def plot(fig, key=None, **kwargs):
    fig.update_layout(font_family='Arial',margin=dict(t=26,b=24,l=12,r=12))
    return st.plotly_chart(fig,key=key,**kwargs)

def region_map(d, key):
    st.caption('Kabupaten 🟩 · Kota 🟣 · Di luar pilihan ◻️. Gunakan + / − untuk zoom, geser peta, atau klik wilayah untuk melihat profil.')
    scope = set(d.key)
    rows = df.set_index('key')
    chart = folium.Map(location=[-7.65,113], tiles=None, zoom_start=7,
                       control_scale=True, scroll_wheel_zoom=False, min_zoom=3, max_zoom=14)
    folium.GeoJson(indonesia,interactive=False,style_function=lambda _: {
        'color':'#8fa7b5','weight':1,'fillColor':'#b9ccd4','fillOpacity':.48
    }).add_to(chart)
    chart.get_root().header.add_child(folium.Element(
        '<style>.leaflet-container {background:#e6f0f6}.leaflet-tooltip {font-weight:700}</style>'
    ))
    full_bounds = []
    scope_bounds = []
    for feature in geo['features']:
        code = feature['id']
        row = rows.loc[code]
        color = MAP_COLORS[row.Kelompok] if code in scope else '#c6d1de'
        shape = folium.GeoJson(
            feature, tooltip=escape(row.Wilayah),
            popup=folium.Popup(escape(row.Wilayah), show=False),
            style_function=lambda _, c=color, active=code in scope: {
                'color':'#ffffff' if active else '#8b9cb1', 'weight':1.4,
                'fillColor':c, 'fillOpacity':.76 if active else .52
            },
            highlight_function=lambda _: {'weight':3,'color':'#102544'},
        ).add_to(chart)
        bounds = shape.get_bounds()
        full_bounds.extend(bounds)
        if code in scope:
            scope_bounds.extend(bounds)
        if row.Kelompok=='Kota':
            center = [(bounds[0][i]+bounds[1][i])/2 for i in (0,1)]
            folium.CircleMarker(center, radius=6, color='#ffffff', weight=2,
                                fill=True, fill_color=color, fill_opacity=1,
                                tooltip=escape(row.Wilayah), popup=escape(row.Wilayah)).add_to(chart)
    chart.fit_bounds(scope_bounds if len(scope)==1 else full_bounds, padding=(18,20),
                     max_zoom=12 if len(scope)==1 else 8)
    reset_key = key+'-reset'
    if st.button('Atur ulang peta',key=reset_key):
        st.session_state[reset_key+'-count'] = st.session_state.get(reset_key+'-count',0)+1
    map_key = f"{key}-{st.session_state.get(reset_key+'-count',0)}"
    event = st_folium(chart, key=map_key, height=475, use_container_width=True,
                      returned_objects=['last_object_clicked_tooltip'])
    return (event or {}).get('last_object_clicked_tooltip')

def mapping(d):
    picked = region_map(d, 'main-map-'+','.join(d.key))
    names = sorted(df.Wilayah)
    selected = picked if picked in names else d.Wilayah.iloc[0]
    chosen = st.selectbox('Profil wilayah', names, index=names.index(selected),key='profil-'+selected)
    row = df.set_index('Wilayah').loc[chosen]
    st.dataframe(pd.DataFrame({'Indikator':[LABELS[a] for a in CORE],'Nilai':[value(row[a],a) for a in CORE]}),hide_index=True)
    with st.expander('Tujuan penggunaan internet'):
        st.dataframe(row[PURPOSES].rename('Persen'),width='stretch')

def stats(d,cols):
    return d[cols].agg(['count','mean','median','std','min','max']).T.rename(columns=dict(count='N',mean='Rata-rata',median='Median',std='Simpangan baku',min='Minimum',max='Maksimum'))

def policies(d):
    rules=[(CORE[1],'Perluas akses internet','Petakan kualitas layanan dan biaya. Pertimbangkan konektivitas di fasilitas publik.'),
           (CORE[2],'Perluas akses perangkat seluler','Pertimbangkan peminjaman perangkat atau dukungan tatap muka.'),
           (CORE[3],'Perluas akses komputer','Siapkan komputer bersama dan pendampingan di sekolah, perpustakaan, atau balai warga.'),
           (CORE[0],'Tinjau ekosistem digital','Telusuri komponen akses, pembelajaran, serta digitalisasi pemerintah.'),
           ('Pembelajaran online','Dukung pembelajaran digital','Sediakan pendampingan belajar dan akses materi pendidikan.'),
           ('Penjualan barang/jasa','Dukung penjualan digital','Dampingi pelaku usaha dalam pemasaran, transaksi, dan keamanan digital.')]
    st.caption('Patokan provinsi adalah rata-rata; Pilar Infrastruktur dan Ekosistem IMDI serta penggunaan internet memakai median karena memiliki outlier.')
    productive_purposes=['Pembelajaran online','Pembelian barang/jasa','Penjualan barang/jasa','Pembuatan konten digital','E-banking']
    purpose_groups=[
        ('Aktivitas pembelajaran dan ekonomi',productive_purposes),
        ('Aktivitas internet lainnya',[k for k in PURPOSES if k not in productive_purposes]),
    ]
    finding_groups=[('Empat indikator utama',CORE),*purpose_groups]
    if len(d)==1:
        st.subheader('Temuan untuk wilayah terpilih')
        st.caption('Ditampilkan hanya indikator yang berada di bawah rata-rata atau median provinsi.')
        found_below=False
        for heading,indicators in finding_groups:
            lines=[]
            for k in indicators:
                use_median=k in CORE[:2]
                ref=df[k].median() if use_median else df[k].mean()
                benchmark='median' if use_median else 'rata-rata'
                observed=d.iloc[0][k]
                if pd.notna(observed) and observed<ref:
                    lines.append(f"- **{LABELS.get(k,k)}:** {value(observed,k)}, di bawah {benchmark} provinsi ({value(ref,k)}).")
            if lines:
                found_below=True
                st.markdown(f'**{heading}**')
                st.markdown('\n'.join(lines))
        if not found_below:
            st.info('Tidak ada indikator terpilih yang berada di bawah patokan provinsi.')
    else:
        st.subheader(f'Temuan lengkap: jumlah wilayah di bawah patokan ({len(d)} wilayah terpilih)')
        st.caption(f'Cakupan terpilih: {len(d)} dari {len(df)} wilayah. Jumlah dan contoh mengikuti pilihan saat ini; patokan tetap berdasarkan provinsi.')
        for heading,indicators in finding_groups:
            st.markdown(f'**{heading}**')
            lines=[]
            for k in indicators:
                use_median=k in CORE[:2]
                ref=df[k].median() if use_median else df[k].mean()
                benchmark='median' if use_median else 'rata-rata'
                below=d[d[k]<ref]
                example=(' Contoh: '+', '.join(below.Wilayah.head(3))+'.') if not below.empty else ''
                lines.append(f"- **{LABELS.get(k,k)}:** {len(below)} dari {len(d)} wilayah berada di bawah {benchmark} provinsi ({value(ref,k)}).{example}")
            st.markdown('\n'.join(lines))
    found=False
    for k,title,action in rules:
        use_median=k in CORE[:2]
        ref=df[k].median() if use_median else df[k].mean()
        benchmark='median' if use_median else 'rata-rata'
        below=d[d[k]<ref].sort_values(k)
        if below.empty:
            continue
        found=True
        with st.container(border=True):
            st.markdown(f'**{title}**')
            st.write(f'{LABELS.get(k,k)} di bawah {benchmark} provinsi ({value(ref,k)}) pada {len(below)} dari {len(d)} wilayah dalam pilihan. {action}')
            st.caption(('Contoh wilayah: ' if len(below)>3 else 'Wilayah: ')+', '.join(below.Wilayah.head(3)))
    if not found:
        st.info('Seluruh indikator yang ditinjau berada pada atau di atas patokan provinsi. Pertahankan capaian dan pantau variasi di dalam wilayah.')
    st.caption('Rekomendasi ini merupakan opsi awal dari indikator yang tersedia. Faktor lain seperti biaya, kualitas jaringan, dan kondisi sosial ekonomi belum dianalisis. Gunakan data setempat sebelum menentukan intervensi.')

df,geo,indonesia=inputs()
pages=['Wajah digital','Potret digital','Kabupaten vs kota','Bandingkan dua wilayah','Temuan & rekomendasi']
st.sidebar.title('Jatim Digital Pulse')
page=st.sidebar.radio('Navigasi',pages)
filtered=page in {'Potret digital','Temuan & rekomendasi'}
group=st.sidebar.selectbox('Cakupan',['Semua','Kabupaten','Kota']) if filtered else 'Semua'
base=df if group=='Semua' else df[df.Kelompok==group]
region=st.sidebar.selectbox('Wilayah',['Semua dalam cakupan',*base.Wilayah]) if filtered else 'Semua dalam cakupan'
d=base if region=='Semua dalam cakupan' else base[base.Wilayah==region]
k=CORE[0]
st.sidebar.download_button('Unduh data CSV',d.to_csv(index=False).encode('utf-8-sig'),'jatim-wilayah-2025.csv','text/csv')

if page==pages[0]:
    st.title('Jatim Digital Pulse')
    st.subheader('Membaca perbedaan akses, perangkat, dan pemanfaatan internet di Jawa Timur')
    st.write('Dashboard ini berfokus pada **Pilar Infrastruktur dan Ekosistem IMDI**, khususnya akses dan adopsi teknologi. Pilar ini mencakup pula ekosistem pembelajaran dan digitalisasi pemerintah.')
    cards=[('Wilayah',38,'#e7f8f3'),('Kabupaten',29,'#f0edfb'),('Kota',9,'#e7f8f3'),('Tahun',2025,'#f0edfb')]
    for col,(label,count,color) in zip(st.columns(4),cards):
        col.markdown(f'<div style="background:{color};color:#18334b;padding:16px;border-radius:12px">{label}<br><strong style="font-size:28px">{count}</strong></div>',unsafe_allow_html=True)
    st.write('Di 38 kabupaten dan kota Jawa Timur, kita melihat bagaimana skor pilar ini berdampingan dengan kepemilikan HP serta penggunaan internet dan komputer. Bab perbandingan juga memperlihatkan tujuan warga menggunakan internet.')
    mapping(d)
elif page=='Potret digital':
    st.title('Bagaimana Potret Infrastruktur dan Ekosistem Digital Jawa Timur?')
    if len(d)==1:
        row=d.iloc[0]
        peers=df[df.Kelompok==row.Kelompok]
        st.subheader(f'Profil digital · {row.Wilayah}')
        st.caption(f'Bandingkan dengan rata-rata {row.Kelompok.lower()} se-Jawa Timur.')
        for title,columns in [('Infrastruktur dan ekosistem · skor 0–100',CORE[:1]),('Pemanfaatan teknologi · persentase',CORE[1:])]:
            st.write(title)
            names=[LABELS[a] for a in columns]
            vals=[row[a] for a in columns]
            means=[peers[a].mean() for a in columns]
            fig=go.Figure([
                go.Bar(x=vals,y=names,orientation='h',name=row.Wilayah,marker_color='#167b75',
                       text=[value(v,a) for v,a in zip(vals,columns)],textposition='auto'),
                go.Scatter(x=means,y=names,mode='markers',name=f'Rata-rata {row.Kelompok.lower()}',
                           marker=dict(symbol='line-ns-open',size=16,color='#192f4a',line_width=2),
                           text=[value(v,a) for v,a in zip(means,columns)],hovertemplate='%{text}<extra>%{fullData.name}</extra>')
            ])
            plot(fig.update_xaxes(range=[0,100]).update_yaxes(autorange='reversed').update_layout(height=165 if len(columns)==1 else 245),title)
        mapping(d)
    else:
        for col,a in zip(st.columns(4),CORE):
            col.metric(LABELS[a],value(d[a].mean(),a),f'Median {value(d[a].median(),a)}',delta_color='off')
        mapping(d)
        ranked=d.sort_values(k,ascending=False)[['Wilayah',k]].rename(columns=LABELS)
        if group=='Semua':
            st.subheader('Skor IMDI · lima tertinggi dan lima terendah')
            ranked=pd.concat([ranked.head(5),ranked.tail(5).iloc[::-1]])
        else:
            st.subheader(f'Tiga {group.lower()} teratas · {LABELS[k]}')
            ranked=ranked.head(3)
        st.dataframe(ranked,hide_index=True)
        st.dataframe(stats(d,CORE).rename(index=LABELS))
        for col,a in zip(st.columns(2)*2,CORE):
            with col:
                st.subheader(LABELS[a])
                plot(px.histogram(d,x=a,labels=LABELS),'hist-'+a)
elif page=='Kabupaten vs kota':
    st.title('Kabupaten vs Kota')
    section=st.radio('Bagian perbandingan',['Capaian empat indikator','Tujuan penggunaan internet'],horizontal=True)
    if section=='Capaian empat indikator':
        fig=go.Figure()
        for a in CORE:
            m=d.groupby('Kelompok')[a].mean().reindex(['Kabupaten','Kota'])
            gap=m.loc['Kota']-m.loc['Kabupaten']
            axis=LABELS[a]+(' (poin)' if a==CORE[0] else ' (%)')
            unit='poin' if a==CORE[0] else 'poin persentase'
            fig.add_trace(go.Scatter(x=m,y=[axis]*2,mode='lines+markers',
                                     line=dict(color='#a0b8c5',width=4),
                                     marker=dict(color=list(COLORS.values()),size=11),
                                     text=m.index,customdata=[gap,gap],
                                     hovertemplate='%{text}<br>%{x:.2f}<br>Kota − Kabupaten: %{customdata:+.2f} '+unit+'<extra></extra>',
                                     showlegend=False))
            if pd.notna(gap) and gap != 0:
                hit_x=[m.iloc[0]+(gap*step/40) for step in range(1,40)]
                fig.add_trace(go.Scatter(x=hit_x,y=[axis]*len(hit_x),mode='markers',
                                         customdata=[gap]*len(hit_x),
                                         marker=dict(size=22,color='rgba(11,27,53,0.01)'),
                                         hovertemplate='Kota − Kabupaten: %{customdata:+.2f} '+unit+'<extra></extra>',
                                         showlegend=False))
        plot(fig,'dumbbell')
        st.caption('Arahkan kursor atau ketuk garis untuk melihat selisih rata-rata kota − kabupaten.')
        st.subheader('Sebaran nilai dalam tiap kelompok')
        st.caption('Garis di dalam kotak menunjukkan median. Kotak mencakup 50% nilai di tengah.')
        for a in CORE:
            plot(px.box(d,x='Kelompok',y=a,color='Kelompok',points=False,labels=LABELS,color_discrete_map=COLORS),a)
    else:
        st.subheader('Pemanfaatan internet · kabupaten vs kota')
        st.caption('Rata-rata persentase pengguna internet menurut tujuan, dihitung dari 29 kabupaten dan 9 kota.')
        order=df[PURPOSES].mean().sort_values(ascending=False).index.to_list()
        means=df.groupby('Kelompok')[order].mean().T.reindex(columns=['Kabupaten','Kota'])
        purposes=go.Figure()
        for name,(kab,kota) in means.iterrows():
            purposes.add_trace(go.Scatter(x=[kab,kota],y=[name,name],mode='lines',
                                         line=dict(color='#a0b8c5',width=4),hoverinfo='skip',showlegend=False))
        for group in means:
            purposes.add_trace(go.Scatter(x=means[group],y=means.index,name=group,mode='markers',
                                         marker=dict(color=COLORS[group],size=12),
                                         hovertemplate='%{y}<br>%{x:.2f}%<extra>%{fullData.name}</extra>'))
        plot(purposes.update_xaxes(range=[0,100],ticksuffix='%').update_yaxes(autorange='reversed').update_layout(height=465),'tujuan')
        top3=order[:3]
        low3=order[-3:]
        productive=['Pembelajaran online','Pembelian barang/jasa','Penjualan barang/jasa','Pembuatan konten digital','E-banking']
        productive_gaps=(means.loc[productive,'Kota']-means.loc[productive,'Kabupaten']).dropna()
        largest_purpose_gap=productive_gaps.abs().idxmax()
        higher_productive=int((productive_gaps>0).sum())
        st.markdown(
            f"- **Tujuan paling umum:** {', '.join(top3)}.\n"
            f"- **Tujuan paling jarang:** {', '.join(reversed(low3))}.\n"
            f"- **Tujuan belajar dan ekonomi ({len(productive)} tujuan):** {', '.join(productive)}. "
            f"Rata-rata kota lebih tinggi pada {higher_productive} dari 5 tujuan; "
            f"selisih terbesar pada **{largest_purpose_gap}** "
            f"({productive_gaps[largest_purpose_gap]:+.2f} poin persentase)."
        )
        purpose,scope=st.columns(2)
        k=purpose.selectbox('Tujuan untuk peringkat',PURPOSES,index=PURPOSES.index('Hiburan'))
        access_group=scope.selectbox('Cakupan peringkat',['Semua','Kabupaten','Kota'])
        kab,kota=means.loc[k]
        st.info(f'{k} · Kabupaten {kab:.2f}% · Kota {kota:.2f}% · Selisih kota − kabupaten {kota-kab:.2f} poin persentase.')
        st.subheader(f'Wilayah teratas penggunaan internet untuk {k.lower()}')
        access_base=df if access_group=='Semua' else df[df.Kelompok==access_group]
        ranked=access_base.sort_values(k,ascending=False)
        top=px.bar(ranked.head(12),x=k,y='Wilayah',color='Kelompok',color_discrete_map=COLORS,text_auto='.1f')
        plot(top.update_yaxes(autorange='reversed').update_xaxes(ticksuffix='%'),'tujuan-teratas')
        rank_key='comparison-rank-page'
        filter_key='comparison-rank-filter'
        filters=(k,access_group)
        if st.session_state.get(filter_key)!=filters:
            st.session_state[filter_key]=filters
            st.session_state[rank_key]=0
        page_num=st.session_state[rank_key]
        start=page_num*10
        end=min(start+10,len(ranked))
        visible=ranked.iloc[start:end][['Wilayah',k]].copy()
        visible.insert(0,'Peringkat',range(start+1,end+1))
        st.dataframe(visible,hide_index=True)
        prev,position,next_page=st.columns([1,2,1])
        def move_rank(offset):
            st.session_state[rank_key]+=offset
        prev.button('Sebelumnya',disabled=start==0,on_click=move_rank,args=(-1,))
        position.caption(f'{start+1}–{end} dari {len(ranked)}')
        next_page.button('Berikutnya',disabled=end==len(ranked),on_click=move_rank,args=(1,))
elif page=='Bandingkan dua wilayah':
    st.title('Bagaimana Profil Digital Dua Wilayah Berbeda?')
    st.write('Pilih dua wilayah untuk membaca selisih tiap indikator dan membandingkan tujuan penggunaan internet.')
    target=st.radio('Ubah pilihan saat peta diklik',['Wilayah A','Wilayah B'],horizontal=True)
    picked=region_map(df,'compare-map-'+target)
    names=list(df.Wilayah)
    first_key, second_key = 'wilayah-a', 'wilayah-b'
    if first_key not in st.session_state:
        st.session_state[first_key] = names[0]
    if second_key not in st.session_state:
        st.session_state[second_key] = names[-1]
    event_key = 'klik-peta-'+target
    if picked in names and picked != st.session_state.get(event_key):
        st.session_state[first_key if target=='Wilayah A' else second_key] = picked
        st.session_state[event_key] = picked
    a,b=st.columns(2)
    left=a.selectbox('Wilayah A',names,key=first_key)
    right=b.selectbox('Wilayah B',names,key=second_key)
    pair=df.set_index('Wilayah').loc[[left,right]]
    rows=[]
    for col,k in zip(st.columns(4),CORE):
        vals=pair[k].to_list()
        delta=vals[1]-vals[0]
        unit='poin' if k==CORE[0] else 'pp'
        rows.append((LABELS[k],value(vals[0],k),value(vals[1],k),f'{delta:+.2f} {unit}'))
        with col:
            st.write(LABELS[k])
            figure=go.Figure(go.Bar(x=['A','B'],y=vals,text=[value(v,k) for v in vals],
                                   marker_color=['#167b75','#7952ae']))
            plot(figure.update_yaxes(range=[0,100]).update_layout(height=220),'pair-'+k)
    if left==right:
        st.info('Pilih dua wilayah berbeda untuk membaca selisih.')
    st.dataframe(pd.DataFrame(rows,columns=['Indikator','A','B','B − A']),hide_index=True)
    with st.expander('Lihat selisih penggunaan internet'):
        purpose_rows=sorted([
            (purpose,f'{pair.iloc[0][purpose]:.2f}%',f'{pair.iloc[1][purpose]:.2f}%',
             f'{pair.iloc[1][purpose]-pair.iloc[0][purpose]:+.2f} pp')
            for purpose in PURPOSES
        ],key=lambda row:abs(pair.iloc[1][row[0]]-pair.iloc[0][row[0]]),reverse=True)
        st.dataframe(pd.DataFrame(purpose_rows,columns=['Tujuan penggunaan internet','A','B','B − A']),hide_index=True)
    data=pd.DataFrame({'Tujuan':PURPOSES,'A':pair.iloc[0][PURPOSES].to_list(),'B':pair.iloc[1][PURPOSES].to_list()})
    fig=px.bar(data,x=['A','B'],y='Tujuan',orientation='h',barmode='group',color_discrete_sequence=['#167b75','#7952ae'])
    plot(fig.update_xaxes(range=[0,100],ticksuffix='%').update_layout(height=470),'pair-purpose')
else:
    st.title('Menuju Jawa Timur Digital Inklusif')
    current={k:round(d[k].mean(),2) for k in CORE}
    for col,k in zip(st.columns(3),CORE[1:]):
        col.metric(LABELS[k],value(current[k],k))
    st.subheader('Temuan lengkap dan opsi rekomendasi kebijakan')
    policies(d)

st.caption('Sumber data 2025 · satu data komdigi  · BPS Statistik Kesejahteraan.')

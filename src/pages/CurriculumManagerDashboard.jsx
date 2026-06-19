import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'

export default function CurriculumManagerDashboard() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('list')
  const tabs = [
    ['list',    '🎓 หลักสูตรทั้งหมด'],
    ['detail',  '📝 จัดการเนื้อหา'],
    ['overview','📊 ภาพรวม PLO'],
  ]

  return (
    <div style={{ minHeight:'100vh', background:'#f4f2ec', fontFamily:'Sarabun,system-ui,sans-serif' }}>
      <header style={hdr}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={logo}>P</div>
          <span style={{ fontWeight:600, fontSize:15, color:'#1a1a18' }}>PLO Analytics</span>
          <span style={{ fontSize:12, padding:'2px 8px', background:'#4a6741', color:'#fff',
            borderRadius:20, marginLeft:4 }}>ผู้บริหารหลักสูตร</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ fontSize:13, color:'#888' }}>{user?.display_name || user?.name}</span>
          <button onClick={logout} style={lBtn}>ออกจากระบบ</button>
        </div>
      </header>

      <div style={{ display:'flex', maxWidth:1100, margin:'0 auto', padding:'1.5rem', gap:20 }}>
        {/* Sidebar */}
        <nav style={{ width:200, flexShrink:0 }}>
          <div style={{ background:'#fff', borderRadius:12, border:'1px solid #eae8e0', overflow:'hidden' }}>
            {tabs.map(([k,label]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{ display:'block', width:'100%', padding:'11px 16px', textAlign:'left',
                  fontSize:13, fontWeight:tab===k?500:400, background:tab===k?'#f4f2ec':'none',
                  border:'none', borderLeft:tab===k?'3px solid #4a6741':'3px solid transparent',
                  cursor:'pointer', color:tab===k?'#1a1a18':'#666' }}>
                {label}
              </button>
            ))}
          </div>
        </nav>

        {/* Content */}
        <div style={{ flex:1, minWidth:0 }}>
          {tab==='list'    && <CurriculumListTab onManage={() => setTab('detail')} />}
          {tab==='detail'  && <CurriculumDetailTab />}
          {tab==='overview'&& <PLOOverviewTab />}
        </div>
      </div>
    </div>
  )
}

// ── Tab 1: รายการหลักสูตร + สร้างใหม่ ─────────────────────────
function CurriculumListTab({ onManage }) {
  const [list, setList]       = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm]       = useState({ cud_name:'', description:'', cur_year:'', cur_id:'', is_new:true })
  const [editing, setEditing] = useState(null)
  const [msg, setMsg]         = useState('')
  const [pdfLoading, setPdfLoading] = useState(false)
  const fileRef = useRef()

  const load = () => {
    setLoading(true)
    api.get('/curriculum/manage/all').then(setList).catch(console.error).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const f = k => e => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    setMsg('')
    if (!form.cud_name || !form.cur_year) { setMsg('กรุณากรอกชื่อหลักสูตรและปี'); return }
    try {
      const body = {
        cud_name: form.cud_name,
        description: form.description,
        cur_year: Number(form.cur_year),
        ...(!form.is_new && form.cur_id ? { cur_id: Number(form.cur_id) } : {})
      }
      if (editing) {
        await api.put(`/curriculum/manage/${editing.cur_id}/${editing.cur_improve}`, {
          cud_name: form.cud_name, description: form.description,
          cur_year: Number(form.cur_year), is_active: true
        })
        setMsg('แก้ไขสำเร็จ'); setEditing(null)
      } else {
        await api.post('/curriculum/manage', body)
        setMsg('สร้างหลักสูตรสำเร็จ')
      }
      setForm({ cud_name:'', description:'', cur_year:'', cur_id:'', is_new:true })
      load()
    } catch (e) { setMsg(e.message) }
  }

  const deactivate = async (cur_id, cur_improve) => {
    if (!window.confirm('ปิดใช้งานหลักสูตรนี้?')) return
    try {
      await api.patch !== undefined
        ? await fetch(`/api/curriculum/manage/${cur_id}/${cur_improve}/deactivate`, {
            method:'PATCH', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
          })
        : await api.put(`/curriculum/manage/${cur_id}/${cur_improve}`, { is_active:false })
      load()
    } catch (e) { alert(e.message) }
  }

  const deleteCur = async (cur_id, cur_improve) => {
    if (!window.confirm('ลบหลักสูตรนี้ถาวร? (ทำได้เฉพาะหลักสูตรที่ยังไม่มีนักศึกษา)')) return
    try {
      await fetch(`/api/curriculum/manage/${cur_id}/${cur_improve}`, {
        method:'DELETE', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
      }).then(r => r.json()).then(d => { if (d.error) throw new Error(d.error) })
      setMsg('ลบสำเร็จ'); load()
    } catch (e) { setMsg(e.message) }
  }

  // PDF อัปโหลดแล้วเติมฟอร์มอัตโนมัติ
  const parsePDF = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return
    setPdfLoading(true); setMsg('')
    try {
      const fd = new FormData()
      fd.append('pdf', file)
      const res = await fetch('/api/curriculum/manage/parse-pdf', {
        method:'POST',
        headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` },
        body: fd
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Parse failed')
      const { cud_name, description, cur_year } = data.data
      setForm(f => ({ ...f,
        cud_name: cud_name || f.cud_name,
        description: description || f.description,
        cur_year: cur_year || f.cur_year
      }))
      setMsg(`✓ อ่าน PDF สำเร็จ — ตรวจสอบข้อมูลด้านล่างก่อนบันทึก\n(มี PLO ${data.data.plos?.length||0} ข้อ, วิชา ${data.data.courses?.length||0} รายการ — สามารถนำเข้าได้ในแท็บ "จัดการเนื้อหา")`)
      // เก็บ parsed data ไว้ใน localStorage สำหรับนำเข้าในแท็บ detail
      localStorage.setItem('pdfParsed', JSON.stringify(data.data))
      if (fileRef.current) fileRef.current.value = ''
    } catch (e) { setMsg('เกิดข้อผิดพลาด: ' + e.message) }
    setPdfLoading(false)
  }

  if (loading) return <Spin/>

  return (
    <div>
      <Card title={editing ? 'แก้ไขหลักสูตร' : 'สร้างหลักสูตรใหม่'}>
        {msg && <MsgBox msg={msg} />}

        {/* PDF Upload */}
        <div style={{ background:'#f0ede8', borderRadius:8, padding:'12px 14px', marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:500, marginBottom:8, color:'#1a1a18' }}>
            📄 อัปโหลด มคอ.2 (PDF) เพื่อเติมข้อมูลอัตโนมัติ
          </div>
          <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
            <input type="file" ref={fileRef} accept=".pdf"
              style={{ fontSize:13, flex:1, minWidth:200 }} />
            <button onClick={parsePDF} disabled={pdfLoading}
              style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741',
                padding:'8px 16px', opacity:pdfLoading?.6:1, whiteSpace:'nowrap' }}>
              {pdfLoading ? '⏳ กำลังอ่าน…' : '🔍 อ่าน PDF'}
            </button>
          </div>
          <p style={{ fontSize:11, color:'#999', margin:'6px 0 0' }}>
            ระบบจะอ่านชื่อหลักสูตร PLO และรายวิชาออกมาให้อัตโนมัติ
          </p>
        </div>

        {!editing && (
          <div style={{ marginBottom:12 }}>
            <label style={lbl}>ประเภท</label>
            <div style={{ display:'flex', gap:8 }}>
              {[['true','หลักสูตรใหม่'],['false','ปรับปรุงจากหลักสูตรเดิม']].map(([v,l]) => (
                <button key={v} onClick={() => setForm({...form, is_new: v==='true'})}
                  style={{ flex:1, padding:'8px', fontSize:12, borderRadius:8, cursor:'pointer',
                    border:'1px solid', background: String(form.is_new)===v?'#1a1a18':'#fff',
                    color: String(form.is_new)===v?'#fff':'#555',
                    borderColor: String(form.is_new)===v?'#1a1a18':'#e0ddd6' }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {!editing && !form.is_new && (
            <div style={{ gridColumn:'1/-1' }}>
              <label style={lbl}>หลักสูตรเดิมที่ต้องการปรับปรุง</label>
              <select style={sel2} value={form.cur_id} onChange={f('cur_id')}>
                <option value="">-- เลือก --</option>
                {[...new Map(list.map(x => [x.cur_id, x])).values()].map(x => (
                  <option key={x.cur_id} value={x.cur_id}>{x.cur_name}</option>
                ))}
              </select>
            </div>
          )}
          <div style={{ gridColumn:'1/-1' }}>
            <label style={lbl}>ชื่อหลักสูตร / รุ่น <span style={{ color:'#e04' }}>*</span></label>
            <input style={sel2} value={form.cud_name} onChange={f('cud_name')}
              placeholder="เช่น CS-68 (ปรับปรุง พ.ศ.2568)"/>
          </div>
          <div>
            <label style={lbl}>ปีที่ประกาศใช้ (พ.ศ.) <span style={{ color:'#e04' }}>*</span></label>
            <input style={sel2} type="number" value={form.cur_year} onChange={f('cur_year')}
              placeholder="2568"/>
          </div>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={lbl}>ชื่อเต็ม / คำอธิบาย</label>
            <input style={sel2} value={form.description} onChange={f('description')}
              placeholder="เช่น วิทยาศาสตรบัณฑิต สาขาวิชาวิทยาการคอมพิวเตอร์"/>
          </div>
        </div>

        <div style={{ display:'flex', gap:8, marginTop:16 }}>
          <button onClick={save} style={{ ...aBtn, padding:'9px 20px', fontSize:14,
            background:'#4a6741', borderColor:'#4a6741' }}>
            {editing ? 'บันทึกการแก้ไข' : 'สร้างหลักสูตร'}
          </button>
          {editing && (
            <button onClick={() => { setEditing(null); setForm({cud_name:'',description:'',cur_year:'',cur_id:'',is_new:true}) }}
              style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6', padding:'9px 20px' }}>
              ยกเลิก
            </button>
          )}
        </div>
      </Card>

      <Card title="รายการหลักสูตรทั้งหมด">
        <table style={tbl}>
          <thead>
            <tr>{['หลักสูตร','ปี','PLO','วิชา','สถานะ',''].map(h => <th key={h} style={th}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {list.map(c => (
              <tr key={`${c.cur_id}-${c.cur_improve}`} style={{ borderBottom:'1px solid #f0ede4' }}>
                <td style={td}>
                  <div style={{ fontWeight:500 }}>{c.cud_name}</div>
                  <div style={{ fontSize:11, color:'#aaa' }}>{c.description}</div>
                </td>
                <td style={td}>{c.cur_year}</td>
                <td style={td}>{c.plo_count}</td>
                <td style={td}>{c.course_count}</td>
                <td style={td}>
                  <span style={{ fontSize:12, padding:'2px 8px', borderRadius:20,
                    background:c.is_active?'#e6f4e8':'#fdecea',
                    color:c.is_active?'#2a7d4f':'#b71c1c' }}>
                    {c.is_active ? '✓ ใช้งาน' : 'ปิดใช้งาน'}
                  </span>
                </td>
                <td style={td}>
                  <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
                    <button onClick={() => {
                      setEditing({ cur_id:c.cur_id, cur_improve:c.cur_improve })
                      setForm({ cud_name:c.cud_name, description:c.description||'',
                        cur_year:c.cur_year, cur_id:c.cur_id, is_new:false })
                    }} style={smBtn}>แก้ไข</button>
                    {c.is_active && (
                      <button onClick={() => deactivate(c.cur_id, c.cur_improve)}
                        style={{ ...smBtn, background:'#fff4e0', color:'#8a5c00', borderColor:'#f0d080' }}>
                        ปิด
                      </button>
                    )}
                    <button onClick={() => deleteCur(c.cur_id, c.cur_improve)}
                      style={{ ...smBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>
                      ลบ
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

// ── Tab 2: จัดการเนื้อหา (PLO + วิชา) ─────────────────────────
function CurriculumDetailTab() {
  const [curricula, setCurricula] = useState([])
  const [selCur, setSelCur]       = useState(null)
  const [plos, setPlos]           = useState([])
  const [courses, setCourses]     = useState([])
  const [section, setSection]     = useState('plo') // 'plo' | 'courses'
  const [msg, setMsg]             = useState('')
  const [pdfSuggestion, setPdfSuggestion] = useState(null)

  // PLO form
  const [ploForm, setPloForm]   = useState({ plo_id:'', plo_detail:'', target_pct:60 })
  const [editPlo, setEditPlo]   = useState(null)
  // Course form
  const [cForm, setCForm]       = useState({ course_id:'', course_name:'', credits:3, year_level:'', semester_no:'' })
  const [editCourse, setEditCourse] = useState(null)

  useEffect(() => {
    api.get('/curriculum/manage/all').then(setCurricula).catch(console.error)
    // ดึง PDF suggestion ถ้ามี
    const saved = localStorage.getItem('pdfParsed')
    if (saved) { try { setPdfSuggestion(JSON.parse(saved)) } catch {} }
  }, [])

  const selectCur = async cur => {
    setSelCur(cur); setMsg('')
    const [pl, co] = await Promise.all([
      api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/plo`),
      api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/courses`)
    ])
    setPlos(pl); setCourses(co)
  }

  const savePlo = async () => {
    if (!ploForm.plo_id || !ploForm.plo_detail) { setMsg('กรอก PLO ID และรายละเอียด'); return }
    try {
      if (editPlo) {
        await api.put(`/curriculum/manage/plo/${editPlo}`, {
          plo_detail: ploForm.plo_detail, target_pct: Number(ploForm.target_pct)
        })
        setMsg('แก้ไข PLO สำเร็จ'); setEditPlo(null)
      } else {
        await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`, {
          plo_id: Number(ploForm.plo_id), plo_detail: ploForm.plo_detail,
          target_pct: Number(ploForm.target_pct)
        })
        setMsg('เพิ่ม PLO สำเร็จ')
      }
      setPloForm({ plo_id:'', plo_detail:'', target_pct:60 })
      const pl = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`)
      setPlos(pl)
    } catch (e) { setMsg(e.message) }
  }

  const deletePlo = async pid => {
    if (!window.confirm('ลบ PLO นี้?')) return
    try {
      await fetch(`/api/curriculum/manage/plo/${pid}`, {
        method:'DELETE', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
      })
      const pl = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`)
      setPlos(pl); setMsg('ลบ PLO สำเร็จ')
    } catch (e) { setMsg(e.message) }
  }

  const saveCourse = async () => {
    if (!cForm.course_id || !cForm.course_name) { setMsg('กรอก รหัสวิชา และ ชื่อวิชา'); return }
    try {
      if (editCourse) {
        await api.put(`/curriculum/manage/courses/${editCourse}`, {
          course_name: cForm.course_name, credits: Number(cForm.credits),
          year_level: cForm.year_level ? Number(cForm.year_level) : null,
          semester_no: cForm.semester_no ? Number(cForm.semester_no) : null
        })
        setMsg('แก้ไขวิชาสำเร็จ'); setEditCourse(null)
      } else {
        await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`, {
          ...cForm, credits: Number(cForm.credits),
          year_level: cForm.year_level ? Number(cForm.year_level) : null,
          semester_no: cForm.semester_no ? Number(cForm.semester_no) : null
        })
        setMsg('เพิ่มวิชาสำเร็จ')
      }
      setCForm({ course_id:'', course_name:'', credits:3, year_level:'', semester_no:'' })
      const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
      setCourses(co)
    } catch (e) { setMsg(e.message) }
  }

  const deleteCourse = async course_id => {
    if (!window.confirm('ลบวิชานี้?')) return
    try {
      await fetch(`/api/curriculum/manage/courses/${course_id}`, {
        method:'DELETE', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
      })
      const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
      setCourses(co); setMsg('ลบวิชาสำเร็จ')
    } catch (e) { setMsg(e.message) }
  }

  // Import จาก PDF suggestion
  const importFromPdf = async (type) => {
    if (!pdfSuggestion || !selCur) return
    setMsg('')
    try {
      if (type === 'plo') {
        let count = 0
        for (const p of (pdfSuggestion.plos || [])) {
          await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`, {
            plo_id: p.plo_id, plo_detail: p.plo_detail, target_pct: p.target_pct || 60
          }).catch(() => {})
          count++
        }
        setMsg(`นำเข้า ${count} PLO สำเร็จ`)
        const pl = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`)
        setPlos(pl)
      } else {
        let count = 0
        for (const c of (pdfSuggestion.courses || [])) {
          await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`, {
            course_id: c.course_id, course_name: c.course_name,
            credits: c.credits || 3, year_level: c.year_level || null, semester_no: c.semester_no || null
          }).catch(() => {})
          count++
        }
        setMsg(`นำเข้า ${count} วิชาสำเร็จ`)
        const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
        setCourses(co)
      }
    } catch (e) { setMsg(e.message) }
  }

  const pf = k => e => setPloForm({...ploForm, [k]: e.target.value})
  const cf = k => e => setCForm({...cForm, [k]: e.target.value})

  return (
    <div>
      {/* เลือกหลักสูตร */}
      <Card title="เลือกหลักสูตรที่ต้องการจัดการ">
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {curricula.filter(c => c.is_active).map(c => (
            <button key={`${c.cur_id}-${c.cur_improve}`}
              onClick={() => selectCur(c)}
              style={{ padding:'8px 14px', fontSize:13, borderRadius:8, cursor:'pointer',
                border:'1px solid', textAlign:'left',
                background: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#fff',
                color:       selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#fff':'#333',
                borderColor: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#e0ddd6' }}>
              <div style={{ fontWeight:500 }}>{c.cud_name}</div>
              <div style={{ fontSize:11, opacity:.7 }}>พ.ศ.{c.cur_year}</div>
            </button>
          ))}
        </div>
      </Card>

      {selCur && (
        <>
          {/* PDF suggestion banner */}
          {pdfSuggestion && (
            <div style={{ background:'#f0f7ef', border:'1px solid #a8d5b0', borderRadius:8,
              padding:'12px 16px', marginBottom:12, display:'flex', justifyContent:'space-between',
              alignItems:'center', flexWrap:'wrap', gap:8 }}>
              <div style={{ fontSize:13, color:'#2a6b35' }}>
                📄 พบข้อมูลจาก PDF: <strong>{pdfSuggestion.plos?.length||0} PLO</strong> และ <strong>{pdfSuggestion.courses?.length||0} วิชา</strong>
              </div>
              <div style={{ display:'flex', gap:6 }}>
                <button onClick={() => importFromPdf('plo')}
                  style={{ ...smBtn, background:'#4a6741', color:'#fff', borderColor:'#4a6741' }}>
                  นำเข้า PLO
                </button>
                <button onClick={() => importFromPdf('courses')}
                  style={{ ...smBtn, background:'#4a6741', color:'#fff', borderColor:'#4a6741' }}>
                  นำเข้าวิชา
                </button>
                <button onClick={() => { localStorage.removeItem('pdfParsed'); setPdfSuggestion(null) }}
                  style={{ ...smBtn }}>
                  ✕ ปิด
                </button>
              </div>
            </div>
          )}

          {msg && <MsgBox msg={msg} onClose={() => setMsg('')}/>}

          {/* Section toggle */}
          <div style={{ display:'flex', gap:4, marginBottom:16 }}>
            {[['plo','📋 PLO'],['courses','📚 รายวิชา']].map(([k,l]) => (
              <button key={k} onClick={() => setSection(k)}
                style={{ padding:'7px 16px', fontSize:13, borderRadius:20, cursor:'pointer',
                  border:'1px solid', fontWeight:section===k?500:400,
                  background:section===k?'#1a1a18':'#fff',
                  color:section===k?'#fff':'#555',
                  borderColor:section===k?'#1a1a18':'#e0ddd6' }}>
                {l}
              </button>
            ))}
          </div>

          {/* PLO Section */}
          {section === 'plo' && (
            <>
              <Card title={`${editPlo ? 'แก้ไข' : 'เพิ่ม'} PLO — ${selCur.cud_name}`}>
                <div style={{ display:'grid', gridTemplateColumns:'80px 1fr 100px', gap:10, alignItems:'end' }}>
                  <div>
                    <label style={lbl}>ลำดับ PLO</label>
                    <input style={sel2} type="number" min="1" value={ploForm.plo_id} onChange={pf('plo_id')}
                      placeholder="1" disabled={!!editPlo}/>
                  </div>
                  <div>
                    <label style={lbl}>รายละเอียด PLO</label>
                    <input style={sel2} value={ploForm.plo_detail} onChange={pf('plo_detail')}
                      placeholder="มีความรู้และทักษะ…"/>
                  </div>
                  <div>
                    <label style={lbl}>เกณฑ์ผ่าน %</label>
                    <input style={sel2} type="number" min="0" max="100" value={ploForm.target_pct} onChange={pf('target_pct')}/>
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, marginTop:12 }}>
                  <button onClick={savePlo}
                    style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741', padding:'8px 18px' }}>
                    {editPlo ? 'บันทึก' : 'เพิ่ม PLO'}
                  </button>
                  {editPlo && (
                    <button onClick={() => { setEditPlo(null); setPloForm({plo_id:'',plo_detail:'',target_pct:60}) }}
                      style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6' }}>
                      ยกเลิก
                    </button>
                  )}
                </div>
              </Card>
              <Card title={`PLO ทั้งหมด (${plos.length} ข้อ)`}>
                {plos.length === 0
                  ? <p style={muted}>ยังไม่มี PLO</p>
                  : plos.map(p => (
                      <div key={p.pid} style={{ display:'flex', alignItems:'flex-start', gap:10,
                        padding:'10px 0', borderBottom:'1px solid #f0ede4' }}>
                        <div style={{ width:28, height:28, borderRadius:6, background:'#4a6741',
                          color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
                          fontSize:12, fontWeight:600, flexShrink:0 }}>
                          {p.plo_id}
                        </div>
                        <div style={{ flex:1 }}>
                          <p style={{ margin:0, fontSize:13, color:'#1a1a18' }}>{p.plo_detail}</p>
                          <span style={{ fontSize:11, color:'#888' }}>เกณฑ์ผ่าน {p.target_pct}%</span>
                        </div>
                        <div style={{ display:'flex', gap:4 }}>
                          <button onClick={() => {
                            setEditPlo(p.pid)
                            setPloForm({ plo_id:p.plo_id, plo_detail:p.plo_detail, target_pct:p.target_pct })
                          }} style={smBtn}>แก้ไข</button>
                          <button onClick={() => deletePlo(p.pid)}
                            style={{ ...smBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>
                            ลบ
                          </button>
                        </div>
                      </div>
                    ))}
              </Card>
            </>
          )}

          {/* Courses Section */}
          {section === 'courses' && (
            <>
              <Card title={`${editCourse ? 'แก้ไข' : 'เพิ่ม'} วิชา — ${selCur.cud_name}`}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                  <div>
                    <label style={lbl}>รหัสวิชา</label>
                    <input style={sel2} value={cForm.course_id} onChange={cf('course_id')}
                      placeholder="เช่น CS1373" disabled={!!editCourse}/>
                  </div>
                  <div>
                    <label style={lbl}>หน่วยกิต</label>
                    <input style={sel2} type="number" min="1" max="9" value={cForm.credits} onChange={cf('credits')}/>
                  </div>
                  <div style={{ gridColumn:'1/-1' }}>
                    <label style={lbl}>ชื่อวิชา</label>
                    <input style={sel2} value={cForm.course_name} onChange={cf('course_name')}
                      placeholder="เช่น ทักษะการเขียนโปรแกรมคอมพิวเตอร์"/>
                  </div>
                  <div>
                    <label style={lbl}>ชั้นปีที่ควรเรียน</label>
                    <select style={sel2} value={cForm.year_level} onChange={cf('year_level')}>
                      <option value="">-- ไม่กำหนด --</option>
                      {[1,2,3,4].map(y => <option key={y} value={y}>ปีที่ {y}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={lbl}>ภาคการศึกษา</label>
                    <select style={sel2} value={cForm.semester_no} onChange={cf('semester_no')}>
                      <option value="">-- ไม่กำหนด --</option>
                      <option value="1">ภาคที่ 1</option>
                      <option value="2">ภาคที่ 2</option>
                    </select>
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, marginTop:12 }}>
                  <button onClick={saveCourse}
                    style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741', padding:'8px 18px' }}>
                    {editCourse ? 'บันทึก' : 'เพิ่มวิชา'}
                  </button>
                  {editCourse && (
                    <button onClick={() => { setEditCourse(null); setCForm({course_id:'',course_name:'',credits:3,year_level:'',semester_no:''}) }}
                      style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6' }}>
                      ยกเลิก
                    </button>
                  )}
                </div>
              </Card>

              <Card title={`วิชาทั้งหมด (${courses.length} วิชา)`}>
                {/* แสดงแยกปี/เทอม */}
                {[1,2,3,4,'เลือก'].map(y => {
                  const yearCourses = courses.filter(c => (c.year_level ?? 'เลือก') === y)
                  if (!yearCourses.length) return null
                  return (
                    <div key={y} style={{ marginBottom:16 }}>
                      <div style={{ fontSize:13, fontWeight:500, color:'#1a1a18',
                        marginBottom:6, paddingBottom:4, borderBottom:'1px solid #eae8e0' }}>
                        {y === 'เลือก' ? '📚 วิชาเลือก / ไม่กำหนดปี' : `ชั้นปีที่ ${y}`}
                      </div>
                      {[1,2,null].map(sem => {
                        const semCourses = yearCourses.filter(c => (c.semester_no ?? null) === sem)
                        if (!semCourses.length) return null
                        return (
                          <div key={sem ?? 'x'} style={{ marginBottom:10 }}>
                            <div style={{ fontSize:12, color:'#888', marginBottom:4 }}>
                              {sem ? `ภาคการศึกษาที่ ${sem}` : 'ไม่กำหนดภาค'}
                            </div>
                            {semCourses.map(c => (
                              <div key={c.course_id} style={{ display:'flex', alignItems:'center',
                                gap:8, padding:'6px 0', borderBottom:'1px solid #f8f6f0' }}>
                                <span style={{ fontSize:12, fontWeight:500, minWidth:70 }}>{c.course_id}</span>
                                <span style={{ fontSize:12, flex:1 }}>{c.course_name}</span>
                                <span style={{ fontSize:11, color:'#aaa' }}>{c.credits} หน่วยกิต</span>
                                <span style={{ fontSize:11, color:'#bbb' }}>{c.clo_count||0} CLO</span>
                                <button onClick={() => {
                                  setEditCourse(c.course_id)
                                  setCForm({ course_id:c.course_id, course_name:c.course_name,
                                    credits:c.credits, year_level:c.year_level||'', semester_no:c.semester_no||'' })
                                }} style={smBtn}>แก้ไข</button>
                                <button onClick={() => deleteCourse(c.course_id)}
                                  style={{ ...smBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>
                                  ลบ
                                </button>
                              </div>
                            ))}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
                {courses.length === 0 && <p style={muted}>ยังไม่มีวิชา</p>}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}

// ── Tab 3: ภาพรวม PLO ─────────────────────────────────────────
function PLOOverviewTab() {
  const [curricula, setCurricula]   = useState([])
  const [selCur, setSelCur]         = useState('')
  const [students, setStudents]     = useState([])
  const [loading, setLoading]       = useState(false)

  useEffect(() => { api.get('/curriculum').then(setCurricula) }, [])

  const load = async val => {
    setSelCur(val)
    if (!val) return
    const [ci, cm] = val.split('-')
    setLoading(true)
    const r = await api.get(`/curriculum/manage/plo-overview?cur_id=${ci}&cur_improve=${cm}`)
    setStudents(r)
    setLoading(false)
  }

  return (
    <div>
      <Card title="ภาพรวม PLO ของนักศึกษาในหลักสูตร">
        <div style={{ marginBottom:16 }}>
          <label style={lbl}>เลือกหลักสูตร</label>
          <select style={{ ...sel2, maxWidth:400 }} value={selCur} onChange={e => load(e.target.value)}>
            <option value="">-- เลือก --</option>
            {curricula.map(c => (
              <option key={`${c.cur_id}-${c.cur_improve}`} value={`${c.cur_id}-${c.cur_improve}`}>
                {c.cud_name}
              </option>
            ))}
          </select>
        </div>

        {loading && <Spin/>}
        {!loading && students.length > 0 && (
          <table style={tbl}>
            <thead>
              <tr>{['รหัส','ชื่อ','ปีเข้า','PLO ที่ผ่าน','ทั้งหมด','ความสมบูรณ์',''].map(h => (
                <th key={h} style={th}>{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {students.map(s => {
                const pct = parseFloat(s.completeness_pct) || 0
                return (
                  <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
                    <td style={td}>{s.stid}</td>
                    <td style={td}>{s.st_name}</td>
                    <td style={td}>{s.intake_year}</td>
                    <td style={td}>{s.passed_plo}</td>
                    <td style={td}>{s.total_plo}</td>
                    <td style={td}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <div style={{ width:100, height:6, background:'#eae8e0', borderRadius:4, overflow:'hidden' }}>
                          <div style={{ height:'100%', width:`${pct}%`, borderRadius:4,
                            background:pct>=80?'#2a7d4f':pct>=50?'#e8a020':'#d44' }}/>
                        </div>
                        <span style={{ fontSize:12, fontWeight:500,
                          color:pct>=80?'#2a7d4f':pct>=50?'#b07d1a':'#b71c1c' }}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td style={td}>
                      {pct===100
                        ? <span style={{ fontSize:11,padding:'2px 8px',borderRadius:20,background:'#e6f4e8',color:'#2a6b35' }}>🎓 ครบ</span>
                        : pct>=75
                        ? <span style={{ fontSize:11,padding:'2px 8px',borderRadius:20,background:'#fff4e0',color:'#8a5c00' }}>📈 ใกล้ครบ</span>
                        : <span style={{ fontSize:11,padding:'2px 8px',borderRadius:20,background:'#fdecea',color:'#b71c1c' }}>📚 กำลังพัฒนา</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {!loading && students.length === 0 && selCur && (
          <p style={muted}>ไม่พบข้อมูลนักศึกษา</p>
        )}
      </Card>
    </div>
  )
}

// ── Shared ─────────────────────────────────────────────────────
function Card({ title, children }) {
  return (
    <div style={{ background:'#fff', borderRadius:12, padding:'1.25rem',
      marginBottom:16, border:'1px solid #eae8e0' }}>
      <h3 style={{ margin:'0 0 16px', fontSize:15, fontWeight:500 }}>{title}</h3>
      {children}
    </div>
  )
}
function MsgBox({ msg, onClose }) {
  const ok = msg.includes('สำเร็จ') || msg.startsWith('✓')
  return (
    <div style={{ padding:'10px 12px', borderRadius:8, fontSize:13, marginBottom:12,
      background:ok?'#e6f4e8':'#fdecea', color:ok?'#2a6b35':'#b71c1c',
      display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
      <span style={{ whiteSpace:'pre-line' }}>{msg}</span>
      {onClose && <button onClick={onClose}
        style={{ background:'none', border:'none', cursor:'pointer', fontSize:14, color:'inherit' }}>✕</button>}
    </div>
  )
}
function Spin() { return <div style={{ padding:'2rem', textAlign:'center', color:'#aaa' }}>กำลังโหลด…</div> }

const hdr = { background:'#fff', borderBottom:'1px solid #eae8e0', padding:'0 2rem', height:56,
  display:'flex', alignItems:'center', justifyContent:'space-between', position:'sticky', top:0, zIndex:10 }
const logo = { width:30, height:30, background:'#4a6741', borderRadius:6, display:'flex',
  alignItems:'center', justifyContent:'center', color:'#fff', fontSize:14, fontWeight:700 }
const lBtn  = { fontSize:12, padding:'6px 12px', borderRadius:6, border:'1px solid #e0ddd6', background:'none', cursor:'pointer', color:'#666' }
const tbl   = { width:'100%', borderCollapse:'collapse', fontSize:13 }
const th    = { textAlign:'left', padding:'8px 10px', fontSize:12, color:'#888', borderBottom:'1px solid #eae8e0', fontWeight:500, whiteSpace:'nowrap' }
const td    = { padding:'9px 10px', verticalAlign:'middle', color:'#1a1a18' }
const aBtn  = { padding:'5px 12px', fontSize:12, borderRadius:6, background:'#1a1a18', color:'#fff', border:'1px solid #1a1a18', cursor:'pointer' }
const smBtn = { padding:'4px 10px', fontSize:11, borderRadius:6, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6', cursor:'pointer' }
const sel2  = { width:'100%', padding:'8px 10px', fontSize:13, border:'1px solid #e0ddd6', borderRadius:8, background:'#fafaf8', outline:'none', boxSizing:'border-box' }
const lbl   = { display:'block', fontSize:12, color:'#666', marginBottom:4 }
const muted = { fontSize:13, color:'#aaa', padding:'8px 0' }

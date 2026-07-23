import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'

export default function AcademicAffairsDashboard() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('list')
  const tabs = [
    ['list',    '🎓 หลักสูตรทั้งหมด'],
    ['courses', '📋 ดูข้อมูลในหลักสูตร'],
  ]
  return (
    <div style={{ minHeight:'100vh', background:'#f4f2ec', fontFamily:'Sarabun,system-ui,sans-serif' }}>
      <header style={hdr}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={logo}>ส</div>
          <span style={{ fontWeight:600, fontSize:15, color:'#1a1a18' }}>PLO Analytics</span>
          <span style={{ fontSize:12, padding:'2px 8px', background:'#5a4281', color:'#fff',
            borderRadius:20, marginLeft:4 }}>สำนักพัฒนาวิชาการ</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ fontSize:13, color:'#888' }}>{user?.name || user?.display_name}</span>
          <button onClick={logout} style={lBtn}>ออกจากระบบ</button>
        </div>
      </header>

      <div style={{ display:'flex', maxWidth:1100, margin:'0 auto', padding:'1.5rem', gap:20 }}>
        <nav style={{ width:200, flexShrink:0 }}>
          <div style={{ background:'#fff', borderRadius:12, border:'1px solid #eae8e0', overflow:'hidden' }}>
            {tabs.map(([k,label]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{ display:'block', width:'100%', padding:'11px 16px', textAlign:'left',
                  fontSize:13, fontWeight:tab===k?500:400, background:tab===k?'#f4f2ec':'none',
                  border:'none', borderLeft:tab===k?'3px solid #5a4281':'3px solid transparent',
                  cursor:'pointer', color:tab===k?'#1a1a18':'#666' }}>
                {label}
              </button>
            ))}
          </div>
        </nav>
        <div style={{ flex:1, minWidth:0 }}>
          {tab==='list'    && <CurriculumListTab />}
          {tab==='courses' && <CoursesViewTab />}
        </div>
      </div>
    </div>
  )
}

// ── Tab 1: รายการหลักสูตร + สร้างใหม่ ─────────────────────────
function CurriculumListTab() {
  const [list, setList]       = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm]       = useState({ cud_name:'', description:'', cur_year:'' })
  const [editing, setEditing] = useState(null)
  const [msg, setMsg]         = useState('')

  const load = () => {
    setLoading(true)
    api.get('/curriculum/manage/all').then(setList).catch(console.error).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const f = k => e => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    if (!form.cud_name || !form.cur_year) { setMsg('กรุณากรอกชื่อหลักสูตรและปี'); return }
    try {
      if (editing) {
        await api.put(`/curriculum/manage/${editing.cur_id}/${editing.cur_improve}`,
          { cud_name: form.cud_name, description: form.description, cur_year: Number(form.cur_year), is_active: true })
        setMsg('แก้ไขสำเร็จ'); setEditing(null)
      } else {
        await api.post('/curriculum/manage', { cud_name: form.cud_name, description: form.description, cur_year: Number(form.cur_year) })
        setMsg('สร้างหลักสูตรสำเร็จ')
      }
      setForm({ cud_name:'', description:'', cur_year:'' }); load()
    } catch (e) { setMsg(e.message) }
  }

  const deactivate = async (cur_id, cur_improve) => {
    if (!window.confirm('ปิดใช้งานหลักสูตรนี้?')) return
    await fetch(`/api/curriculum/manage/${cur_id}/${cur_improve}/deactivate`, {
      method:'PATCH', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
    })
    load()
  }

  const deleteCur = async (cur_id, cur_improve) => {
    if (!window.confirm('ลบหลักสูตรนี้ถาวร?')) return
    try {
      const res = await fetch(`/api/curriculum/manage/${cur_id}/${cur_improve}`, {
        method:'DELETE', headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` }
      })
      const r = await res.json()
      if (!res.ok || r.error) throw new Error(r.error || `HTTP ${res.status}`)
      setMsg('ลบสำเร็จ'); load()
    } catch (e) { setMsg(e.message) }
  }

  const onKey = e => { if (e.key === 'Enter') save() }

  if (loading) return <Spin/>
  return (
    <div>
      <Card title={editing ? 'แก้ไขหลักสูตร' : 'สร้างหลักสูตรใหม่'}>
        {msg && <MsgBox msg={msg} onClose={() => setMsg('')}/>}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={lbl}>ชื่อหลักสูตร / รุ่น <span style={{ color:'#e04' }}>*</span></label>
            <input style={sel2} value={form.cud_name} onChange={f('cud_name')} onKeyDown={onKey}
              placeholder="เช่น CS-68 (ปรับปรุง พ.ศ.2568)"/>
          </div>
          <div>
            <label style={lbl}>ปีที่ประกาศใช้ (พ.ศ.) <span style={{ color:'#e04' }}>*</span></label>
            <input style={sel2} type="number" value={form.cur_year} onChange={f('cur_year')} onKeyDown={onKey}
              placeholder="2568"/>
          </div>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={lbl}>ชื่อเต็ม / คำอธิบาย</label>
            <input style={sel2} value={form.description} onChange={f('description')} onKeyDown={onKey}
              placeholder="เช่น วิทยาศาสตรบัณฑิต สาขาวิชาวิทยาการคอมพิวเตอร์"/>
          </div>
        </div>

        <div style={{ display:'flex', gap:8, marginTop:16 }}>
          <button onClick={save} style={{ ...aBtn, padding:'9px 20px', fontSize:14,
            background:'#5a4281', borderColor:'#5a4281' }}>
            {editing ? 'บันทึก' : 'สร้างหลักสูตร'}
          </button>
          {editing && (
            <button onClick={() => { setEditing(null); setForm({cud_name:'',description:'',cur_year:''}) }}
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
                <td style={td}><div style={{ fontWeight:500 }}>{c.cud_name}</div>
                  <div style={{ fontSize:11, color:'#aaa' }}>{c.description}</div></td>
                <td style={td}>{c.cur_year}</td>
                <td style={td}>{c.plo_count}</td>
                <td style={td}>{c.course_count}</td>
                <td style={td}>
                  <span style={{ fontSize:12, padding:'2px 8px', borderRadius:20,
                    background:c.is_active?'#e6f4e8':'#fdecea', color:c.is_active?'#2a7d4f':'#b71c1c' }}>
                    {c.is_active ? '✓ ใช้งาน' : 'ปิดใช้งาน'}
                  </span>
                </td>
                <td style={td}>
                  <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
                    <button onClick={() => {
                      setEditing({ cur_id:c.cur_id, cur_improve:c.cur_improve })
                      setForm({ cud_name:c.cud_name, description:c.description||'', cur_year:c.cur_year })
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

// ── Tab 2: ดูข้อมูลในหลักสูตร (read-only) ────────────────────
function CoursesViewTab() {
  const [curricula, setCurricula] = useState([])
  const [selCur, setSelCur]       = useState(null)
  const [courses, setCourses]     = useState([])
  const [plos, setPlos]           = useState([])
  const [ploMap, setPloMap]       = useState({})
  const [loading, setLoading]     = useState(false)

  useEffect(() => {
    api.get('/curriculum/manage/all').then(setCurricula).catch(console.error)
  }, [])

  const loadCur = async cur => {
    setSelCur(cur); setLoading(true)
    try {
      const [cs, pl] = await Promise.all([
        api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/courses`),
        api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/plo`),
      ])
      setCourses(cs); setPlos(pl)
      const map = {}
      await Promise.all(cs.map(async c => {
        try { map[c.course_id] = await api.get(`/curriculum/manage/courses/${c.course_id}/plo`) }
        catch { map[c.course_id] = [] }
      }))
      setPloMap(map)
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  const byYear = [1,2,3,4,'เลือก'].map(y => ({
    y, items: courses.filter(c => (c.year_level ?? 'เลือก') === y)
  })).filter(g => g.items.length)

  return (
    <div>
      <Card title="เลือกหลักสูตร">
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {curricula.map(c => (
            <button key={`${c.cur_id}-${c.cur_improve}`} onClick={() => loadCur(c)}
              style={{ padding:'8px 14px', fontSize:13, borderRadius:8, cursor:'pointer',
                border:'1px solid', textAlign:'left',
                background: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#5a4281':'#fff',
                color:       selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#fff':'#333',
                borderColor: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#5a4281':'#e0ddd6' }}>
              <div style={{ fontWeight:500 }}>{c.cud_name}</div>
              <div style={{ fontSize:11, opacity:.7 }}>
                {c.is_active ? '✓ ใช้งาน' : 'ปิด'} · {c.course_count} วิชา · PLO {c.plo_count} ข้อ
              </div>
            </button>
          ))}
        </div>
      </Card>

      {selCur && loading && <Spin/>}

      {selCur && !loading && (
        <>
          <Card title={`PLO ของ ${selCur.cud_name} (${plos.length} ข้อ)`}>
            {plos.length === 0
              ? <p style={muted}>ยังไม่มี PLO</p>
              : (
                <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                  {plos.map(p => (
                    <div key={p.pid} style={{ display:'flex', alignItems:'flex-start', gap:10,
                      padding:'8px 10px', borderRadius:8, background:'#faf9f7', border:'1px solid #eae8e0' }}>
                      <div style={{ width:26, height:26, borderRadius:6, background:'#5a4281',
                        color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
                        fontSize:12, fontWeight:600, flexShrink:0 }}>
                        {p.plo_id}
                      </div>
                      <div style={{ flex:1 }}>
                        <p style={{ margin:0, fontSize:13 }}>{p.plo_detail}</p>
                        <span style={{ fontSize:11, color:'#888' }}>เกณฑ์ผ่าน {p.target_pct}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
          </Card>

          <Card title={`รายวิชาที่ผู้รับผิดชอบหลักสูตรเพิ่ม (${courses.length} วิชา)`}>
            {courses.length === 0
              ? <p style={muted}>ยังไม่มีวิชา</p>
              : byYear.map(({ y, items }) => (
                <div key={y} style={{ marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:500, marginBottom:8,
                    paddingBottom:4, borderBottom:'1px solid #eae8e0', color:'#5a4281' }}>
                    {y === 'เลือก' ? 'วิชาเลือก / ไม่กำหนดปี' : `ชั้นปีที่ ${y}`}
                  </div>
                  {items.map(c => {
                    const assigned = plos.filter(p => (ploMap[c.course_id]||[]).includes(p.pid))
                    return (
                      <div key={c.course_id} style={{ padding:'8px 0', borderBottom:'1px solid #f8f6f0' }}>
                        <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                          <span style={{ fontSize:12, fontWeight:600, color:'#5a4281', minWidth:72 }}>{c.course_id}</span>
                          <span style={{ fontSize:13, flex:1 }}>{c.course_name}</span>
                          <span style={{ fontSize:11, color:'#aaa' }}>{c.credits} หน่วยกิต</span>
                          {c.semester_no && <span style={{ fontSize:11, color:'#888' }}>ภาค {c.semester_no}</span>}
                          {c.teacher_name && (
                            <span style={{ fontSize:11, color:'#4a6741', background:'#f0f7ef',
                              padding:'2px 7px', borderRadius:20 }}>
                              {c.teacher_name}
                            </span>
                          )}
                        </div>
                        {assigned.length > 0 && (
                          <div style={{ display:'flex', flexWrap:'wrap', gap:4, marginTop:4, paddingLeft:80 }}>
                            {assigned.map(p => (
                              <span key={p.pid} style={{ fontSize:11, padding:'2px 8px', borderRadius:20,
                                background:'#ede9f7', color:'#5a4281', border:'1px solid #d0c4f0' }}>
                                PLO{p.plo_id}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))
            }
          </Card>
        </>
      )}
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
  const ok = msg.includes('สำเร็จ')
  return (
    <div style={{ padding:'10px 12px', borderRadius:8, fontSize:13, marginBottom:12,
      background:ok?'#e6f4e8':'#fdecea', color:ok?'#2a6b35':'#b71c1c',
      display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
      <span>{msg}</span>
      {onClose && <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:'inherit' }}>✕</button>}
    </div>
  )
}
function Spin() { return <div style={{ padding:'2rem', textAlign:'center', color:'#aaa' }}>กำลังโหลด…</div> }

const hdr   = { background:'#fff', borderBottom:'1px solid #eae8e0', padding:'0 2rem', height:56,
  display:'flex', alignItems:'center', justifyContent:'space-between', position:'sticky', top:0, zIndex:10 }
const logo  = { width:30, height:30, background:'#5a4281', borderRadius:6, display:'flex',
  alignItems:'center', justifyContent:'center', color:'#fff', fontSize:14, fontWeight:700 }
const lBtn  = { fontSize:12, padding:'6px 12px', borderRadius:6, border:'1px solid #e0ddd6', background:'none', cursor:'pointer', color:'#666' }
const tbl   = { width:'100%', borderCollapse:'collapse', fontSize:13 }
const th    = { textAlign:'left', padding:'8px 10px', fontSize:12, color:'#888', borderBottom:'1px solid #eae8e0', fontWeight:500 }
const td    = { padding:'9px 10px', verticalAlign:'middle', color:'#1a1a18' }
const aBtn  = { padding:'5px 12px', fontSize:12, borderRadius:6, background:'#1a1a18', color:'#fff', border:'1px solid #1a1a18', cursor:'pointer' }
const smBtn = { padding:'4px 10px', fontSize:11, borderRadius:6, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6', cursor:'pointer' }
const sel2  = { width:'100%', padding:'8px 10px', fontSize:13, border:'1px solid #e0ddd6', borderRadius:8, background:'#fafaf8', outline:'none', boxSizing:'border-box' }
const lbl   = { display:'block', fontSize:12, color:'#666', marginBottom:4 }
const muted = { fontSize:13, color:'#aaa', padding:'8px 0' }

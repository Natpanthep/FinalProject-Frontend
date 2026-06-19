import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'
import CLOScorePanel from '../components/CLOScorePanel'
import ImportPanel from '../components/ImportPanel'

export default function TeacherDashboard() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('components')
  const tabs = [
    ['components','📋 โครงสร้างคะแนน'],
    ['grade',     '✏️ ให้คะแนน'],
    ['students',  '👥 นักศึกษา'],
    ['import',    '📥 Import'],
  ]
  return (
    <div style={{ minHeight:'100vh', background:'#f4f2ec', fontFamily:'Sarabun,system-ui,sans-serif' }}>
      <header style={hdr}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={logo}>P</div>
          <span style={{ fontWeight:600, fontSize:15, color:'#1a1a18' }}>PLO Analytics</span>
          <span style={{ fontSize:12, padding:'2px 8px', background:'#1a1a18', color:'#fff',
            borderRadius:20, marginLeft:4 }}>อาจารย์</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ fontSize:13, color:'#888' }}>{user?.display_name}</span>
          <button onClick={logout} style={lBtn}>ออกจากระบบ</button>
        </div>
      </header>
      <div style={{ display:'flex', maxWidth:1100, margin:'0 auto', padding:'1.5rem', gap:20 }}>
        <nav style={{ width:200, flexShrink:0 }}>
          <div style={{ background:'#fff', borderRadius:12, border:'1px solid #eae8e0', overflow:'hidden' }}>
            {tabs.map(([k,l]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{ display:'block', width:'100%', padding:'11px 16px', textAlign:'left',
                  fontSize:13, fontWeight:tab===k?500:400, background:tab===k?'#f4f2ec':'none',
                  border:'none', borderLeft:tab===k?'3px solid #1a1a18':'3px solid transparent',
                  cursor:'pointer', color:tab===k?'#1a1a18':'#666' }}>
                {l}
              </button>
            ))}
          </div>
        </nav>
        <div style={{ flex:1, minWidth:0 }}>
          {tab==='components' && <ComponentsTab/>}
          {tab==='grade'      && <GradeTab/>}
          {tab==='students'   && <StudentsTab/>}
          {tab==='import'     && <ImportTab/>}
        </div>
      </div>
    </div>
  )
}

// ── Semester Picker ────────────────────────────────────────────
function SemesterPicker({ value, onChange }) {
  const [list, setList]   = useState([])
  const [custom, setCustom] = useState(false)
  useEffect(() => {
    api.get('/curriculum/teacher/semesters').then(setList).catch(() => {})
  }, [])
  return (
    <div style={{ display:'flex', gap:6, alignItems:'center' }}>
      {!custom
        ? <select style={sel2} value={value} onChange={e => onChange(e.target.value)}>
            <option value="">-- เลือกเทอม --</option>
            {list.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        : <input style={sel2} placeholder="เช่น 1/2568" value={value}
            onChange={e => onChange(e.target.value)}/>}
      <button onClick={() => setCustom(v => !v)}
        style={{ fontSize:11, padding:'6px 10px', borderRadius:6, border:'1px solid #e0ddd6',
          background:'none', cursor:'pointer', color:'#888', whiteSpace:'nowrap' }}>
        {custom ? '↩ รายการ' : '+ พิมพ์เอง'}
      </button>
    </div>
  )
}

// ── 1. Components Tab (โครงสร้างคะแนน — ต้องสร้างก่อน) ─────────
function ComponentsTab() {
  const [semester, setSemester] = useState('')
  const [courses, setCourses]   = useState([])
  const [clos, setClos]         = useState([])
  const [items, setItems]       = useState([])
  const [selCourse, setSelCourse] = useState(null)
  const [form, setForm]         = useState({
    title:'', max_score:'', clo_ids:[]
  })
  const [editing, setEditing]   = useState(null)
  const [msg, setMsg]           = useState('')

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setItems([]); setClos([])
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?semester=${encodeURIComponent(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c)
    const [cl, it] = await Promise.all([
      api.get(`/curriculum/courses/${c.course_id}/clo`),
      api.get(`/assessment/components/${c.course_id}?semester=${encodeURIComponent(semester)}`)
    ])
    setClos(cl); setItems(it)
  }
  const toggleClo = cc_id => {
    setForm(f => ({
      ...f,
      clo_ids: f.clo_ids.includes(cc_id)
        ? f.clo_ids.filter(x => x !== cc_id)
        : [...f.clo_ids, cc_id]
    }))
  }

  const save = async () => {
    if (!form.title || !form.max_score) { setMsg('กรอกชื่อและคะแนนเต็ม'); return }
    setMsg('')
    try {
      const body = {
        course_id: selCourse.course_id, semester,
        title: form.title, max_score: Number(form.max_score),
        clo_ids: form.clo_ids
      }
      if (editing) {
        await api.put(`/assessment/components/${editing}`, { title:form.title, max_score:Number(form.max_score), clo_ids:form.clo_ids })
        setMsg('แก้ไขสำเร็จ'); setEditing(null)
      } else {
        await api.post('/assessment/components', body)
        setMsg('เพิ่มสำเร็จ')
      }
      setForm({ title:'', max_score:'', clo_ids:[] })
      pickCourse(selCourse)
    } catch (e) { setMsg(e.message) }
  }
  const del = async id => {
    if (!window.confirm('ลบ component นี้?')) return
    await api.delete(`/assessment/components/${id}`)
    pickCourse(selCourse)
  }

  // คำนวณ total max
  const totalMax = items.reduce((s, it) => s + Number(it.max_score), 0)

  return (
    <div>
      <Card title="เลือกเทอมและวิชา">
        <div style={{ marginBottom:10 }}>
          <label style={lbl}>เทอม</label>
          <SemesterPicker value={semester} onChange={loadCourses}/>
        </div>
        {semester && courses.length > 0 && (
          <div>
            <label style={lbl}>วิชา</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
              {courses.map(c => (
                <button key={c.course_id} onClick={() => pickCourse(c)}
                  style={{ padding:'6px 12px', fontSize:12, borderRadius:8, cursor:'pointer',
                    border:'1px solid', background:selCourse?.course_id===c.course_id?'#1a1a18':'#fff',
                    color:selCourse?.course_id===c.course_id?'#fff':'#333',
                    borderColor:selCourse?.course_id===c.course_id?'#1a1a18':'#e0ddd6' }}>
                  {c.course_id}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {selCourse && (<>
        {/* แสดงโครงสร้างปัจจุบัน */}
        <Card title={`โครงสร้างคะแนน — ${selCourse.course_name}`}>
          {items.length > 0 ? (
            <>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:10 }}>
                {items.map(it => (
                  <div key={it.component_id}
                    style={{ padding:'6px 12px', borderRadius:8, background:'#f4f2ec',
                      border:'1px solid #e0ddd6', fontSize:13 }}>
                    <span style={{ fontWeight:500 }}>{it.title}</span>
                    <span style={{ color:'#888', marginLeft:4 }}>({it.max_score})</span>
                    {it.clos?.length > 0 && (
                      <span style={{ fontSize:11, color:'#aaa', marginLeft:4 }}>
                        → {it.clos.map(c => `CLO${c.clo_id}`).join(', ')}
                      </span>
                    )}
                  </div>
                ))}
                <div style={{ padding:'6px 12px', borderRadius:8, background:'#1a1a18',
                  color:'#fff', fontSize:13, fontWeight:500 }}>
                  รวม {totalMax}
                </div>
              </div>
              <table style={tbl}>
                <thead><tr>{['ชื่อ','คะแนน','CLO ที่ผูก',''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {items.map(it => (
                    <tr key={it.component_id} style={{ borderBottom:'1px solid #f0ede4' }}>
                      <td style={td}>{it.title}</td>
                      <td style={td}>{it.max_score}</td>
                      <td style={td}>
                        {it.clos?.length > 0
                          ? it.clos.map(c => (
                              <span key={c.cc_id} style={{ fontSize:11, padding:'1px 7px', borderRadius:20,
                                background:'#e8f0ff', color:'#334', marginRight:4 }}>
                                CLO {c.clo_id}
                              </span>
                            ))
                          : <span style={{ color:'#ccc', fontSize:11 }}>ไม่ได้ผูก CLO</span>}
                      </td>
                      <td style={td}>
                        <button onClick={() => {
                          setEditing(it.component_id)
                          setForm({ title:it.title, max_score:it.max_score,
                            clo_ids: it.clos?.map(c => c.cc_id)||[] })
                        }} style={{ ...aBtn, marginRight:4 }}>แก้ไข</button>
                        <button onClick={() => del(it.component_id)}
                          style={{ ...aBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>
                          ลบ
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : <p style={muted}>ยังไม่มีโครงสร้างคะแนน</p>}
        </Card>

        {/* Form เพิ่ม/แก้ไข */}
        <Card title={editing ? 'แก้ไขส่วนคะแนน' : 'เพิ่มส่วนคะแนน'}>
          {msg && <MsgBox msg={msg}/>}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div style={{ gridColumn:'1/-1' }}>
              <label style={lbl}>
                ชื่อส่วนคะแนน
                <span style={{ fontSize:11, color:'#aaa', fontWeight:400, marginLeft:6 }}>
                  เช่น Attendance, Quiz, Final Exam, Group Project
                </span>
              </label>
              <input style={sel2} value={form.title}
                onChange={e => setForm({...form, title:e.target.value})}
                placeholder="พิมพ์ชื่อส่วนคะแนนได้อิสระ"/>
            </div>
            <div>
              <label style={lbl}>คะแนนเต็ม</label>
              <input style={sel2} type="number" min="0" step="0.5"
                value={form.max_score}
                onChange={e => setForm({...form, max_score:e.target.value})}
                placeholder="เช่น 10, 20, 35"/>
              {form.max_score && totalMax + Number(form.max_score) - (editing
                ? (items.find(i=>i.component_id===editing)?.max_score||0) : 0) > 100 && (
                <span style={{ fontSize:11, color:'#e8a020' }}>
                  ⚠ คะแนนรวมจะเกิน 100 ({totalMax + Number(form.max_score)}คะแนน)
                </span>
              )}
            </div>
          </div>

          {/* ผูก CLO */}
          {clos.length > 0 && (
            <div style={{ marginTop:12 }}>
              <label style={lbl}>
                CLO ที่วัดโดยส่วนนี้
                <span style={{ fontSize:11, color:'#aaa', fontWeight:400, marginLeft:6 }}>
                  (เลือกได้หลายข้อ)
                </span>
              </label>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                {clos.map(c => (
                  <button key={c.cc_id} onClick={() => toggleClo(c.cc_id)}
                    style={{ padding:'5px 10px', fontSize:12, borderRadius:20, cursor:'pointer',
                      border:'1px solid',
                      background: form.clo_ids.includes(c.cc_id)?'#1a1a18':'#fff',
                      color:       form.clo_ids.includes(c.cc_id)?'#fff':'#555',
                      borderColor: form.clo_ids.includes(c.cc_id)?'#1a1a18':'#e0ddd6' }}>
                    CLO {c.clo_id}
                  </button>
                ))}
              </div>
              {form.clo_ids.length > 0 && (
                <p style={{ fontSize:12, color:'#888', marginTop:6 }}>
                  เลือก: {clos.filter(c=>form.clo_ids.includes(c.cc_id))
                    .map(c=>`CLO${c.clo_id}: ${c.clo_detail.slice(0,40)}`)
                    .join(' | ')}
                </p>
              )}
            </div>
          )}

          <div style={{ display:'flex', gap:8, marginTop:14 }}>
            <button onClick={save} style={{ ...aBtn, padding:'9px 20px', fontSize:14 }}>
              {editing ? 'บันทึก' : 'เพิ่มส่วนคะแนน'}
            </button>
            {editing && (
              <button onClick={() => { setEditing(null); setForm({title:'',max_score:'',clo_ids:[]}) }}
                style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6', padding:'9px 20px' }}>
                ยกเลิก
              </button>
            )}
          </div>
        </Card>
      </>)}
    </div>
  )
}

// ── 2. Grade Tab (ให้คะแนน — อยู่หลัง components) ────────────
function GradeTab() {
  const [semester, setSemester]   = useState('')
  const [courses, setCourses]     = useState([])
  const [selCourse, setSelCourse] = useState(null)
  const [gradeData, setGradeData] = useState(null)
  const [scores, setScores]       = useState({}) // { stid: { component_id: value } }
  const [saving, setSaving]       = useState(false)
  const [msg, setMsg]             = useState('')
  const [showOverview, setShowOverview] = useState(false)

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setGradeData(null)
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?semester=${encodeURIComponent(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c); setMsg('')
    const d = await api.get(`/assessment/scores/${c.course_id}?semester=${encodeURIComponent(semester)}`)
    setGradeData(d)
    // init scores จากข้อมูลเดิม
    const init = {}
    for (const [stid, compMap] of Object.entries(d.scores)) {
      init[stid] = { ...compMap }
    }
    setScores(init)
  }
  const setScore = (stid, comp_id, val) => {
    const max = gradeData.components.find(c => c.component_id === comp_id)?.max_score
    if (max && Number(val) > Number(max)) return
    setScores(s => ({ ...s, [stid]: { ...(s[stid]||{}), [comp_id]: val } }))
  }
  const saveAll = async () => {
    setSaving(true); setMsg('')
    const payload = []
    for (const [stid, compMap] of Object.entries(scores)) {
      for (const [comp_id, score_given] of Object.entries(compMap)) {
        if (score_given === '' || score_given === undefined) continue
        payload.push({ stid, component_id: Number(comp_id), score_given })
      }
    }
    try {
      await api.post('/assessment/scores/bulk', { scores: payload })
      setMsg('บันทึกคะแนนสำเร็จ!')
      pickCourse(selCourse)
    } catch (e) { setMsg(e.message) }
    setSaving(false)
  }

  return (
    <div>
      <Card title="เลือกเทอมและวิชา">
        <div style={{ marginBottom:10 }}>
          <label style={lbl}>เทอม</label>
          <SemesterPicker value={semester} onChange={loadCourses}/>
        </div>
        {semester && (
          <div>
            <label style={lbl}>วิชา</label>
            {courses.length === 0
              ? <p style={muted}>ไม่พบวิชาในเทอมนี้</p>
              : <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                  {courses.map(c => (
                    <button key={c.course_id} onClick={() => pickCourse(c)}
                      style={{ padding:'7px 12px', fontSize:12, borderRadius:8, cursor:'pointer',
                        border:'1px solid', background:selCourse?.course_id===c.course_id?'#1a1a18':'#fff',
                        color:selCourse?.course_id===c.course_id?'#fff':'#333',
                        borderColor:selCourse?.course_id===c.course_id?'#1a1a18':'#e0ddd6' }}>
                      {c.course_id}
                    </button>
                  ))}
                </div>}
          </div>
        )}
      </Card>

      {gradeData && selCourse && (
        <Card title={`ให้คะแนน — ${selCourse.course_name} (${semester})`}>
          {gradeData.components.length === 0 ? (
            <p style={muted}>ยังไม่มีโครงสร้างคะแนน กรุณาไปที่แท็บ "โครงสร้างคะแนน" ก่อน</p>
          ) : (<>
            {msg && <MsgBox msg={msg}/>}
            {/* แถบโครงสร้างคะแนน */}
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
              {gradeData.components.map(c => (
                <span key={c.component_id} style={{ padding:'4px 10px', fontSize:12,
                  borderRadius:20, background:'#f4f2ec', border:'1px solid #e0ddd6' }}>
                  {c.title} <strong>({c.max_score})</strong>
                </span>
              ))}
              <span style={{ padding:'4px 10px', fontSize:12, borderRadius:20,
                background:'#1a1a18', color:'#fff' }}>
                รวม {gradeData.components.reduce((s,c)=>s+Number(c.max_score),0)}
              </span>
            </div>

            <div style={{ overflowX:'auto' }}>
              <table style={tbl}>
                <thead>
                  <tr style={{ background:'#fafaf8' }}>
                    <th style={th}>รหัส</th>
                    <th style={th}>ชื่อ</th>
                    {gradeData.components.map(c => (
                      <th key={c.component_id} style={th}>
                        {c.title}<br/>
                        <span style={{ fontWeight:400, color:'#aaa' }}>/{c.max_score}</span>
                      </th>
                    ))}
                    <th style={th}>รวม</th>
                    <th style={th}>%</th>
                    <th style={th}>เกรด</th>
                  </tr>
                </thead>
                <tbody>
                  {gradeData.students.map(s => {
                    const sScores = scores[s.stid] || {}
                    const total = gradeData.components.reduce((sum, c) =>
                      sum + (Number(sScores[c.component_id])||0), 0)
                    const totalMax = gradeData.components.reduce((sum, c) =>
                      sum + Number(c.max_score), 0)
                    const pct = totalMax > 0 ? Math.round(total/totalMax*100) : 0
                    const grade = pct > 0 ? pctToGrade(pct) : '-'
                    const gc = GRADE_COLOR[grade]
                    return (
                      <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
                        <td style={td}>{s.stid}</td>
                        <td style={td}>{s.st_name}</td>
                        {gradeData.components.map(c => (
                          <td key={c.component_id} style={td}>
                            <input type="number" min={0} max={c.max_score} step="0.5"
                              value={sScores[c.component_id] ?? ''}
                              onChange={e => setScore(s.stid, c.component_id, e.target.value)}
                              style={{ width:64, padding:'4px 6px', borderRadius:6,
                                border:'1px solid #e0ddd6', fontSize:13, textAlign:'center' }}/>
                          </td>
                        ))}
                        <td style={{ ...td, fontWeight:500 }}>{total}</td>
                        <td style={td}>{pct > 0 ? `${pct}%` : '-'}</td>
                        <td style={td}>
                          {gc
                            ? <span style={{ padding:'2px 8px', borderRadius:20, fontSize:12,
                                background:gc.bg, color:gc.text, fontWeight:500 }}>{grade}</span>
                            : <span style={{ color:'#ccc' }}>-</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display:'flex', gap:8, marginTop:14 }}>
              <button onClick={saveAll} disabled={saving}
                style={{ ...aBtn, padding:'10px 24px', fontSize:14, opacity:saving?.6:1 }}>
                {saving ? 'กำลังบันทึก…' : 'บันทึกคะแนนทั้งหมด'}
              </button>
            </div>

            {/* ภาพรวม CLO */}
            <div style={{ marginTop:20, borderTop:'1px solid #eae8e0', paddingTop:16 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10 }}>
                <span style={{ fontSize:13, fontWeight:500 }}>ภาพรวม CLO ของห้อง</span>
                <button onClick={() => setShowOverview(v=>!v)}
                  style={{ fontSize:12, padding:'4px 12px', borderRadius:20, cursor:'pointer',
                    border:'1px solid #e0ddd6', background:'none', color:'#666' }}>
                  {showOverview ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>
              {showOverview && (
                <CLOScorePanel course_id={selCourse.course_id} semester={semester}/>
              )}
            </div>
          </>)}
        </Card>
      )}
    </div>
  )
}

// ── 3. Students Tab ─────────────────────────────────────────────
function StudentsTab() {
  const [students, setStudents] = useState([])
  const [sel, setSel]           = useState(null)
  const [ploData, setPloData]   = useState(null)
  const [cloCourse, setCloCourse] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [mode, setMode]         = useState('plo')

  useEffect(() => {
    api.get('/plo/overview').then(setStudents).catch(console.error).finally(() => setLoading(false))
  }, [])
  const view = async stid => {
    setSel(stid); setPloData(null); setCloCourse(null); setMode('plo')
    const d = await api.get(`/plo/student/${stid}`)
    setPloData(d)
  }

  if (loading) return <Spin/>
  if (sel && ploData) {
    const { student, plo, clo } = ploData
    const byCourse = clo.reduce((acc,c) => {
      if (!acc[c.course_id]) acc[c.course_id]={course_id:c.course_id,course_name:c.course_name}
      return acc
    }, {})
    return (
      <div>
        <button onClick={() => { setSel(null); setPloData(null) }} style={backBtn}>← กลับ</button>
        <Card title={`${student.st_name} (${student.stid}) — ${student.curriculum_name}`}>
          <div style={{ display:'flex', gap:4, marginBottom:14 }}>
            {[['plo','PLO รวม'],['clo','CLO รายวิชา']].map(([k,l]) => (
              <button key={k} onClick={() => setMode(k)}
                style={{ padding:'5px 14px', fontSize:12, borderRadius:20, cursor:'pointer',
                  border:'1px solid', background:mode===k?'#1a1a18':'#fff',
                  color:mode===k?'#fff':'#555', borderColor:mode===k?'#1a1a18':'#e0ddd6' }}>
                {l}
              </button>
            ))}
          </div>
          {mode==='plo' && plo.map(p => (
            <div key={p.pid} style={{ marginBottom:12 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                <span style={{ fontSize:13, fontWeight:500 }}>PLO {p.plo_id}</span>
                <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                  <span style={{ fontSize:12, color:'#888' }}>CLO {p.passed_clo}/{p.total_clo}</span>
                  <span style={{ fontSize:13, fontWeight:500, color:p.is_passed?'#2a7d4f':'#b71c1c' }}>
                    {Math.round(p.plo_pct)}%
                  </span>
                  <span style={{ fontSize:11, padding:'2px 8px', borderRadius:20,
                    background:p.is_passed?'#e6f4e8':'#fdecea', color:p.is_passed?'#2a7d4f':'#b71c1c' }}>
                    {p.is_passed?'✓':'✗'}
                  </span>
                </div>
              </div>
              <ProgBar pct={p.plo_pct} target={p.target_pct} pass={p.is_passed}/>
            </div>
          ))}
          {mode==='clo' && (<>
            <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:12 }}>
              {Object.values(byCourse).map(c => (
                <button key={c.course_id} onClick={() => setCloCourse(c.course_id)}
                  style={{ padding:'4px 12px', fontSize:12, borderRadius:20, cursor:'pointer',
                    border:'1px solid', background:cloCourse===c.course_id?'#1a1a18':'#fff',
                    color:cloCourse===c.course_id?'#fff':'#555',
                    borderColor:cloCourse===c.course_id?'#1a1a18':'#e0ddd6' }}>
                  {c.course_id}
                </button>
              ))}
            </div>
            {cloCourse
              ? <CLOScorePanel course_id={cloCourse} stid={student.stid}/>
              : <p style={muted}>เลือกวิชาเพื่อดู CLO</p>}
          </>)}
        </Card>
      </div>
    )
  }
  return (
    <Card title="รายชื่อนักศึกษา">
      <table style={tbl}>
        <thead><tr>{['รหัส','ชื่อ','หลักสูตร','ปีเข้า','วิชา',''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>
          {students.map(s => (
            <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
              <td style={td}>{s.stid}</td><td style={td}>{s.st_name}</td>
              <td style={td}>{s.cud_name}</td><td style={td}>{s.intake_year}</td>
              <td style={td}>{s.courses_registered}</td>
              <td style={td}><button onClick={() => view(s.stid)} style={aBtn}>ดู PLO</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

// ── 4. Import Tab ───────────────────────────────────────────────
function ImportTab() {
  const [semester, setSemester] = useState('')
  const [courses, setCourses]   = useState([])
  const [selCourse, setSelCourse] = useState(null)
  useEffect(() => {
    api.get('/curriculum/teacher/semesters')
      .then(list => list.length && setSemester(list[0]))
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (!semester) return
    api.get(`/curriculum/teacher/courses?semester=${encodeURIComponent(semester)}`).then(setCourses)
  }, [semester])
  return (
    <Card title="Import ข้อมูล">
      <div style={{ display:'flex', gap:12, marginBottom:16, flexWrap:'wrap' }}>
        <div style={{ flex:1, minWidth:180 }}>
          <label style={lbl}>เทอม</label>
          <SemesterPicker value={semester} onChange={setSemester}/>
        </div>
        {semester && (
          <div style={{ flex:1, minWidth:180 }}>
            <label style={lbl}>วิชา (เพื่อสร้าง template)</label>
            <select style={sel2} value={selCourse||''} onChange={e => setSelCourse(e.target.value)}>
              <option value="">-- เลือก --</option>
              {courses.map(c => <option key={c.course_id} value={c.course_id}>{c.course_id}</option>)}
            </select>
          </div>
        )}
      </div>
      <ImportPanel courseId={selCourse} semester={semester}/>
    </Card>
  )
}

// ── Helpers ─────────────────────────────────────────────────────
const GRADE_COLOR = {
  'A':  {bg:'#e6f4e8',text:'#2a6b35'}, 'B+': {bg:'#eaf4e8',text:'#2a6b35'},
  'B':  {bg:'#edf4e8',text:'#2a6b35'}, 'C+': {bg:'#fff4e0',text:'#8a5c00'},
  'C':  {bg:'#fff8e0',text:'#8a5c00'}, 'D+': {bg:'#fff0e0',text:'#a04000'},
  'D':  {bg:'#ffe8e0',text:'#b02a00'}, 'F':  {bg:'#fdecea',text:'#b71c1c'},
}
function pctToGrade(pct) {
  if (pct>=80) return 'A'; if (pct>=75) return 'B+'; if (pct>=70) return 'B'
  if (pct>=65) return 'C+'; if (pct>=60) return 'C'; if (pct>=55) return 'D+'
  if (pct>=50) return 'D'; return 'F'
}
function Card({ title, children }) {
  return (
    <div style={{ background:'#fff', borderRadius:12, padding:'1.25rem',
      marginBottom:16, border:'1px solid #eae8e0' }}>
      <h3 style={{ margin:'0 0 14px', fontSize:15, fontWeight:500 }}>{title}</h3>
      {children}
    </div>
  )
}
function ProgBar({ pct, target, pass }) {
  const p = Math.min(parseFloat(pct)||0, 100)
  return (
    <div style={{ height:6, background:'#eae8e0', borderRadius:4, overflow:'hidden', position:'relative' }}>
      <div style={{ height:'100%', width:`${p}%`, borderRadius:4,
        background:pass?'#2a7d4f':p>=target*.7?'#e8a020':'#d44' }}/>
      <div style={{ position:'absolute', top:0, left:`${target}%`,
        width:2, height:'100%', background:'#e8a020' }}/>
    </div>
  )
}
function MsgBox({ msg }) {
  const ok = msg.includes('สำเร็จ')
  return <div style={{ padding:'8px 12px', borderRadius:6, fontSize:13, marginBottom:12,
    background:ok?'#e6f4e8':'#fdecea', color:ok?'#2a7d4f':'#b71c1c' }}>{msg}</div>
}
function Spin() { return <div style={{ padding:'3rem', textAlign:'center', color:'#aaa' }}>กำลังโหลด…</div> }

const hdr={background:'#fff',borderBottom:'1px solid #eae8e0',padding:'0 2rem',height:56,
  display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:10}
const logo={width:30,height:30,background:'#1a1a18',borderRadius:6,display:'flex',
  alignItems:'center',justifyContent:'center',color:'#fff',fontSize:14,fontWeight:700}
const lBtn={fontSize:12,padding:'6px 12px',borderRadius:6,border:'1px solid #e0ddd6',background:'none',cursor:'pointer',color:'#666'}
const tbl={width:'100%',borderCollapse:'collapse',fontSize:13}
const th={textAlign:'left',padding:'8px 10px',fontSize:12,color:'#888',borderBottom:'1px solid #eae8e0',fontWeight:500,whiteSpace:'nowrap'}
const td={padding:'9px 10px',verticalAlign:'middle',color:'#1a1a18'}
const aBtn={padding:'5px 12px',fontSize:12,borderRadius:6,background:'#1a1a18',color:'#fff',border:'1px solid #1a1a18',cursor:'pointer'}
const backBtn={padding:'6px 12px',fontSize:12,borderRadius:6,background:'none',border:'1px solid #e0ddd6',cursor:'pointer',color:'#666',marginBottom:16,display:'inline-block'}
const sel2={width:'100%',padding:'8px 10px',fontSize:13,border:'1px solid #e0ddd6',borderRadius:8,background:'#fafaf8',outline:'none',boxSizing:'border-box'}
const lbl={display:'block',fontSize:12,color:'#666',marginBottom:4}
const muted={fontSize:13,color:'#aaa',padding:'8px 0'}

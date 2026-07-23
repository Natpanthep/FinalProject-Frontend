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
    ['clo',       '📝 จัดการ CLO'],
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
          {tab==='clo'        && <CloManagementTab/>}
          {tab==='students'   && <StudentsTab/>}
          {tab==='import'     && <ImportTab/>}
        </div>
      </div>
    </div>
  )
}

// ── Semester Picker ────────────────────────────────────────────
// s = { semester, semester_no, academic_year, year_level } หรือ string fallback
const fmtSem = s => {
  if (s && typeof s === 'object') {
    const yr  = s.year_level   ? `ปี ${s.year_level} ` : ''
    const sem = s.semester_no  ? `เทอม ${s.semester_no} ` : ''
    const ay  = s.academic_year ? `ปีการศึกษา ${s.academic_year}` : s.semester || ''
    return `${yr}${sem}${ay}`.trim()
  }
  const m = String(s || '').match(/^(\d+)\/(\d+)$/)
  return m ? `เทอม ${m[1]} ปีการศึกษา ${m[2]}` : (s || '')
}

function SemesterPicker({ value, onChange }) {
  const [list, setList]   = useState([])   // array of { semester, year_level, semester_no, academic_year }
  const [custom, setCustom] = useState(false)
  useEffect(() => {
    api.get('/curriculum/teacher/semesters').then(setList).catch(() => {})
  }, [])

  // หา object ที่ตรงกับ value ปัจจุบัน (เพื่อแสดง label)
  const selected = list.find(s => s.semester === value)

  return (
    <div style={{ display:'flex', gap:6, alignItems:'center' }}>
      {!custom
        ? <select style={sel2} value={value} onChange={e => onChange(e.target.value)}>
            <option value="">-- เลือกเทอม --</option>
            {list.map(s => (
              <option key={s.semester} value={s.semester}>{fmtSem(s)}</option>
            ))}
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
    const editingMax = editing ? (items.find(i=>i.component_id===editing)?.max_score||0) : 0
    const newTotal = totalMax - Number(editingMax) + Number(form.max_score)
    if (newTotal > 100) { setMsg(`ไม่สามารถบันทึกได้ — คะแนนรวมจะเป็น ${newTotal} คะแนน (เกิน 100)`); return }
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
  const [loading, setLoading]   = useState(true)
  // Filters
  const [filterSem, setFilterSem]       = useState('')
  const [filterYear, setFilterYear]     = useState('')
  const [filterCurr, setFilterCurr]     = useState('')
  // Detail view
  const [selStudent, setSelStudent]     = useState(null)
  const [selCourse, setSelCourse]       = useState(null)
  const [cloData, setCloData]           = useState(null)
  const [cloLoading, setCloLoading]     = useState(false)

  useEffect(() => {
    // แสดงเฉพาะนักศึกษาที่ลงวิชาที่อาจารย์สอน
    api.get('/plo/teacher/students')
      .then(setStudents)
      .catch(() => api.get('/plo/overview').then(setStudents).catch(console.error))
      .finally(() => setLoading(false))
  }, [])

  // unique values for filter dropdowns
  const curricula  = [...new Set(students.map(s => s.cud_name).filter(Boolean))]
  const intakeYears = [...new Set(students.map(s => s.intake_year).filter(Boolean))].sort()

  const filtered = students.filter(s =>
    (!filterYear || String(s.intake_year) === String(filterYear)) &&
    (!filterCurr || s.cud_name === filterCurr)
  )

  // load CLO data when student + course selected
  const loadClo = async (stid, course_id) => {
    setSelCourse(course_id); setCloData(null); setCloLoading(true)
    try {
      const qs = new URLSearchParams({ stid })
      if (filterSem) qs.append('semester', filterSem)
      const [scores, meta] = await Promise.all([
        api.get(`/assessment/clo-scores/${course_id}?${qs}`),
        api.get(`/curriculum/courses/${course_id}/clo`)
      ])
      // build cloMap: clo_id → { cc_id, clo_detail }
      const cloMap = {}
      for (const c of meta) cloMap[c.clo_id] = { cc_id: c.cc_id, clo_detail: c.clo_detail }
      setCloData({ ...scores, cloMap })
    } catch (e) { console.error(e) }
    setCloLoading(false)
  }

  // view student → fetch their registered courses (not just those with CLO scores)
  const [studentCourses, setStudentCourses] = useState([])
  const viewStudent = async s => {
    setSelStudent(s); setSelCourse(null); setCloData(null); setStudentCourses([])
    const d = await api.get(`/plo/student/${s.stid}`)
    // ใช้ register data แทน clo (ซึ่งอาจจะยังไม่มีคะแนน)
    const byCourse = {}
    for (const r of (d.register || [])) {
      if (!byCourse[r.course_id]) byCourse[r.course_id] = { course_id:r.course_id, course_name:r.course_name }
    }
    // เพิ่ม course จาก clo ด้วย (กรณีมีคะแนนแต่ไม่ได้ลงทะเบียน)
    for (const c of (d.clo || [])) {
      if (!byCourse[c.course_id]) byCourse[c.course_id] = { course_id:c.course_id, course_name:c.course_name }
    }
    setStudentCourses(Object.values(byCourse))
  }

  if (loading) return <Spin/>

  // ── Detail view ──
  if (selStudent) {
    return (
      <div>
        <button onClick={() => { setSelStudent(null); setSelCourse(null); setCloData(null) }}
          style={backBtn}>← กลับรายชื่อ</button>

        <Card title={`${selStudent.st_name} (${selStudent.stid})${selStudent.cud_name ? ` — ${selStudent.cud_name}` : ''}`}>
          {/* Semester filter for CLO scores */}
          <div style={{ display:'flex', gap:10, alignItems:'center', marginBottom:14, flexWrap:'wrap' }}>
            <span style={{ fontSize:12, color:'#888' }}>ดูคะแนนเทอม:</span>
            <div style={{ minWidth:260 }}>
              <SemesterPicker value={filterSem} onChange={v => { setFilterSem(v); setCloData(null) }}/>
            </div>
            {filterSem && <span style={{ fontSize:12, color:'#4a6741' }}>({fmtSem(filterSem) || filterSem})</span>}
          </div>

          {/* Course tabs */}
          <div style={{ fontSize:12, color:'#888', marginBottom:6 }}>เลือกวิชา</div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:14 }}>
            {studentCourses.map(c => (
              <button key={c.course_id}
                onClick={() => loadClo(selStudent.stid, c.course_id)}
                style={{ padding:'5px 14px', fontSize:12, borderRadius:20, cursor:'pointer',
                  border:'1px solid',
                  background: selCourse===c.course_id ? '#1a1a18' : '#fff',
                  color:      selCourse===c.course_id ? '#fff' : '#555',
                  borderColor:selCourse===c.course_id ? '#1a1a18' : '#e0ddd6' }}>
                {c.course_id}
                {c.course_name && <span style={{ fontSize:10, opacity:.6, marginLeft:4 }}>{c.course_name}</span>}
              </button>
            ))}
            {studentCourses.length === 0 && <p style={muted}>ยังไม่มีข้อมูลคะแนน</p>}
          </div>

          {/* CLO Progress Bars */}
          {cloLoading && <p style={muted}>กำลังโหลด…</p>}
          {cloData && !cloLoading && (
            <CLOProgressView
              data={cloData}
              stid={selStudent.stid}
              courseId={selCourse}
              onCloDetailSaved={() => loadClo(selStudent.stid, selCourse)}
            />
          )}
          {!selCourse && !cloLoading && studentCourses.length > 0 && (
            <p style={muted}>เลือกวิชาเพื่อดู CLO</p>
          )}
        </Card>
      </div>
    )
  }

  // ── Student list ──
  return (
    <div>
      {/* Filters */}
      <Card title="ตัวกรอง">
        <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'flex-end' }}>
          <div style={{ flex:'1 1 180px' }}>
            <label style={lbl}>หลักสูตร</label>
            <select style={sel2} value={filterCurr} onChange={e => setFilterCurr(e.target.value)}>
              <option value="">ทั้งหมด</option>
              {curricula.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ flex:'1 1 140px' }}>
            <label style={lbl}>ปีเข้า (รุ่น)</label>
            <select style={sel2} value={filterYear} onChange={e => setFilterYear(e.target.value)}>
              <option value="">ทั้งหมด</option>
              {intakeYears.map(y => <option key={y} value={y}>รุ่น {y}</option>)}
            </select>
          </div>
          {(filterCurr || filterYear) && (
            <button onClick={() => { setFilterCurr(''); setFilterYear('') }}
              style={{ ...aBtn, background:'#f4f2ec', color:'#888', borderColor:'#e0ddd6', padding:'8px 12px' }}>
              ล้างตัวกรอง
            </button>
          )}
          <span style={{ fontSize:12, color:'#aaa', marginLeft:'auto' }}>แสดง {filtered.length} / {students.length} คน</span>
        </div>
      </Card>

      <Card title="รายชื่อนักศึกษา">
        <table style={tbl}>
          <thead><tr>{['รหัส','ชื่อ','หลักสูตร','ปีเข้า','วิชา',''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.map(s => (
              <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
                <td style={td}>{s.stid}</td>
                <td style={td}>{s.st_name}</td>
                <td style={td}><span style={{ fontSize:11 }}>{s.cud_name}</span></td>
                <td style={td}>{s.intake_year}</td>
                <td style={td}>{s.courses_registered}</td>
                <td style={td}>
                  <button onClick={() => viewStudent(s)} style={aBtn}>ดู CLO</button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} style={{ padding:'16px', textAlign:'center', color:'#aaa', fontSize:13 }}>ไม่พบนักศึกษา</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

// ── CLO Progress View (like PLO bars) ────────────────────────────
function CLOProgressView({ data, stid, courseId, onCloDetailSaved }) {
  const { detail, cloMap } = data
  const [editingCc, setEditingCc]   = useState(null)   // cc_id being edited
  const [editText, setEditText]     = useState('')
  const [localMeta, setLocalMeta]   = useState(cloMap) // local copy for optimistic update
  const [savingCc, setSavingCc]     = useState(null)

  // Build: { clo_id: { pct, parts:[{title,given,max,pct}] } }
  const byClo = {}
  for (const row of detail) {
    if (row.stid !== stid) continue
    if (!byClo[row.clo_id]) byClo[row.clo_id] = { parts:[] }
    byClo[row.clo_id].parts.push({
      title: row.component_title,
      given: Number(row.score_given || 0),
      max:   Number(row.max_score   || 0),
      pct:   Number(row.component_pct || 0)
    })
  }
  // compute CLO % per CLO
  for (const [cid, clo] of Object.entries(byClo)) {
    const raw = clo.parts.reduce((s, p) => s + p.given, 0)
    const max = clo.parts.reduce((s, p) => s + p.max,   0)
    clo.pct   = max > 0 ? Math.round(raw / max * 100) : 0
  }

  const allCloIds = [...new Set(detail.filter(r => r.stid === stid).map(r => r.clo_id))].sort((a,b)=>a-b)

  if (allCloIds.length === 0) return <p style={muted}>ยังไม่มีคะแนนในเทอมที่เลือก</p>

  const saveCloDetail = async cc_id => {
    if (!editText.trim()) return
    setSavingCc(cc_id)
    try {
      await api.put(`/curriculum/courses/clo/${cc_id}`, { clo_detail: editText.trim() })
      setLocalMeta(m => ({ ...m, [editingCc_id(cc_id)]: { ...m[editingCc_id(cc_id)], clo_detail: editText.trim() } }))
      setEditingCc(null)
      onCloDetailSaved()
    } catch (e) { alert(e.message) }
    setSavingCc(null)
  }

  // helper: find clo_id from cc_id
  const editingCc_id = cc_id => {
    for (const [cid, meta] of Object.entries(localMeta)) {
      if (meta.cc_id === cc_id) return cid
    }
    return null
  }

  return (
    <div>
      {allCloIds.map(clo_id => {
        const clo   = byClo[clo_id] || { pct:0, parts:[] }
        const meta  = localMeta[clo_id] || {}
        const cc_id = meta.cc_id
        const detail_text = meta.clo_detail || ''
        const pass  = clo.pct >= 60

        return (
          <div key={clo_id} style={{ marginBottom:18, paddingBottom:16, borderBottom:'1px solid #f0ede4' }}>
            {/* CLO header */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:6 }}>
              <div style={{ flex:1, marginRight:12 }}>
                <span style={{ fontSize:13, fontWeight:600 }}>CLO {clo_id}</span>
                {detail_text
                  ? <span style={{ fontSize:12, color:'#555', marginLeft:8 }}>{detail_text}</span>
                  : <span style={{ fontSize:11, color:'#bbb', marginLeft:8, fontStyle:'italic' }}>ยังไม่มีรายละเอียด</span>}
                {cc_id && (
                  <button onClick={() => { setEditingCc(cc_id); setEditText(detail_text) }}
                    style={{ background:'none', border:'none', cursor:'pointer', color:'#aaa',
                      fontSize:12, marginLeft:6, padding:'0 4px' }} title="แก้ไขรายละเอียด CLO">
                    ✎
                  </button>
                )}
              </div>
              <div style={{ display:'flex', gap:8, alignItems:'center', flexShrink:0 }}>
                <span style={{ fontSize:13, fontWeight:600, color:pass?'#2a7d4f':'#b71c1c' }}>
                  {clo.pct}%
                </span>
                <span style={{ fontSize:11, padding:'2px 8px', borderRadius:20,
                  background:pass?'#e6f4e8':'#fdecea', color:pass?'#2a7d4f':'#b71c1c' }}>
                  {pass ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}
                </span>
              </div>
            </div>

            {/* Inline edit for CLO detail */}
            {editingCc === cc_id && (
              <div style={{ display:'flex', gap:8, marginBottom:8, alignItems:'center' }}>
                <input
                  style={{ flex:1, padding:'6px 10px', fontSize:12, border:'1px solid #e0ddd6',
                    borderRadius:8, background:'#fafaf8', outline:'none' }}
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onKeyDown={e => e.key==='Enter' && saveCloDetail(cc_id)}
                  placeholder="ระบุรายละเอียดของ CLO นี้…"
                  autoFocus/>
                <button onClick={() => saveCloDetail(cc_id)} disabled={savingCc===cc_id}
                  style={{ padding:'6px 12px', fontSize:12, borderRadius:8, cursor:'pointer',
                    background:'#1a1a18', color:'#fff', border:'none' }}>
                  {savingCc===cc_id ? '…' : 'บันทึก'}
                </button>
                <button onClick={() => setEditingCc(null)}
                  style={{ padding:'6px 10px', fontSize:12, borderRadius:8, cursor:'pointer',
                    background:'none', border:'1px solid #e0ddd6', color:'#888' }}>
                  ยกเลิก
                </button>
              </div>
            )}

            {/* Progress bar */}
            <ProgBar pct={clo.pct} target={60} pass={pass}/>

            {/* Sub-items: score components */}
            {clo.parts.length > 0 && (
              <div style={{ marginTop:8, paddingLeft:10, borderLeft:'2px solid #eae8e0' }}>
                {clo.parts.map((p, i) => (
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:8,
                    padding:'3px 0', fontSize:12 }}>
                    <span style={{ minWidth:130, color:'#555', flexShrink:0 }}>{p.title}</span>
                    <span style={{ color:'#aaa', minWidth:52, flexShrink:0 }}>
                      {p.given}/{p.max}
                    </span>
                    <div style={{ flex:1, height:4, background:'#eae8e0', borderRadius:3, overflow:'hidden' }}>
                      <div style={{ height:'100%', width:`${p.pct}%`, borderRadius:3,
                        background: p.pct>=60?'#2a7d4f':p.pct>=42?'#e8a020':'#d44' }}/>
                    </div>
                    <span style={{ color:'#555', minWidth:34, textAlign:'right', flexShrink:0 }}>
                      {p.pct}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── 3b. CLO Management Tab ─────────────────────────────────────
function CloManagementTab() {
  const [semester, setSemester] = useState('')
  const [courses, setCourses]   = useState([])
  const [selCourse, setSelCourse] = useState(null)
  const [clos, setClos]         = useState([])
  const [newClo, setNewClo]     = useState('')
  const [editCc, setEditCc]     = useState(null)
  const [editText, setEditText] = useState('')
  const [msg, setMsg]           = useState('')

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setClos([])
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?semester=${encodeURIComponent(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c); setClos([]); setMsg('')
    const r = await api.get(`/curriculum/courses/${c.course_id}/clo`)
    setClos(r)
  }
  const addClo = async () => {
    if (!newClo.trim()) return
    try {
      await api.post(`/curriculum/courses/${selCourse.course_id}/clo`, { clo_detail: newClo.trim() })
      setNewClo(''); setMsg('เพิ่ม CLO สำเร็จ')
      const r = await api.get(`/curriculum/courses/${selCourse.course_id}/clo`)
      setClos(r)
    } catch (e) { setMsg(e.message) }
  }
  const saveClo = async cc_id => {
    try {
      await api.put(`/curriculum/courses/clo/${cc_id}`, { clo_detail: editText.trim() })
      setEditCc(null); setMsg('แก้ไข CLO สำเร็จ')
      const r = await api.get(`/curriculum/courses/${selCourse.course_id}/clo`)
      setClos(r)
    } catch (e) { setMsg(e.message) }
  }
  const delClo = async cc_id => {
    if (!window.confirm('ลบ CLO นี้?')) return
    try {
      await api.delete(`/curriculum/courses/clo/${cc_id}`)
      setMsg('ลบ CLO สำเร็จ')
      const r = await api.get(`/curriculum/courses/${selCourse.course_id}/clo`)
      setClos(r)
    } catch (e) { setMsg(e.message) }
  }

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
        {semester && courses.length === 0 && <p style={muted}>ไม่พบวิชาในเทอมนี้</p>}
      </Card>

      {selCourse && (
        <Card title={`CLO ของวิชา ${selCourse.course_id} — ${selCourse.course_name}`}>
          {msg && <MsgBox msg={msg}/>}
          {clos.length === 0 && <p style={muted}>ยังไม่มี CLO — เพิ่มด้านล่าง</p>}
          {clos.map(c => (
            <div key={c.cc_id} style={{ display:'flex', alignItems:'flex-start', gap:10,
              padding:'10px 0', borderBottom:'1px solid #f0ede4' }}>
              <div style={{ width:28, height:28, borderRadius:6, background:'#1a1a18',
                color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:12, fontWeight:600, flexShrink:0 }}>
                {c.clo_id}
              </div>
              <div style={{ flex:1 }}>
                {editCc === c.cc_id
                  ? <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                      <input style={{ flex:1, ...sel2 }} value={editText}
                        onChange={e => setEditText(e.target.value)}
                        onKeyDown={e => e.key==='Enter' && saveClo(c.cc_id)}
                        autoFocus/>
                      <button onClick={() => saveClo(c.cc_id)} style={{ ...aBtn, padding:'6px 12px' }}>บันทึก</button>
                      <button onClick={() => setEditCc(null)}
                        style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6', padding:'6px 10px' }}>ยกเลิก</button>
                    </div>
                  : <p style={{ margin:0, fontSize:13 }}>{c.clo_detail || <em style={{ color:'#bbb' }}>ยังไม่มีรายละเอียด</em>}</p>}
                {c.plo_links?.length > 0 && (
                  <div style={{ marginTop:4, display:'flex', gap:4, flexWrap:'wrap' }}>
                    {c.plo_links.map(p => (
                      <span key={p.pid} style={{ fontSize:10, padding:'1px 6px', borderRadius:20,
                        background:'#e8f0ff', color:'#334' }}>PLO{p.plo_id}</span>
                    ))}
                  </div>
                )}
              </div>
              {editCc !== c.cc_id && (
                <div style={{ display:'flex', gap:4, flexShrink:0 }}>
                  <button onClick={() => { setEditCc(c.cc_id); setEditText(c.clo_detail||'') }} style={aBtn}>แก้ไข</button>
                  <button onClick={() => delClo(c.cc_id)}
                    style={{ ...aBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>ลบ</button>
                </div>
              )}
            </div>
          ))}

          <div style={{ display:'flex', gap:8, marginTop:14, alignItems:'center' }}>
            <input style={{ flex:1, ...sel2 }} value={newClo} onChange={e => setNewClo(e.target.value)}
              onKeyDown={e => e.key==='Enter' && addClo()}
              placeholder="รายละเอียด CLO ข้อใหม่…"/>
            <button onClick={addClo} style={{ ...aBtn, padding:'8px 16px', whiteSpace:'nowrap' }}>+ เพิ่ม CLO</button>
          </div>
        </Card>
      )}
    </div>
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

import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'
import CLOScorePanel from '../components/CLOScorePanel'
import ImportPanel from '../components/ImportPanel'

export default function TeacherDashboard() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('components')
  const tabs = [
    ['components','📋 งานมอบหมาย'],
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

// ── Semester helpers ───────────────────────────────────────────
// semKey format: "{year_level}|{semester}"  e.g. "1|1/2570"
// year_level can be empty string → "|1/2570" means no year filter
const semKey  = s => `${s.year_level ?? ''}|${s.semester}`
const parseSemKey = v => {
  const str = String(v || '')
  const i = str.indexOf('|')
  if (i === -1) return { semester: str, year_level: null }
  return { semester: str.slice(i + 1), year_level: str.slice(0, i) || null }
}

const fmtSem = s => {
  if (s && typeof s === 'object') {
    const yr  = s.year_level   ? `ปี ${s.year_level} ` : ''
    const sem = s.semester_no  ? `เทอม ${s.semester_no} ` : ''
    const ay  = s.academic_year ? `ปีการศึกษา ${s.academic_year}` : s.semester || ''
    return `${yr}${sem}${ay}`.trim()
  }
  const str = String(s || '')
  // Combined key "1|1/2570"
  const pipe = str.indexOf('|')
  if (pipe !== -1) {
    const yl  = str.slice(0, pipe)
    const m   = str.slice(pipe + 1).match(/^(\d+)\/(\d+)$/)
    if (m) return `${yl ? `ปี ${yl} ` : ''}เทอม ${m[1]} ปีการศึกษา ${m[2]}`
  }
  const m = str.match(/^(\d+)\/(\d+)$/)
  return m ? `เทอม ${m[1]} ปีการศึกษา ${m[2]}` : (str || '')
}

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
            {list.map(s => (
              <option key={semKey(s)} value={semKey(s)}>{fmtSem(s)}</option>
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

const semQs = key => {
  const { semester, year_level } = parseSemKey(key)
  const q = new URLSearchParams({ semester })
  if (year_level) q.append('year_level', year_level)
  return q.toString()
}

// ── 1. Components Tab (งานมอบหมาย) ─────────────────────────────
// form.clos = [{cc_id, max_score}]  (max_score ต่อ CLO — ถ้าว่างคือไม่ได้ระบุ)
function ComponentsTab() {
  const [semester, setSemester]   = useState('')
  const [courses, setCourses]     = useState([])
  const [clos, setClos]           = useState([])
  const [items, setItems]         = useState([])
  const [selCourse, setSelCourse] = useState(null)
  const [form, setForm]           = useState({ title:'', max_score:'', clos:[] })
  const [editing, setEditing]     = useState(null)
  const [msg, setMsg]             = useState('')

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setItems([]); setClos([])
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?${semQs(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c)
    const { semester: rawSem } = parseSemKey(semester)
    const [cl, it] = await Promise.all([
      api.get(`/curriculum/courses/${c.course_id}/clo`),
      api.get(`/assessment/components/${c.course_id}?semester=${encodeURIComponent(rawSem)}`)
    ])
    setClos(cl); setItems(it)
  }

  const toggleClo = cc_id => {
    setForm(f => {
      const exists = f.clos.find(x => x.cc_id === cc_id)
      return { ...f, clos: exists
        ? f.clos.filter(x => x.cc_id !== cc_id)
        : [...f.clos, { cc_id, max_score: '' }]
      }
    })
  }
  const setCloMax = (cc_id, val) => {
    setForm(f => ({ ...f, clos: f.clos.map(x => x.cc_id === cc_id ? { ...x, max_score: val } : x) }))
  }

  // ตรวจว่า CLO max_scores ทั้งหมดระบุครบ (ถ้าระบุบางตัว)
  const cloMaxSum = form.clos.reduce((s, x) => s + (Number(x.max_score) || 0), 0)
  const cloHasMaxes = form.clos.length > 0 && form.clos.every(x => x.max_score !== '')

  const save = async () => {
    if (!form.title || !form.max_score) { setMsg('กรอกชื่อและคะแนนเต็ม'); return }
    if (cloHasMaxes && cloMaxSum !== Number(form.max_score))
      return setMsg(`ผลรวมคะแนน CLO (${cloMaxSum}) ต้องเท่ากับคะแนนเต็มงาน (${form.max_score})`)
    const editingMax = editing ? (items.find(i=>i.component_id===editing)?.max_score||0) : 0
    const newTotal = totalMax - Number(editingMax) + Number(form.max_score)
    if (newTotal > 100) return setMsg(`คะแนนรวมจะเป็น ${newTotal} (เกิน 100)`)
    setMsg('')
    try {
      const { semester: rawSem } = parseSemKey(semester)
      const cloPayload = form.clos.map(x => cloHasMaxes
        ? { cc_id: x.cc_id, max_score: Number(x.max_score) }
        : x.cc_id
      )
      const body = {
        course_id: selCourse.course_id, semester: rawSem,
        title: form.title, max_score: Number(form.max_score),
        clo_ids: cloPayload
      }
      if (editing) {
        await api.put(`/assessment/components/${editing}`, { title:form.title, max_score:Number(form.max_score), clo_ids:cloPayload })
        setMsg('แก้ไขสำเร็จ'); setEditing(null)
      } else {
        await api.post('/assessment/components', body)
        setMsg('เพิ่มงานสำเร็จ')
      }
      setForm({ title:'', max_score:'', clos:[] })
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
        <Card title={`งานมอบหมาย — ${selCourse.course_name}`}>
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
                            clos: it.clos?.map(c => ({ cc_id:c.cc_id, max_score: c.max_score ?? '' })) || [] })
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
          ) : <p style={muted}>ยังไม่มีงานมอบหมาย</p>}
        </Card>

        {/* Form เพิ่ม/แก้ไข */}
        <Card title={editing ? 'แก้ไขงาน' : 'เพิ่มงาน'}>
          {msg && <MsgBox msg={msg}/>}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div style={{ gridColumn:'1/-1' }}>
              <label style={lbl}>
                ชื่องาน
                <span style={{ fontSize:11, color:'#aaa', fontWeight:400, marginLeft:6 }}>
                  เช่น Attendance, Quiz, Final Exam, Group Project
                </span>
              </label>
              <input style={sel2} value={form.title}
                onChange={e => setForm({...form, title:e.target.value})}
                placeholder="พิมพ์ชื่องานได้อิสระ"/>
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
                CLO ที่วัดโดยงานนี้
                <span style={{ fontSize:11, color:'#aaa', fontWeight:400, marginLeft:6 }}>
                  (เลือกได้หลายข้อ — ระบุคะแนนต่อ CLO เพื่อแยกลงคะแนนรายทักษะ)
                </span>
              </label>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {clos.map(c => {
                  const picked = form.clos.find(x => x.cc_id === c.cc_id)
                  return (
                    <div key={c.cc_id} style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <button onClick={() => toggleClo(c.cc_id)}
                        style={{ padding:'5px 12px', fontSize:12, borderRadius:20, cursor:'pointer',
                          border:'1px solid', whiteSpace:'nowrap',
                          background: picked?'#1a1a18':'#fff',
                          color:       picked?'#fff':'#555',
                          borderColor: picked?'#1a1a18':'#e0ddd6' }}>
                        CLO {c.clo_id}
                      </button>
                      {picked && (
                        <>
                          <span style={{ fontSize:12, color:'#555', maxWidth:280, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {c.clo_detail}
                          </span>
                          <input
                            type="number" min="0" step="0.5"
                            placeholder="คะแนน CLO"
                            value={picked.max_score}
                            onChange={e => setCloMax(c.cc_id, e.target.value)}
                            style={{ ...sel2, width:110, marginBottom:0 }}
                          />
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
              {form.clos.length > 0 && cloHasMaxes && (
                <p style={{ fontSize:12, color: cloMaxSum === Number(form.max_score) ? '#4caf50' : '#e8a020', marginTop:6 }}>
                  รวมคะแนน CLO: {cloMaxSum} / {form.max_score || '?'}
                  {cloMaxSum !== Number(form.max_score) && ' ⚠ ยังไม่ตรงกับคะแนนเต็ม'}
                </p>
              )}
            </div>
          )}

          <div style={{ display:'flex', gap:8, marginTop:14 }}>
            <button onClick={save} style={{ ...aBtn, padding:'9px 20px', fontSize:14 }}>
              {editing ? 'บันทึก' : 'เพิ่มงาน'}
            </button>
            {editing && (
              <button onClick={() => { setEditing(null); setForm({title:'',max_score:'',clos:[]}) }}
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
  const [scores, setScores]       = useState({})    // { stid: { component_id: value } }
  const [cloScores, setCloScores] = useState({})    // { stid: { component_id: { cc_id: value } } }
  const [saving, setSaving]       = useState(false)
  const [msg, setMsg]             = useState('')
  const [showOverview, setShowOverview] = useState(false)

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setGradeData(null)
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?${semQs(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c); setMsg('')
    const { semester: rawSem } = parseSemKey(semester)
    const d = await api.get(`/assessment/scores/${c.course_id}?semester=${encodeURIComponent(rawSem)}`)
    setGradeData(d)
    const init = {}
    for (const [stid, compMap] of Object.entries(d.scores || {}))
      init[stid] = { ...compMap }
    setScores(init)
    // init CLO scores
    const initClo = {}
    for (const [stid, compMap] of Object.entries(d.cloScores || {})) {
      initClo[stid] = {}
      for (const [comp_id, cloMap] of Object.entries(compMap))
        initClo[stid][comp_id] = { ...cloMap }
    }
    setCloScores(initClo)
  }
  const setScore = (stid, comp_id, val) => {
    const max = gradeData.components.find(c => c.component_id === comp_id)?.max_score
    if (max && Number(val) > Number(max)) return
    setScores(s => ({ ...s, [stid]: { ...(s[stid]||{}), [comp_id]: val } }))
  }
  const setCloScore = (stid, comp_id, cc_id, val) => {
    const comp = gradeData.components.find(c => c.component_id === comp_id)
    const clo  = comp?.clos?.find(c => c.cc_id === cc_id)
    if (clo?.max_score && Number(val) > Number(clo.max_score)) return
    setCloScores(s => ({
      ...s,
      [stid]: { ...(s[stid]||{}), [comp_id]: { ...(s[stid]?.[comp_id]||{}), [cc_id]: val } }
    }))
  }

  // component มี CLO-level scoring ถ้า clos ทุกตัวมี max_score
  const hasCloScoring = comp => comp.clos?.length > 0 && comp.clos.every(c => c.max_score != null && c.max_score !== '')

  // คำนวณ total ของนักศึกษา 1 คน (รวมทั้ง regular + CLO-level)
  const calcTotal = (stid) => {
    if (!gradeData) return 0
    return gradeData.components.reduce((sum, comp) => {
      if (hasCloScoring(comp)) {
        const cloMap = cloScores[stid]?.[comp.component_id] || {}
        return sum + comp.clos.reduce((s2, clo) => s2 + (Number(cloMap[clo.cc_id]) || 0), 0)
      }
      return sum + (Number(scores[stid]?.[comp.component_id]) || 0)
    }, 0)
  }

  const saveAll = async () => {
    setSaving(true); setMsg('')
    try {
      // 1. regular scores
      const payload = []
      for (const [stid, compMap] of Object.entries(scores)) {
        for (const [comp_id, score_given] of Object.entries(compMap)) {
          if (score_given === '' || score_given === undefined) continue
          const comp = gradeData.components.find(c => c.component_id === Number(comp_id))
          if (hasCloScoring(comp)) continue  // CLO-scored อย่าบันทึก component-level
          payload.push({ stid, component_id: Number(comp_id), score_given })
        }
      }
      if (payload.length) await api.post('/assessment/scores/bulk', { scores: payload })

      // 2. CLO-level scores
      const cloPayload = []
      for (const [stid, compMap] of Object.entries(cloScores)) {
        for (const [comp_id, cloMap] of Object.entries(compMap)) {
          for (const [cc_id, score_given] of Object.entries(cloMap)) {
            if (score_given === '' || score_given === undefined) continue
            cloPayload.push({ stid, component_id: Number(comp_id), cc_id: Number(cc_id), score_given })
          }
        }
      }
      if (cloPayload.length) await api.post('/assessment/clo-scores/bulk', { scores: cloPayload })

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
        <Card title={`ให้คะแนน — ${selCourse.course_name}`}>
          {gradeData.components.length === 0 ? (
            <p style={muted}>ยังไม่มีงานมอบหมาย กรุณาไปที่แท็บ "งานมอบหมาย" ก่อน</p>
          ) : (<>
            {msg && <MsgBox msg={msg}/>}

            {/* แถบสรุปงาน */}
            <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14 }}>
              {gradeData.components.map(c => (
                <span key={c.component_id} style={{ padding:'4px 10px', fontSize:12,
                  borderRadius:20, background: hasCloScoring(c) ? '#e8f0ff' : '#f4f2ec',
                  border:'1px solid #e0ddd6' }}>
                  {c.title} <strong>({c.max_score})</strong>
                  {hasCloScoring(c) && <span style={{ fontSize:10, marginLeft:4, color:'#667' }}>CLO</span>}
                </span>
              ))}
              <span style={{ padding:'4px 10px', fontSize:12, borderRadius:20, background:'#1a1a18', color:'#fff' }}>
                รวม {gradeData.components.reduce((s,c)=>s+Number(c.max_score),0)}
              </span>
            </div>

            <div style={{ overflowX:'auto' }}>
              <table style={tbl}>
                <thead>
                  {/* Row 1: component headers (span หลาย col ถ้า CLO) */}
                  <tr style={{ background:'#fafaf8' }}>
                    <th style={th} rowSpan={2}>รหัส</th>
                    <th style={th} rowSpan={2}>ชื่อ</th>
                    {gradeData.components.map(c => hasCloScoring(c)
                      ? <th key={c.component_id} style={{ ...th, textAlign:'center', background:'#eef3ff' }}
                          colSpan={c.clos.length}>
                          {c.title} <span style={{ fontWeight:400, color:'#888' }}>({c.max_score})</span>
                        </th>
                      : <th key={c.component_id} style={th} rowSpan={2}>
                          {c.title}<br/>
                          <span style={{ fontWeight:400, color:'#aaa' }}>/{c.max_score}</span>
                        </th>
                    )}
                    <th style={th} rowSpan={2}>รวม</th>
                    <th style={th} rowSpan={2}>%</th>
                    <th style={th} rowSpan={2}>เกรด</th>
                  </tr>
                  {/* Row 2: CLO sub-headers (เฉพาะ component ที่มี CLO) */}
                  <tr style={{ background:'#f4f7ff' }}>
                    {gradeData.components.flatMap(c => hasCloScoring(c)
                      ? c.clos.map(clo => (
                          <th key={`${c.component_id}-${clo.cc_id}`} style={{ ...th, fontSize:11, fontWeight:400, color:'#556' }}>
                            CLO{clo.clo_id}<br/>
                            <span style={{ color:'#aaa' }}>/{clo.max_score}</span>
                          </th>
                        ))
                      : []
                    )}
                  </tr>
                </thead>
                <tbody>
                  {gradeData.students.map(s => {
                    const total    = calcTotal(s.stid)
                    const totalMax = gradeData.components.reduce((sum,c) => sum + Number(c.max_score), 0)
                    const pct      = totalMax > 0 ? Math.round(total/totalMax*100) : 0
                    const grade    = pct > 0 ? pctToGrade(pct) : '-'
                    const gc       = GRADE_COLOR[grade]
                    return (
                      <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
                        <td style={td}>{s.stid}</td>
                        <td style={td}>{s.st_name}</td>
                        {gradeData.components.flatMap(c => {
                          if (hasCloScoring(c)) {
                            return c.clos.map(clo => (
                              <td key={`${c.component_id}-${clo.cc_id}`} style={{ ...td, background:'#f8faff' }}>
                                <input type="number" min={0} max={clo.max_score} step="0.5"
                                  value={cloScores[s.stid]?.[c.component_id]?.[clo.cc_id] ?? ''}
                                  onChange={e => setCloScore(s.stid, c.component_id, clo.cc_id, e.target.value)}
                                  style={{ width:60, padding:'4px 6px', borderRadius:6,
                                    border:'1px solid #ccd4f0', fontSize:13, textAlign:'center' }}/>
                              </td>
                            ))
                          }
                          return [(
                            <td key={c.component_id} style={td}>
                              <input type="number" min={0} max={c.max_score} step="0.5"
                                value={scores[s.stid]?.[c.component_id] ?? ''}
                                onChange={e => setScore(s.stid, c.component_id, e.target.value)}
                                style={{ width:64, padding:'4px 6px', borderRadius:6,
                                  border:'1px solid #e0ddd6', fontSize:13, textAlign:'center' }}/>
                            </td>
                          )]
                        })}
                        <td style={{ ...td, fontWeight:500 }}>{total || '-'}</td>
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
      if (filterSem) {
        const { semester: rawSem } = parseSemKey(filterSem)
        if (rawSem) qs.append('semester', rawSem)
      }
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

  const [studentCourses, setStudentCourses]   = useState([])
  const [autoRegLoading, setAutoRegLoading]   = useState(false)
  const [autoRegMsg, setAutoRegMsg]           = useState('')
  const [hasRegistered, setHasRegistered]     = useState(true)

  const buildCourseList = (d, planRaw = []) => {
    const planMap = {}
    for (const c of planRaw) planMap[c.course_id] = { year_level: c.year_level, semester_no: c.semester_no }
    const byCourse = {}
    for (const r of (d.register || []))
      byCourse[r.course_id] = {
        course_id: r.course_id, course_name: r.course_name, semester: r.semester,
        ...planMap[r.course_id]
      }
    for (const c of (d.clo || []))
      if (!byCourse[c.course_id]) byCourse[c.course_id] = {
        course_id: c.course_id, course_name: c.course_name,
        ...planMap[c.course_id]
      }
    return Object.values(byCourse)
  }

  const viewStudent = async s => {
    setSelStudent(s); setSelCourse(null); setCloData(null)
    setStudentCourses([]); setAutoRegMsg(''); setHasRegistered(true)
    const d = await api.get(`/plo/student/${s.stid}`)
    let planRaw = []
    if (d.student?.cur_id) {
      try {
        const plan = await api.get(`/curriculum/${d.student.cur_id}/${d.student.cur_improve}/plan`)
        planRaw = plan.raw || []
      } catch {}
    }
    const courses = buildCourseList(d, planRaw)
    if (courses.length === 0 && d.student?.cur_id) {
      setHasRegistered(false)
      setStudentCourses(planRaw.map(c => ({ course_id:c.course_id, course_name:c.course_name, year_level:c.year_level, semester_no:c.semester_no, fromPlan:true })))
    } else {
      setHasRegistered(true)
      setStudentCourses(courses)
    }
  }

  const doAutoRegister = async () => {
    if (!selStudent) return
    setAutoRegLoading(true); setAutoRegMsg('')
    try {
      const r = await api.post(`/curriculum/students/${selStudent.stid}/auto-register`, {})
      setAutoRegMsg(r.message)
      const [d, plan] = await Promise.all([
        api.get(`/plo/student/${selStudent.stid}`),
        selStudent.cur_id
          ? api.get(`/curriculum/${selStudent.cur_id}/${selStudent.cur_improve}/plan`).catch(() => ({ raw:[] }))
          : { raw:[] }
      ])
      setStudentCourses(buildCourseList(d, plan.raw || [])); setHasRegistered(true)
    } catch (e) { setAutoRegMsg(e.message) }
    setAutoRegLoading(false)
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

          {/* Auto-register banner */}
          {!hasRegistered && (
            <div style={{ padding:'10px 14px', background:'#fff8e0', border:'1px solid #f0d070',
              borderRadius:8, marginBottom:12, display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' }}>
              <span style={{ fontSize:12, color:'#7a5500', flex:1 }}>
                ⚠ นักศึกษายังไม่ได้ลงทะเบียนวิชาใดเลย — แสดงวิชาจากหลักสูตรแทน กดปุ่มเพื่อลงทะเบียนอัตโนมัติ
              </span>
              <button onClick={doAutoRegister} disabled={autoRegLoading}
                style={{ padding:'6px 14px', fontSize:12, borderRadius:8, cursor:'pointer',
                  background:'#1a1a18', color:'#fff', border:'none',
                  opacity: autoRegLoading ? .6 : 1, whiteSpace:'nowrap' }}>
                {autoRegLoading ? 'กำลังลงทะเบียน…' : 'ลงทะเบียนวิชาอัตโนมัติ'}
              </button>
            </div>
          )}
          {autoRegMsg && <MsgBox msg={autoRegMsg}/>}

          {/* Course tabs */}
          {(() => {
            const { semester: rawSem, year_level: yl } = filterSem ? parseSemKey(filterSem) : {}
            const semNo = rawSem ? rawSem.split('/')[0] : null
            const visibleCourses = studentCourses.filter(c => {
              if (!filterSem) return true
              if (c.year_level != null && c.semester_no != null && yl && semNo)
                return String(c.year_level) === String(yl) && String(c.semester_no) === String(semNo)
              if (rawSem && c.semester) return c.semester === rawSem
              return true
            })
            return (<>
              <div style={{ fontSize:12, color:'#888', marginBottom:6 }}>
                เลือกวิชา{filterSem && ` (${visibleCourses.length} วิชาในเทอมที่เลือก)`}
              </div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:14 }}>
                {visibleCourses.map(c => (
                  <button key={c.course_id}
                    onClick={() => !c.fromPlan && loadClo(selStudent.stid, c.course_id)}
                    style={{ padding:'5px 14px', fontSize:12, borderRadius:20,
                      cursor: c.fromPlan ? 'default' : 'pointer',
                      border:'1px solid',
                      background: selCourse===c.course_id ? '#1a1a18' : c.fromPlan ? '#f4f2ec' : '#fff',
                      color:      selCourse===c.course_id ? '#fff' : c.fromPlan ? '#999' : '#555',
                      borderColor:selCourse===c.course_id ? '#1a1a18' : '#e0ddd6' }}>
                    {c.course_id}
                    {c.course_name && <span style={{ fontSize:10, opacity:.6, marginLeft:4 }}>{c.course_name}</span>}
                  </button>
                ))}
                {visibleCourses.length === 0 && <p style={muted}>{filterSem ? 'ไม่มีวิชาในเทอมที่เลือก' : 'ยังไม่มีข้อมูลคะแนน'}</p>}
              </div>
            </>)
          })()}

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
  const [semester, setSemester]   = useState('')
  const [courses, setCourses]     = useState([])
  const [selCourse, setSelCourse] = useState(null)
  const [clos, setClos]           = useState([])
  const [availPlos, setAvailPlos] = useState([])
  const [newClo, setNewClo]       = useState('')
  const [editCc, setEditCc]       = useState(null)   // cc_id ที่กำลังแก้ข้อความ
  const [editText, setEditText]   = useState('')
  const [ploEditCc, setPloEditCc] = useState(null)   // cc_id ที่กำลังแก้ PLO mapping
  const [editPids, setEditPids]   = useState([])
  const [savingPlo, setSavingPlo] = useState(null)
  const [msg, setMsg]             = useState('')

  const loadCourses = async sem => {
    setSemester(sem); setSelCourse(null); setClos([]); setAvailPlos([])
    if (!sem) return
    const r = await api.get(`/curriculum/teacher/courses?${semQs(sem)}`)
    setCourses(r)
  }
  const pickCourse = async c => {
    setSelCourse(c); setClos([]); setMsg(''); setPloEditCc(null); setEditCc(null)
    const [cl, pl] = await Promise.all([
      api.get(`/curriculum/courses/${c.course_id}/clo`),
      api.get(`/curriculum/courses/${c.course_id}/available-plos`)
    ])
    setClos(cl); setAvailPlos(pl)
  }
  const reloadClos = async () => {
    const r = await api.get(`/curriculum/courses/${selCourse.course_id}/clo`)
    setClos(r)
  }

  const addClo = async () => {
    if (!newClo.trim()) return
    try {
      await api.post(`/curriculum/courses/${selCourse.course_id}/clo`, { clo_detail: newClo.trim() })
      setNewClo(''); setMsg('เพิ่ม CLO สำเร็จ'); await reloadClos()
    } catch (e) { setMsg(e.message) }
  }
  const saveCloText = async cc_id => {
    try {
      await api.put(`/curriculum/courses/clo/${cc_id}`, { clo_detail: editText.trim() })
      setEditCc(null); setMsg('แก้ไข CLO สำเร็จ'); await reloadClos()
    } catch (e) { setMsg(e.message) }
  }
  const delClo = async cc_id => {
    if (!window.confirm('ลบ CLO นี้?')) return
    try {
      await api.delete(`/curriculum/courses/clo/${cc_id}`)
      setMsg('ลบ CLO สำเร็จ'); await reloadClos()
    } catch (e) { setMsg(e.message) }
  }

  const openPloEditor = (cc_id, currentPids) => {
    if (ploEditCc === cc_id) { setPloEditCc(null); return }
    setPloEditCc(cc_id); setEditPids([...currentPids]); setEditCc(null)
  }
  const togglePid = pid => setEditPids(s => s.includes(pid) ? s.filter(p=>p!==pid) : [...s,pid])
  const savePloMapping = async cc_id => {
    setSavingPlo(cc_id)
    try {
      await api.put(`/curriculum/courses/clo/${cc_id}/plo`, { pids: editPids })
      setPloEditCc(null); setMsg('บันทึก PLO mapping สำเร็จ'); await reloadClos()
    } catch (e) { setMsg(e.message) }
    setSavingPlo(null)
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
          {availPlos.length === 0 && (
            <div style={{ padding:'8px 12px', background:'#fff8e0', borderRadius:8, fontSize:12,
              color:'#8a5c00', marginBottom:12 }}>
              ⚠ ยังไม่มี PLO ในหลักสูตรของวิชานี้ — ผู้รับผิดชอบหลักสูตรต้องเพิ่ม PLO ก่อนจึงจะเชื่อมได้
            </div>
          )}
          {msg && <MsgBox msg={msg}/>}
          {clos.length === 0 && <p style={muted}>ยังไม่มี CLO — เพิ่มด้านล่าง</p>}

          {clos.map(c => {
            const currentPids = (c.plo_links || []).map(p => p.pid)
            const isEditingPlo  = ploEditCc === c.cc_id
            const isEditingText = editCc    === c.cc_id
            return (
              <div key={c.cc_id} style={{ padding:'10px 0', borderBottom:'1px solid #f0ede4' }}>
                {/* ── หัว CLO ── */}
                <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
                  <div style={{ width:28, height:28, borderRadius:6, background:'#1a1a18',
                    color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:12, fontWeight:600, flexShrink:0 }}>
                    {c.clo_id}
                  </div>
                  <div style={{ flex:1 }}>
                    {isEditingText
                      ? <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                          <input style={{ flex:1, ...sel2 }} value={editText}
                            onChange={e => setEditText(e.target.value)}
                            onKeyDown={e => e.key==='Enter' && saveCloText(c.cc_id)}
                            autoFocus/>
                          <button onClick={() => saveCloText(c.cc_id)}
                            style={{ ...aBtn, padding:'6px 12px' }}>บันทึก</button>
                          <button onClick={() => setEditCc(null)}
                            style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18',
                              border:'1px solid #e0ddd6', padding:'6px 10px' }}>ยกเลิก</button>
                        </div>
                      : <p style={{ margin:0, fontSize:13 }}>
                          {c.clo_detail || <em style={{ color:'#bbb' }}>ยังไม่มีรายละเอียด</em>}
                        </p>}
                  </div>
                  {!isEditingText && (
                    <div style={{ display:'flex', gap:4, flexShrink:0 }}>
                      <button onClick={() => { setEditCc(c.cc_id); setEditText(c.clo_detail||''); setPloEditCc(null) }}
                        style={aBtn}>แก้ไข</button>
                      <button onClick={() => delClo(c.cc_id)}
                        style={{ ...aBtn, background:'#fdecea', color:'#b71c1c', borderColor:'#f5c6c6' }}>ลบ</button>
                    </div>
                  )}
                </div>

                {/* ── PLO mapping ── */}
                <div style={{ paddingLeft:38, marginTop:6 }}>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap', alignItems:'center' }}>
                    {currentPids.length > 0
                      ? (c.plo_links||[]).map(p => (
                          <span key={p.pid} style={{ fontSize:11, padding:'2px 8px', borderRadius:20,
                            background:'#4a6741', color:'#fff' }}>PLO {p.plo_id}</span>
                        ))
                      : <span style={{ fontSize:11, color:'#bbb' }}>ยังไม่เชื่อม PLO</span>}
                    {availPlos.length > 0 && (
                      <button onClick={() => openPloEditor(c.cc_id, currentPids)}
                        style={{ fontSize:11, padding:'2px 10px', borderRadius:20, cursor:'pointer',
                          border:'1px solid', background: isEditingPlo?'#1a1a18':'#f4f2ec',
                          color: isEditingPlo?'#fff':'#555', borderColor: isEditingPlo?'#1a1a18':'#e0ddd6' }}>
                        {isEditingPlo ? '✕ ยกเลิก' : '🔗 เชื่อม PLO'}
                      </button>
                    )}
                  </div>

                  {/* Inline PLO selector */}
                  {isEditingPlo && (
                    <div style={{ marginTop:8, padding:'10px 12px', background:'#f8f6f0',
                      borderRadius:8, border:'1px solid #e0ddd6' }}>
                      <div style={{ fontSize:12, color:'#666', marginBottom:8, fontWeight:500 }}>
                        เลือก PLO ที่ CLO {c.clo_id} นี้ครอบคลุม:
                      </div>
                      <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                        {availPlos.map(p => (
                          <label key={p.pid} style={{ display:'flex', gap:8, padding:'8px 10px',
                            borderRadius:8, border:'1px solid', cursor:'pointer', userSelect:'none',
                            background: editPids.includes(p.pid)?'#f0f7ef':'#fff',
                            borderColor: editPids.includes(p.pid)?'#4a6741':'#e0ddd6' }}>
                            <input type="checkbox" checked={editPids.includes(p.pid)}
                              onChange={() => togglePid(p.pid)}
                              style={{ marginTop:2, accentColor:'#4a6741', flexShrink:0 }}/>
                            <div>
                              <span style={{ fontSize:12, fontWeight:600,
                                color: editPids.includes(p.pid)?'#4a6741':'#1a1a18' }}>
                                PLO {p.plo_id}
                              </span>
                              <span style={{ fontSize:12, color:'#555', marginLeft:8 }}>
                                {p.plo_detail}
                              </span>
                              <span style={{ fontSize:11, color:'#aaa', marginLeft:6 }}>
                                (เกณฑ์ผ่าน {p.target_pct}%)
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                      <div style={{ display:'flex', gap:8, marginTop:10 }}>
                        <button onClick={() => savePloMapping(c.cc_id)}
                          disabled={savingPlo===c.cc_id}
                          style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741',
                            padding:'7px 18px', opacity: savingPlo===c.cc_id ? 0.6 : 1 }}>
                          {savingPlo===c.cc_id ? 'กำลังบันทึก…' : 'บันทึก'}
                        </button>
                        <button onClick={() => setPloEditCc(null)}
                          style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18',
                            border:'1px solid #e0ddd6', padding:'7px 14px' }}>
                          ยกเลิก
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {/* เพิ่ม CLO ใหม่ */}
          <div style={{ display:'flex', gap:8, marginTop:14, alignItems:'center' }}>
            <input style={{ flex:1, ...sel2 }} value={newClo}
              onChange={e => setNewClo(e.target.value)}
              onKeyDown={e => e.key==='Enter' && addClo()}
              placeholder="รายละเอียด CLO ข้อใหม่…"/>
            <button onClick={addClo}
              style={{ ...aBtn, padding:'8px 16px', whiteSpace:'nowrap' }}>+ เพิ่ม CLO</button>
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
      .then(list => { if (list.length) setSemester(semKey(list[0])) })
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (!semester) return
    api.get(`/curriculum/teacher/courses?${semQs(semester)}`).then(setCourses)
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

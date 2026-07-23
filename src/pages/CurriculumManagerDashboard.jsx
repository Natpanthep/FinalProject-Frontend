import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'

export default function CurriculumManagerDashboard() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState('plo')
  const tabs = [
    ['plo',     '🎯 จัดการ PLO'],
    ['courses', '📚 จัดการวิชา'],
    ['overview','📊 ภาพรวม PLO'],
  ]
  return (
    <div style={{ minHeight:'100vh', background:'#f4f2ec', fontFamily:'Sarabun,system-ui,sans-serif' }}>
      <header style={hdr}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={logo}>P</div>
          <span style={{ fontWeight:600, fontSize:15, color:'#1a1a18' }}>PLO Analytics</span>
          <span style={{ fontSize:12, padding:'2px 8px', background:'#4a6741', color:'#fff',
            borderRadius:20, marginLeft:4 }}>ผู้รับผิดชอบหลักสูตร</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <span style={{ fontSize:13, color:'#888' }}>{user?.display_name || user?.name}</span>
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
                  border:'none', borderLeft:tab===k?'3px solid #4a6741':'3px solid transparent',
                  cursor:'pointer', color:tab===k?'#1a1a18':'#666' }}>
                {label}
              </button>
            ))}
          </div>
        </nav>
        <div style={{ flex:1, minWidth:0 }}>
          {tab==='plo'      && <PLOManagementTab />}
          {tab==='courses'  && <CoursesTab />}
          {tab==='overview' && <PLOOverviewTab />}
        </div>
      </div>
    </div>
  )
}

// ── PLO Popup Modal ────────────────────────────────────────────
function PloModal({ course, plos, assignedPids, onClose, onSave }) {
  const [selected, setSelected] = useState([...assignedPids])
  const [saving, setSaving] = useState(false)
  const toggle = pid => setSelected(s => s.includes(pid) ? s.filter(p=>p!==pid) : [...s,pid])
  const save = async () => {
    setSaving(true)
    await onSave(course.course_id, selected)
    setSaving(false)
    onClose()
  }
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.4)', zIndex:100,
      display:'flex', alignItems:'center', justifyContent:'center' }}
      onClick={e => e.target===e.currentTarget && onClose()}>
      <div style={{ background:'#fff', borderRadius:14, padding:'1.5rem', width:480,
        maxWidth:'90vw', maxHeight:'80vh', overflow:'auto', boxShadow:'0 8px 32px rgba(0,0,0,.15)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
          <div>
            <h3 style={{ margin:0, fontSize:15, fontWeight:600 }}>PLO ของวิชา {course.course_id}</h3>
            <p style={{ margin:'4px 0 0', fontSize:12, color:'#888' }}>{course.course_name}</p>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', fontSize:18, cursor:'pointer', color:'#888' }}>✕</button>
        </div>
        {plos.length === 0
          ? <p style={muted}>ยังไม่มี PLO ในหลักสูตรนี้</p>
          : <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {plos.map(p => (
                <label key={p.pid} style={{ display:'flex', gap:10, padding:'10px 12px', borderRadius:8,
                  border:'1px solid', cursor:'pointer', userSelect:'none',
                  background: selected.includes(p.pid)?'#f0f7ef':'#fafaf8',
                  borderColor: selected.includes(p.pid)?'#4a6741':'#e0ddd6' }}>
                  <input type="checkbox" checked={selected.includes(p.pid)}
                    onChange={() => toggle(p.pid)} style={{ marginTop:2, accentColor:'#4a6741' }}/>
                  <div>
                    <div style={{ fontSize:13, fontWeight:500, color:selected.includes(p.pid)?'#4a6741':'#1a1a18' }}>
                      PLO {p.plo_id}
                    </div>
                    <div style={{ fontSize:12, color:'#666', marginTop:2 }}>{p.plo_detail}</div>
                    <div style={{ fontSize:11, color:'#aaa', marginTop:2 }}>เกณฑ์ผ่าน {p.target_pct}%</div>
                  </div>
                </label>
              ))}
            </div>}
        <div style={{ display:'flex', gap:8, marginTop:16, justifyContent:'flex-end' }}>
          <button onClick={onClose}
            style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6' }}>
            ยกเลิก
          </button>
          <button onClick={save} disabled={saving}
            style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741', padding:'8px 18px', opacity:saving?.7:1 }}>
            {saving ? 'กำลังบันทึก…' : 'บันทึก PLO'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Tab 1: จัดการวิชา ─────────────────────────────────────────
function CoursesTab() {
  const [curricula, setCurricula] = useState([])
  const [selCur, setSelCur]       = useState(null)
  const [plos, setPlos]           = useState([])
  const [courses, setCourses]     = useState([])
  const [teachers, setTeachers]   = useState([])
  const [msg, setMsg]             = useState('')
  const [search, setSearch]       = useState('')

  const [cForm, setCForm]     = useState({ course_id:'', course_name:'', credits:3, year_level:'', semester_no:'', teacher_id:'' })
  const [editCourse, setEditCourse] = useState(null)
  const [selPlos, setSelPlos] = useState([])
  const [coursePloMap, setCoursePloMap] = useState({})

  // PLO modal
  const [ploModal, setPloModal] = useState(null) // course object or null

  const xlsxRef = useRef()
  const [xlsxLoading, setXlsxLoading] = useState(false)

  useEffect(() => {
    api.get('/curriculum/manage/all').then(d => setCurricula(d.filter(c => c.is_active))).catch(console.error)
    api.get('/curriculum/manage/teachers').then(setTeachers).catch(console.error)
  }, [])

  const selectCur = async cur => {
    setSelCur(cur); setMsg(''); setEditCourse(null); setSelPlos([])
    setCoursePloMap({}); setSearch('')
    const [pl, co] = await Promise.all([
      api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/plo`),
      api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/courses`)
    ])
    setPlos(pl); setCourses(co)
  }

  const loadCoursePlo = async course_id => {
    if (coursePloMap[course_id] !== undefined) return
    const pids = await api.get(`/curriculum/manage/courses/${course_id}/plo`)
    setCoursePloMap(m => ({ ...m, [course_id]: pids }))
  }

  const openPloModal = async course => {
    await loadCoursePlo(course.course_id)
    setPloModal(course)
  }

  const savePloModal = async (course_id, pids) => {
    await api.put(`/curriculum/manage/courses/${course_id}/plo`, { pids })
    setCoursePloMap(m => ({ ...m, [course_id]: pids }))
    setMsg('บันทึก PLO สำหรับวิชาสำเร็จ')
  }

  const cf = k => e => setCForm({...cForm, [k]: e.target.value})
  const togglePlo = pid => setSelPlos(prev => prev.includes(pid) ? prev.filter(p => p !== pid) : [...prev, pid])

  const saveCourse = async () => {
    if (!cForm.course_id || !cForm.course_name) { setMsg('กรอก รหัสวิชา และ ชื่อวิชา'); return }
    try {
      if (editCourse) {
        await api.put(`/curriculum/manage/courses/${editCourse}`, {
          course_name: cForm.course_name, credits: Number(cForm.credits),
          year_level: cForm.year_level ? Number(cForm.year_level) : null,
          semester_no: cForm.semester_no ? Number(cForm.semester_no) : null,
          teacher_id: cForm.teacher_id ? Number(cForm.teacher_id) : null
        })
        await api.put(`/curriculum/manage/courses/${editCourse}/plo`, { pids: selPlos })
        setMsg('แก้ไขวิชาสำเร็จ'); setEditCourse(null)
      } else {
        await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`, {
          ...cForm, credits: Number(cForm.credits),
          year_level: cForm.year_level ? Number(cForm.year_level) : null,
          semester_no: cForm.semester_no ? Number(cForm.semester_no) : null,
          teacher_id: cForm.teacher_id ? Number(cForm.teacher_id) : null
        })
        if (selPlos.length) await api.put(`/curriculum/manage/courses/${cForm.course_id}/plo`, { pids: selPlos })
        setMsg('เพิ่มวิชาสำเร็จ')
      }
      setCForm({ course_id:'', course_name:'', credits:3, year_level:'', semester_no:'', teacher_id:'' })
      setSelPlos([])
      const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
      setCourses(co); setCoursePloMap({})
    } catch (e) { setMsg(e.message) }
  }

  const deleteCourse = async course_id => {
    if (!window.confirm('ลบวิชานี้? จะลบข้อมูลที่เกี่ยวข้องทั้งหมด')) return
    try {
      await api.delete(`/curriculum/manage/courses/${course_id}`)
      const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
      setCourses(co); setMsg('ลบวิชาสำเร็จ')
    } catch (e) { setMsg('ลบไม่สำเร็จ: ' + e.message) }
  }

  const importExcel = async () => {
    const file = xlsxRef.current?.files?.[0]
    if (!file || !selCur) return
    setXlsxLoading(true); setMsg('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch(`/api/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses/import`, {
        method:'POST',
        headers:{ Authorization:`Bearer ${localStorage.getItem('token')}` },
        body: fd
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Import failed')
      const skipped = (data.total || 0) - (data.saved || 0)
      setMsg(`นำเข้า ${data.saved} วิชาสำเร็จ${skipped > 0 ? ` (ข้าม ${skipped} แถว)` : ''}`)
      if (xlsxRef.current) xlsxRef.current.value = ''
      const co = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/courses`)
      setCourses(co)
    } catch (e) { setMsg(e.message) }
    setXlsxLoading(false)
  }

  const onKey = e => { if (e.key === 'Enter') saveCourse() }

  const filtered = search.trim()
    ? courses.filter(c =>
        c.course_id.toLowerCase().includes(search.toLowerCase()) ||
        c.course_name.toLowerCase().includes(search.toLowerCase()))
    : courses

  return (
    <div>
      {ploModal && (
        <PloModal
          course={ploModal}
          plos={plos}
          assignedPids={coursePloMap[ploModal.course_id] || []}
          onClose={() => setPloModal(null)}
          onSave={savePloModal}
        />
      )}

      <Card title="เลือกหลักสูตร">
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {curricula.map(c => (
            <button key={`${c.cur_id}-${c.cur_improve}`} onClick={() => selectCur(c)}
              style={{ padding:'8px 14px', fontSize:13, borderRadius:8, cursor:'pointer',
                border:'1px solid', textAlign:'left',
                background: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#fff',
                color:       selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#fff':'#333',
                borderColor: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#e0ddd6' }}>
              <div style={{ fontWeight:500 }}>{c.cud_name}</div>
              <div style={{ fontSize:11, opacity:.7 }}>พ.ศ.{c.cur_year}</div>
            </button>
          ))}
          {curricula.length === 0 && (
            <p style={muted}>ยังไม่มีหลักสูตรที่ใช้งาน (สพว. ต้องสร้างหลักสูตรก่อน)</p>
          )}
        </div>
      </Card>

      {selCur && (
        <>
          {msg && <MsgBox msg={msg} onClose={() => setMsg('')}/>}

          {/* ─ Excel Upload ─ */}
          <Card title="นำเข้าวิชาจาก Excel">
            <div style={{ background:'#f8f6f0', borderRadius:8, padding:'10px 12px', marginBottom:12, fontSize:12, color:'#555', lineHeight:1.7 }}>
              <div style={{ fontWeight:500, marginBottom:4 }}>คอลัมน์ที่รองรับ:</div>
              <table style={{ borderCollapse:'collapse', width:'100%' }}>
                <thead>
                  <tr style={{ color:'#888', borderBottom:'1px solid #e0ddd6' }}>
                    <th style={{ textAlign:'left', padding:'3px 8px', fontWeight:500 }}>ชื่อคอลัมน์</th>
                    <th style={{ textAlign:'left', padding:'3px 8px', fontWeight:500 }}>ความหมาย</th>
                    <th style={{ textAlign:'left', padding:'3px 8px', fontWeight:500 }}>ตัวอย่าง</th>
                    <th style={{ textAlign:'left', padding:'3px 8px', fontWeight:500 }}>บังคับ</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['รหัสวิชา / course_id','รหัสประจำวิชา','CS1373','✓'],
                    ['ชื่อวิชา / course_name','ชื่อวิชาภาษาไทย/อังกฤษ','ทักษะการเขียนโปรแกรม','✓'],
                    ['หน่วยกิต / credits','จำนวนหน่วยกิต','3',''],
                    ['ชั้นปี / year_level','ชั้นปีที่ควรเรียน (1-4)','1',''],
                    ['ภาคการศึกษา / semester_no','ภาคที่ควรเรียน (1 หรือ 2)','1',''],
                    ['อาจารย์ผู้รับผิดชอบ / teacher_name','ชื่ออาจารย์ตรงกับในระบบ','รศ.ดร.สมศักดิ์ วิทยาการ',''],
                  ].map(([col,desc,ex,req]) => (
                    <tr key={col} style={{ borderBottom:'1px solid #f0ede4' }}>
                      <td style={{ padding:'3px 8px', fontFamily:'monospace', color:'#4a6741', fontSize:11 }}>{col}</td>
                      <td style={{ padding:'3px 8px', color:'#555' }}>{desc}</td>
                      <td style={{ padding:'3px 8px', color:'#888', fontStyle:'italic' }}>{ex}</td>
                      <td style={{ padding:'3px 8px', color:req?'#e04':'#aaa' }}>{req||'ไม่บังคับ'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
              <input type="file" ref={xlsxRef} accept=".xlsx,.xls"
                style={{ fontSize:13, flex:1, minWidth:200 }}/>
              <button onClick={importExcel} disabled={xlsxLoading}
                style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741',
                  padding:'8px 16px', whiteSpace:'nowrap', opacity:xlsxLoading?.6:1 }}>
                {xlsxLoading ? '⏳ กำลังนำเข้า…' : '📥 นำเข้า Excel'}
              </button>
            </div>
          </Card>

          {/* ─ Add / Edit Course Form ─ */}
          <Card title={`${editCourse ? 'แก้ไข' : 'เพิ่ม'} วิชา — ${selCur.cud_name}`}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div>
                <label style={lbl}>รหัสวิชา <span style={{ color:'#e04' }}>*</span></label>
                <input style={sel2} value={cForm.course_id} onChange={cf('course_id')} onKeyDown={onKey}
                  placeholder="CS1373" disabled={!!editCourse}/>
              </div>
              <div>
                <label style={lbl}>หน่วยกิต</label>
                <input style={sel2} type="number" min="1" max="9" value={cForm.credits}
                  onChange={cf('credits')} onKeyDown={onKey}/>
              </div>
              <div style={{ gridColumn:'1/-1' }}>
                <label style={lbl}>ชื่อวิชา <span style={{ color:'#e04' }}>*</span></label>
                <input style={sel2} value={cForm.course_name} onChange={cf('course_name')} onKeyDown={onKey}
                  placeholder="ทักษะการเขียนโปรแกรมคอมพิวเตอร์"/>
              </div>
              <div style={{ gridColumn:'1/-1' }}>
                <label style={lbl}>อาจารย์ผู้รับผิดชอบ</label>
                <select style={sel2} value={cForm.teacher_id} onChange={cf('teacher_id')}>
                  <option value="">-- ไม่กำหนด --</option>
                  {teachers.map(t => (
                    <option key={t.teacher_id} value={t.teacher_id}>
                      {t.teacher_name}{t.department ? ` (${t.department})` : ''}
                    </option>
                  ))}
                </select>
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

              {plos.length > 0 && (
                <div style={{ gridColumn:'1/-1' }}>
                  <label style={lbl}>PLO ที่วิชานี้ครอบคลุม</label>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                    {plos.map(p => (
                      <label key={p.pid} style={{ display:'flex', alignItems:'center', gap:4,
                        padding:'4px 10px', borderRadius:20, fontSize:12, cursor:'pointer',
                        border:'1px solid', userSelect:'none',
                        background: selPlos.includes(p.pid) ? '#4a6741' : '#f4f2ec',
                        color:      selPlos.includes(p.pid) ? '#fff' : '#555',
                        borderColor:selPlos.includes(p.pid) ? '#4a6741' : '#e0ddd6' }}>
                        <input type="checkbox" checked={selPlos.includes(p.pid)}
                          onChange={() => togglePlo(p.pid)} style={{ display:'none' }}/>
                        PLO{p.plo_id}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display:'flex', gap:8, marginTop:12 }}>
              <button onClick={saveCourse}
                style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741', padding:'8px 18px' }}>
                {editCourse ? 'บันทึก' : 'เพิ่มวิชา'}
              </button>
              {editCourse && (
                <button onClick={() => {
                  setEditCourse(null)
                  setCForm({ course_id:'', course_name:'', credits:3, year_level:'', semester_no:'', teacher_id:'' })
                  setSelPlos([])
                }} style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6' }}>
                  ยกเลิก
                </button>
              )}
            </div>
          </Card>

          {/* ─ Course List ─ */}
          <Card title={`วิชาทั้งหมด (${courses.length} วิชา)`}>
            {/* Search */}
            <div style={{ marginBottom:12 }}>
              <input style={{ ...sel2, maxWidth:320 }} placeholder="🔍 ค้นหา รหัสวิชา หรือ ชื่อวิชา…"
                value={search} onChange={e => setSearch(e.target.value)}/>
            </div>

            {[1,2,3,4,'เลือก'].map(y => {
              const yearCourses = filtered.filter(c => (c.year_level ?? 'เลือก') === y)
              if (!yearCourses.length) return null
              return (
                <div key={y} style={{ marginBottom:16 }}>
                  <div style={{ fontSize:13, fontWeight:500, marginBottom:6,
                    paddingBottom:4, borderBottom:'1px solid #eae8e0' }}>
                    {y === 'เลือก' ? '📚 วิชาเลือก / ไม่กำหนดปี' : `ชั้นปีที่ ${y}`}
                  </div>
                  {[1,2,null].map(sem => {
                    const semCourses = yearCourses.filter(c => (c.semester_no ?? null) === sem)
                    if (!semCourses.length) return null
                    return (
                      <div key={sem ?? 'x'} style={{ marginBottom:10 }}>
                        <div style={{ fontSize:12, color:'#888', marginBottom:4 }}>
                          {sem ? `ภาคที่ ${sem}` : 'ไม่กำหนดภาค'}
                        </div>
                        {semCourses.map(c => (
                          <div key={c.course_id} style={{ display:'flex', alignItems:'center', gap:8,
                            padding:'7px 0', borderBottom:'1px solid #f8f6f0' }}>
                            <span style={{ fontSize:12, fontWeight:500, minWidth:72 }}>{c.course_id}</span>
                            <span style={{ fontSize:12, flex:1 }}>{c.course_name}</span>
                            <span style={{ fontSize:11, color:'#aaa' }}>{c.credits} หน่วยกิต</span>
                            <span style={{ fontSize:11, color:'#bbb' }}>{c.clo_count||0} CLO</span>
                            {c.teacher_name && (
                              <span style={{ fontSize:11, color:'#4a6741', background:'#f0f7ef',
                                padding:'2px 7px', borderRadius:20, whiteSpace:'nowrap' }}>
                                👤 {c.teacher_name}
                              </span>
                            )}
                            <button onClick={() => openPloModal(c)}
                              style={{ ...smBtn, background:'#e8f4e8', color:'#4a6741', borderColor:'#c0ddc0' }}>
                              🎯 PLO
                              {coursePloMap[c.course_id]?.length > 0 &&
                                <span style={{ marginLeft:4, background:'#4a6741', color:'#fff',
                                  borderRadius:20, padding:'0 5px', fontSize:10 }}>
                                  {coursePloMap[c.course_id].length}
                                </span>}
                            </button>
                            <button onClick={async () => {
                              try {
                                setEditCourse(c.course_id)
                                setCForm({ course_id:c.course_id, course_name:c.course_name,
                                  credits:c.credits, year_level:String(c.year_level||''),
                                  semester_no:String(c.semester_no||''), teacher_id:String(c.teacher_id||'') })
                                const pids = await api.get(`/curriculum/manage/courses/${c.course_id}/plo`)
                                setSelPlos(pids)
                                window.scrollTo({ top:0, behavior:'smooth' })
                              } catch (e) { alert('โหลดข้อมูลไม่สำเร็จ: ' + e.message) }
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
            {filtered.length === 0 && (
              <p style={muted}>{search ? 'ไม่พบวิชาที่ค้นหา' : 'ยังไม่มีวิชา'}</p>
            )}
          </Card>
        </>
      )}
    </div>
  )
}

// ── Tab 2: จัดการ PLO ─────────────────────────────────────────
function PLOManagementTab() {
  const [curricula, setCurricula] = useState([])
  const [selCur, setSelCur]       = useState(null)
  const [plos, setPlos]           = useState([])
  const [form, setForm]           = useState({ plo_detail:'', target_pct:60 })
  const [editPlo, setEditPlo]     = useState(null)
  const [msg, setMsg]             = useState('')

  useEffect(() => {
    api.get('/curriculum/manage/all').then(d => setCurricula(d.filter(c => c.is_active))).catch(console.error)
  }, [])

  const loadPlos = async cur => {
    setSelCur(cur); setMsg(''); setEditPlo(null); setForm({ plo_detail:'', target_pct:60 })
    const pl = await api.get(`/curriculum/manage/${cur.cur_id}/${cur.cur_improve}/plo`)
    setPlos(pl)
  }

  const savePlo = async () => {
    if (!form.plo_detail) { setMsg('กรอกรายละเอียด PLO'); return }
    try {
      if (editPlo) {
        await api.put(`/curriculum/manage/plo/${editPlo}`, {
          plo_detail: form.plo_detail, target_pct: Number(form.target_pct)
        })
        setMsg('แก้ไข PLO สำเร็จ'); setEditPlo(null)
      } else {
        await api.post(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`, {
          plo_detail: form.plo_detail, target_pct: Number(form.target_pct)
        })
        setMsg('เพิ่ม PLO สำเร็จ')
      }
      setForm({ plo_detail:'', target_pct:60 })
      const pl = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`)
      setPlos(pl)
    } catch (e) { setMsg(e.message) }
  }

  const deletePlo = async pid => {
    if (!window.confirm('ลบ PLO นี้? จะลบการผูกกับวิชาและคะแนนที่เกี่ยวข้องด้วย')) return
    try {
      await api.delete(`/curriculum/manage/plo/${pid}`)
      const pl = await api.get(`/curriculum/manage/${selCur.cur_id}/${selCur.cur_improve}/plo`)
      setPlos(pl); setMsg('ลบ PLO สำเร็จ')
    } catch (e) { setMsg('ลบไม่สำเร็จ: ' + e.message) }
  }

  const onKey = e => { if (e.key === 'Enter') savePlo() }

  return (
    <div>
      <Card title="เลือกหลักสูตร">
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {curricula.map(c => (
            <button key={`${c.cur_id}-${c.cur_improve}`} onClick={() => loadPlos(c)}
              style={{ padding:'8px 14px', fontSize:13, borderRadius:8, cursor:'pointer',
                border:'1px solid', textAlign:'left',
                background: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#fff',
                color:       selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#fff':'#333',
                borderColor: selCur?.cur_id===c.cur_id&&selCur?.cur_improve===c.cur_improve?'#4a6741':'#e0ddd6' }}>
              <div style={{ fontWeight:500 }}>{c.cud_name}</div>
              <div style={{ fontSize:11, opacity:.7 }}>พ.ศ.{c.cur_year}</div>
            </button>
          ))}
          {curricula.length === 0 && <p style={muted}>ยังไม่มีหลักสูตรที่ใช้งาน</p>}
        </div>
      </Card>

      {selCur && (
        <>
          {msg && <MsgBox msg={msg} onClose={() => setMsg('')}/>}
          <Card title={`${editPlo ? 'แก้ไข' : 'เพิ่ม'} PLO — ${selCur.cud_name}`}>
            <p style={{ fontSize:12, color:'#888', margin:'0 0 10px' }}>
              ลำดับ PLO จะถูกกำหนดอัตโนมัติ (ปัจจุบัน {plos.length} ข้อ)
            </p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 100px', gap:10, alignItems:'end' }}>
              <div>
                <label style={lbl}>รายละเอียด PLO</label>
                <input style={sel2} value={form.plo_detail}
                  onChange={e => setForm({...form, plo_detail:e.target.value})}
                  onKeyDown={onKey} placeholder="เช่น มีความรู้และทักษะด้านวิทยาการคอมพิวเตอร์…"/>
              </div>
              <div>
                <label style={lbl}>เกณฑ์ผ่าน %</label>
                <input style={sel2} type="number" min="0" max="100"
                  value={form.target_pct}
                  onChange={e => setForm({...form, target_pct:e.target.value})}
                  onKeyDown={onKey}/>
              </div>
            </div>
            <div style={{ display:'flex', gap:8, marginTop:12 }}>
              <button onClick={savePlo}
                style={{ ...aBtn, background:'#4a6741', borderColor:'#4a6741', padding:'8px 18px' }}>
                {editPlo ? 'บันทึก' : 'เพิ่ม PLO'}
              </button>
              {editPlo && (
                <button onClick={() => { setEditPlo(null); setForm({plo_detail:'',target_pct:60}) }}
                  style={{ ...aBtn, background:'#f4f2ec', color:'#1a1a18', border:'1px solid #e0ddd6' }}>
                  ยกเลิก
                </button>
              )}
            </div>
          </Card>

          <Card title={`PLO ทั้งหมด (${plos.length} ข้อ)`}>
            {plos.length === 0
              ? <p style={muted}>ยังไม่มี PLO — กรอกข้อมูลด้านบนแล้วกด "เพิ่ม PLO"</p>
              : plos.map(p => (
                  <div key={p.pid} style={{ display:'flex', alignItems:'flex-start', gap:10,
                    padding:'10px 0', borderBottom:'1px solid #f0ede4' }}>
                    <div style={{ width:28, height:28, borderRadius:6, background:'#4a6741',
                      color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
                      fontSize:12, fontWeight:600, flexShrink:0 }}>
                      {p.plo_id}
                    </div>
                    <div style={{ flex:1 }}>
                      <p style={{ margin:0, fontSize:13 }}>{p.plo_detail}</p>
                      <span style={{ fontSize:11, color:'#888' }}>เกณฑ์ผ่าน {p.target_pct}%</span>
                    </div>
                    <div style={{ display:'flex', gap:4, flexShrink:0 }}>
                      <button onClick={() => {
                        setEditPlo(p.pid)
                        setForm({ plo_detail:p.plo_detail, target_pct:p.target_pct })
                        window.scrollTo({ top:0, behavior:'smooth' })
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
    </div>
  )
}

// ── Tab 3: ภาพรวม PLO ─────────────────────────────────────────
function PLOOverviewTab() {
  const [curricula, setCurricula] = useState([])
  const [selCur, setSelCur]       = useState('')
  const [students, setStudents]   = useState([])
  const [loading, setLoading]     = useState(false)

  useEffect(() => { api.get('/curriculum').then(setCurricula).catch(console.error) }, [])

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
              <tr>{['รหัส','ชื่อ','ปีเข้า','PLO ผ่าน','ทั้งหมด','ความสมบูรณ์',''].map(h => (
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
                        ? <span style={chip('green')}>🎓 ครบ</span>
                        : pct>=75
                        ? <span style={chip('amber')}>📈 ใกล้ครบ</span>
                        : <span style={chip('red')}>📚 กำลังพัฒนา</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {!loading && students.length === 0 && selCur && <p style={muted}>ไม่พบข้อมูลนักศึกษา</p>}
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
const chip = c => ({ fontSize:11, padding:'2px 8px', borderRadius:20,
  background:c==='green'?'#e6f4e8':c==='amber'?'#fff4e0':'#fdecea',
  color:c==='green'?'#2a6b35':c==='amber'?'#8a5c00':'#b71c1c' })

const hdr   = { background:'#fff', borderBottom:'1px solid #eae8e0', padding:'0 2rem', height:56,
  display:'flex', alignItems:'center', justifyContent:'space-between', position:'sticky', top:0, zIndex:10 }
const logo  = { width:30, height:30, background:'#4a6741', borderRadius:6, display:'flex',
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

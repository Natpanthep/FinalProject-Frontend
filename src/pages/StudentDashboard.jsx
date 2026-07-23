import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'

export default function StudentDashboard() {
  const { user, logout } = useAuth()
  const [data, setData]       = useState(null)
  const [plan, setPlan]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab]         = useState('plo')
  const [selCourse, setSelCourse] = useState(null)

  useEffect(() => {
    if (!user?.stid && !user?.user_ref) return
    const stid = user.stid || user.user_ref
    api.get(`/plo/student/${stid}`).then(d => {
      setData(d)
      if (d.student?.cur_id) {
        api.get(`/curriculum/${d.student.cur_id}/${d.student.cur_improve}/plan`)
          .then(setPlan).catch(() => {})
      }
    }).catch(console.error).finally(() => setLoading(false))
  }, [user])

  if (loading) return <Shell user={user} logout={logout}><Spin /></Shell>
  if (!data)   return <Shell user={user} logout={logout}><p style={s.muted}>ไม่พบข้อมูล</p></Shell>

  const { student, plo, clo, register = [] } = data

  // ── Stats ──────────────────────────────────────────────────────
  const passedPLO = plo.filter(p => p.is_passed).length
  const doneCourses = register.filter(r => r.grade && r.grade !== 'W')
  const gpCourses = doneCourses.filter(r => r.grade_point != null)
  const totalCredits = gpCourses.reduce((s, r) => s + Number(r.credits || 0), 0)
  const weightedGP   = gpCourses.reduce((s, r) => s + Number(r.grade_point) * Number(r.credits || 0), 0)
  const gpa = totalCredits ? (weightedGP / totalCredits).toFixed(2) : '—'

  // ── Course map (for plan tab) ──────────────────────────────────
  const regByCode = register.reduce((m, r) => {
    if (!m[r.course_id] || (r.grade && !m[r.course_id].grade)) m[r.course_id] = r
    return m
  }, {})

  // ── CLO by course ─────────────────────────────────────────────
  const byCourse = clo.reduce((acc, c) => {
    if (!acc[c.course_id]) acc[c.course_id] = { course_id: c.course_id, course_name: c.course_name, clos: [] }
    acc[c.course_id].clos.push(c); return acc
  }, {})

  // ── Radar data ────────────────────────────────────────────────
  const radarScores = plo.map(p => parseFloat(p.plo_pct) || 0)
  const radarLabels = plo.map(p => `PLO ${p.plo_id}`)

  const switchTab = (k) => { setTab(k); setSelCourse(null) }

  return (
    <Shell user={user} logout={logout}>

      {/* ── Student info bar ── */}
      <div style={s.infoBar}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 600, color: '#1a1a18', marginBottom: 2 }}>
            {student.st_name}
          </div>
          <div style={{ fontSize: 12, color: '#888' }}>{student.curriculum_name}</div>
        </div>
        <div style={s.metaRow}>
          {[
            ['รหัส', student.stid],
            ['ปีที่เข้า', student.intake_year],
          ].map(([l, v]) => (
            <div key={l} style={s.metaItem}>
              <span style={s.metaLabel}>{l}</span>
              <span style={s.metaVal}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <span style={{
            fontSize: 13, fontWeight: 600, padding: '6px 14px', borderRadius: 20,
            background: passedPLO === plo.length ? '#e4f3ec' : '#f4f2ec',
            color: passedPLO === plo.length ? '#1a6b42' : '#1a1a18',
          }}>
            ผ่าน PLO {passedPLO}/{plo.length}
          </span>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div style={s.statGrid}>
        {[
          { label: 'PLO ผ่าน', val: `${passedPLO}/${plo.length}`, sub: `เกณฑ์ ≥ 60%`, color: passedPLO >= plo.length * .6 ? '#1a6b42' : '#1a1a18' },
          { label: 'เกรดเฉลี่ย', val: gpa, sub: `${gpCourses.length} วิชาที่มีเกรด`, color: '#1D4B8C' },
          { label: 'หน่วยกิตสะสม', val: totalCredits || '—', sub: 'วิชาที่เสร็จแล้ว', color: '#1a1a18' },
          { label: 'วิชาที่ลงทะเบียน', val: register.length, sub: `${doneCourses.length} เสร็จ · ${register.length - doneCourses.length} กำลังเรียน`, color: '#1a1a18' },
        ].map(({ label, val, sub, color }) => (
          <div key={label} style={s.statCard}>
            <div style={s.statLabel}>{label}</div>
            <div style={{ ...s.statVal, color }}>{val}</div>
            <div style={s.statSub}>{sub}</div>
          </div>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div style={s.tabs}>
        {[['plo', '📊 PLO รวม'], ['plan', '📅 แผนการศึกษา'], ['clo', '📚 CLO รายวิชา']].map(([k, label]) => (
          <button key={k} onClick={() => switchTab(k)} style={{
            ...s.tabBtn,
            color: tab === k ? '#1a1a18' : '#888',
            borderBottom: tab === k ? '2px solid #1a1a18' : '2px solid transparent',
          }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── PLO Tab ── */}
      {tab === 'plo' && (
        <>
          <Card title="กราฟแมงมุม PLO">
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div style={{ flex: '0 0 260px' }}>
                <RadarSVG scores={radarScores} labels={radarLabels} />
              </div>
              <div style={{ flex: 1, minWidth: 180, paddingTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#444', marginBottom: 10 }}>คำอธิบาย</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: '#888' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 20, height: 2, background: '#1D4B8C', borderRadius: 1 }} />
                    ระดับของคุณ
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 20, height: 0, borderTop: '2px dashed #e8a020' }} />
                    เกณฑ์ขั้นต่ำ (60%)
                  </div>
                </div>
                <div style={{ marginTop: 14, borderTop: '1px solid #eae8e0', paddingTop: 12 }}>
                  {plo.map(p => (
                    <div key={p.pid} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                      <div style={{
                        width: 18, height: 18, borderRadius: 4, background: '#1D4B8C',
                        color: '#fff', fontSize: 10, fontWeight: 700, flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>{p.plo_id}</div>
                      <span style={{ fontSize: 11, color: '#666', lineHeight: 1.3 }}>
                        {p.plo_detail?.slice(0, 40)}{p.plo_detail?.length > 40 ? '…' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card title="รายละเอียด PLO">
            {plo.map(p => <PLORow key={p.pid} p={p} />)}
          </Card>
        </>
      )}

      {/* ── Plan Tab ── */}
      {tab === 'plan' && (
        <Card title="แผนการศึกษา">
          {plan ? Object.entries(plan.plan).sort(([a], [b]) => {
            const na = a === 'เลือก' ? 99 : Number(a)
            const nb = b === 'เลือก' ? 99 : Number(b)
            return na - nb
          }).map(([year, sems]) => (
            <div key={year} style={{ marginBottom: 20 }}>
              <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 10px', color: '#888',
                textTransform: 'uppercase', letterSpacing: '.4px',
                paddingBottom: 6, borderBottom: '1px solid #eae8e0' }}>
                {year === 'เลือก' ? 'วิชาเลือก' : `ชั้นปีที่ ${year}`}
              </h4>
              {Object.entries(sems).sort(([a], [b]) => {
                const na = a === 'เลือก' ? 99 : Number(a)
                const nb = b === 'เลือก' ? 99 : Number(b)
                return na - nb
              }).map(([sem, courses]) => (
                <div key={sem} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: '#aaa', marginBottom: 6 }}>
                    {sem === 'เลือก' ? 'เทอมเลือกได้' : `ภาคการศึกษาที่ ${sem}`}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    {courses.map(c => {
                      const reg = regByCode[c.course_id]
                      const done = reg?.grade && reg.grade !== 'W'
                      const inProg = reg && !reg.grade
                      return (
                        <div key={c.course_id}
                          onClick={() => { setSelCourse(c.course_id); switchTab('clo') }}
                          style={{
                            padding: '7px 10px', borderRadius: 8, fontSize: 12,
                            border: '1px solid', cursor: 'pointer',
                            background: done ? '#f0faf4' : inProg ? '#eef5ff' : '#fafaf8',
                            borderColor: done ? '#a8d5b0' : inProg ? '#b8d0ee' : '#e0ddd6',
                          }}>
                          <div style={{ fontWeight: 600, color: '#1D4B8C', fontSize: 11 }}>{c.course_id}</div>
                          <div style={{ color: '#333', marginTop: 1, lineHeight: 1.3 }}>{c.course_name}</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, alignItems: 'center' }}>
                            <span style={{ fontSize: 10, color: '#aaa' }}>{c.credits} หน่วยกิต</span>
                            {done && <GradeBadge grade={reg.grade} />}
                            {inProg && <span style={{ fontSize: 10, fontWeight: 600, color: '#1D4B8C', background: '#E6EDF8', padding: '1px 6px', borderRadius: 4 }}>กำลังเรียน</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )) : <p style={s.muted}>ไม่พบแผนการศึกษา</p>}
        </Card>
      )}

      {/* ── CLO Tab ── */}
      {tab === 'clo' && (
        <Card title="คะแนน CLO รายวิชา">
          {Object.keys(byCourse).length === 0
            ? <p style={s.muted}>ยังไม่มีข้อมูลคะแนน CLO</p>
            : (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                  {Object.values(byCourse).map(c => (
                    <button key={c.course_id} onClick={() => setSelCourse(c.course_id)}
                      style={{
                        padding: '5px 12px', fontSize: 12, borderRadius: 20, cursor: 'pointer',
                        border: '1px solid', fontWeight: selCourse === c.course_id ? 600 : 400,
                        background: selCourse === c.course_id ? '#1a1a18' : '#fff',
                        color: selCourse === c.course_id ? '#fff' : '#555',
                        borderColor: selCourse === c.course_id ? '#1a1a18' : '#e0ddd6',
                      }}>
                      {c.course_id}
                    </button>
                  ))}
                </div>
                {selCourse
                  ? <CLODetail course={byCourse[selCourse]} />
                  : <p style={s.muted}>เลือกวิชาเพื่อดูคะแนน CLO</p>
                }
              </>
            )
          }
        </Card>
      )}

    </Shell>
  )
}

// ── CLO Detail (uses data.clo already fetched) ─────────────────
function CLODetail({ course }) {
  if (!course?.clos?.length) return <p style={{ fontSize: 13, color: '#aaa', padding: '8px 0' }}>ยังไม่มีคะแนน CLO</p>

  const closByLatest = course.clos.reduce((acc, c) => {
    if (!acc[c.clo_id] || c.semester > acc[c.clo_id].semester) acc[c.clo_id] = c
    return acc
  }, {})
  const clos = Object.values(closByLatest).sort((a, b) => a.clo_id - b.clo_id)

  return (
    <div>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, color: '#1a1a18' }}>
        {course.course_name}
      </div>
      {clos.map(c => {
        const pct = Math.round(parseFloat(c.clo_score) || 0)
        const pass = pct >= 60
        const barColor = pct >= 70 ? '#1a6b42' : pct >= 60 ? '#1D4B8C' : pct >= 50 ? '#e8a020' : '#d44'
        return (
          <div key={c.clo_id} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
              <span style={{ fontSize: 13, fontWeight: 500 }}>CLO {c.clo_id}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: '#aaa', fontVariantNumeric: 'tabular-nums' }}>
                  {parseFloat(c.clo_raw).toFixed(0)}/{parseFloat(c.clo_max).toFixed(0)} คะแนน
                </span>
                <span style={{ fontSize: 14, fontWeight: 700, color: barColor, minWidth: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {pct}%
                </span>
                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 600,
                  background: pass ? '#e4f3ec' : '#fdecea', color: pass ? '#1a6b42' : '#b71c1c' }}>
                  {pass ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}
                </span>
              </div>
            </div>
            <p style={{ fontSize: 11, color: '#888', margin: '0 0 5px', lineHeight: 1.4 }}>{c.clo_detail}</p>
            <div style={{ height: 7, background: '#eae8e0', borderRadius: 4, position: 'relative' }}>
              <div style={{ position: 'absolute', inset: 0, width: `${Math.min(pct, 100)}%`,
                borderRadius: 4, background: barColor, transition: 'width .5s' }} />
              <div style={{ position: 'absolute', top: -2, bottom: -2, left: '60%',
                width: 2, borderRadius: 1, background: '#e8a020', opacity: .5 }} />
            </div>
            <div style={{ fontSize: 11, color: '#ccc', textAlign: 'right', marginTop: 2 }}>ภาค {c.semester}</div>
          </div>
        )
      })}
    </div>
  )
}

// ── Radar SVG ──────────────────────────────────────────────────
function RadarSVG({ scores, labels }) {
  const N = scores.length
  if (!N) return null
  const cx = 130, cy = 130, R = 96

  function polar(i, r) {
    const a = (i / N) * 2 * Math.PI - Math.PI / 2
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  function toPath(pts) {
    return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ' Z'
  }

  const gridLevels = [25, 50, 75, 100]
  const targetR = R * 60 / 100
  const dataPts  = scores.map((sc, i) => polar(i, R * Math.min(sc, 100) / 100))
  const targetPts = scores.map((_, i) => polar(i, targetR))

  return (
    <svg viewBox="0 0 260 260" style={{ width: '100%', display: 'block' }}>
      {/* Grid rings */}
      {gridLevels.map(lv => {
        const pts = Array.from({ length: N }, (_, i) => polar(i, R * lv / 100))
        return <polygon key={lv} points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
          fill="none" stroke="#e8e6de" strokeWidth="1" />
      })}
      {/* Spokes */}
      {Array.from({ length: N }, (_, i) => {
        const [x, y] = polar(i, R)
        return <line key={i} x1={cx} y1={cy} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="#e8e6de" strokeWidth="1" />
      })}
      {/* Target (60%) ring */}
      <polygon
        points={targetPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none" stroke="#e8a020" strokeWidth="1.5" strokeDasharray="4 3" opacity=".7"
      />
      {/* Data polygon */}
      <polygon
        points={dataPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="rgba(29,75,140,.14)" stroke="#1D4B8C" strokeWidth="2"
      />
      {/* Dots */}
      {dataPts.map(([x, y], i) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="3.5" fill="#1D4B8C" />)}
      {/* Labels */}
      {Array.from({ length: N }, (_, i) => {
        const [x, y] = polar(i, R + 20)
        const anchor = x < cx - 5 ? 'end' : x > cx + 5 ? 'start' : 'middle'
        return (
          <text key={i} x={x.toFixed(1)} y={(y + 4).toFixed(1)}
            textAnchor={anchor} fill="#888" fontSize="10">{labels[i]}</text>
        )
      })}
      {/* % hint */}
      <text x={cx} y={cy - R - 4} textAnchor="middle" fill="#ccc" fontSize="9">100%</text>
    </svg>
  )
}

// ── PLO Row ────────────────────────────────────────────────────
function PLORow({ p }) {
  const pct    = parseFloat(p.plo_pct) || 0
  const target = parseFloat(p.target_pct) || 60
  const pass   = p.is_passed
  const noData = !p.total_clo

  const barColor = pass ? '#1a6b42' : pct >= target * .7 ? '#e8a020' : '#d44'
  const pillStyle = noData
    ? { background: '#f4f2ec', color: '#aaa' }
    : pass
      ? { background: '#e4f3ec', color: '#1a6b42' }
      : { background: '#fdecea', color: '#b71c1c' }

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3, alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 22, height: 22, borderRadius: 5, background: '#1D4B8C', color: '#fff',
            fontSize: 11, fontWeight: 700, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {p.plo_id}
          </div>
          <span style={{ fontSize: 13, fontWeight: 500, color: '#1a1a18' }}>PLO {p.plo_id}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {!noData && <span style={{ fontSize: 11, color: '#aaa' }}>CLO {p.passed_clo}/{p.total_clo}</span>}
          <span style={{ fontSize: 14, fontWeight: 700, color: noData ? '#ccc' : barColor, minWidth: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {noData ? '—' : `${Math.round(pct)}%`}
          </span>
          <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 20, fontWeight: 600, ...pillStyle }}>
            {noData ? 'ยังไม่มีข้อมูล' : pass ? '✓ ผ่าน' : '✗ ไม่ผ่าน'}
          </span>
        </div>
      </div>
      <p style={{ fontSize: 12, color: '#888', margin: '0 0 5px 29px', lineHeight: 1.5 }}>{p.plo_detail}</p>
      <div style={{ height: 7, background: '#eae8e0', borderRadius: 4, position: 'relative', overflow: 'visible' }}>
        <div style={{ position: 'absolute', inset: 0, width: `${Math.min(pct, 100)}%`,
          borderRadius: 4, background: barColor, opacity: noData ? .25 : 1, transition: 'width .5s' }} />
        <div style={{ position: 'absolute', top: -2, bottom: -2, left: `${target}%`,
          width: 2, borderRadius: 1, background: '#e8a020', opacity: .6 }} />
      </div>
      <div style={{ textAlign: 'right', marginTop: 3 }}>
        <span style={{ fontSize: 11, color: '#ccc' }}>เกณฑ์ {target}%</span>
      </div>
    </div>
  )
}

// ── Grade badge ────────────────────────────────────────────────
const GRADE_COLORS = {
  'A':  { bg: '#e4f3ec', color: '#1a6b42' },
  'B+': { bg: '#E4EEF8', color: '#1D4B8C' },
  'B':  { bg: '#E6EEF8', color: '#2A5080' },
  'C+': { bg: '#FFF3DC', color: '#7A5000' },
  'C':  { bg: '#FFF0CC', color: '#7A4800' },
  'D+': { bg: '#fdecea', color: '#b71c1c' },
  'D':  { bg: '#fdecea', color: '#922020' },
  'F':  { bg: '#fdecea', color: '#b71c1c' },
}
function GradeBadge({ grade }) {
  const c = GRADE_COLORS[grade] || { bg: '#f4f2ec', color: '#555' }
  return (
    <span style={{ fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 4, ...c }}>
      {grade}
    </span>
  )
}

// ── Shell / Card / Spin ────────────────────────────────────────
function Shell({ user, logout, children }) {
  return (
    <div style={{ minHeight: '100vh', background: '#f4f2ec', fontFamily: 'Sarabun,system-ui,sans-serif' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #eae8e0', padding: '0 2rem', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 30, height: 30, background: '#1a1a18', borderRadius: 6, display: 'flex',
            alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 13, fontWeight: 700 }}>P</div>
          <span style={{ fontWeight: 600, fontSize: 15, color: '#1a1a18' }}>PLO Analytics</span>
          <span style={{ fontSize: 11, padding: '2px 8px', background: '#f4f2ec',
            color: '#888', borderRadius: 20, marginLeft: 4 }}>นักศึกษา</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 13, color: '#888' }}>{user?.st_name || user?.display_name}</span>
          <button onClick={logout} style={{ fontSize: 12, padding: '6px 12px', borderRadius: 6,
            border: '1px solid #e0ddd6', background: 'none', cursor: 'pointer', color: '#666' }}>
            ออกจากระบบ
          </button>
        </div>
      </header>
      <main style={{ maxWidth: 920, margin: '0 auto', padding: '1.5rem' }}>{children}</main>
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div style={{ background: '#fff', borderRadius: 12, padding: '1.25rem',
      marginBottom: 16, border: '1px solid #eae8e0' }}>
      {title && <h3 style={{ margin: '0 0 16px', fontSize: 13, fontWeight: 600,
        color: '#888', textTransform: 'uppercase', letterSpacing: '.4px' }}>{title}</h3>}
      {children}
    </div>
  )
}

function Spin() { return <div style={{ padding: '3rem', textAlign: 'center', color: '#aaa' }}>กำลังโหลด…</div> }

// ── Styles ─────────────────────────────────────────────────────
const s = {
  muted: { fontSize: 13, color: '#aaa', padding: '1rem 0' },
  infoBar: {
    background: '#fff', borderRadius: 12, padding: '1rem 1.25rem', marginBottom: 12,
    border: '1px solid #eae8e0', display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap',
  },
  metaRow: { display: 'flex', gap: 20 },
  metaItem: { display: 'flex', flexDirection: 'column' },
  metaLabel: { fontSize: 10, color: '#aaa', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 1 },
  metaVal:   { fontSize: 13, fontWeight: 500, color: '#1a1a18', fontVariantNumeric: 'tabular-nums' },
  statGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 14,
  },
  statCard: {
    background: '#fff', borderRadius: 10, padding: '12px 14px', border: '1px solid #eae8e0',
  },
  statLabel: { fontSize: 10, color: '#aaa', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 4 },
  statVal:   { fontSize: 22, fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums' },
  statSub:   { fontSize: 11, color: '#aaa', marginTop: 3 },
  tabs: {
    display: 'flex', gap: 2, borderBottom: '2px solid #eae8e0', marginBottom: 14,
  },
  tabBtn: {
    padding: '9px 16px', fontSize: 13, fontWeight: 500, background: 'none',
    border: 'none', marginBottom: -2, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
  },
}

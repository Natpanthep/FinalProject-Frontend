import { useState, useEffect } from 'react'
import { api } from '../utils/api'

const GRADE_COLOR = {
  'A':  { bg:'#e6f4e8', text:'#2a6b35' },
  'B+': { bg:'#eaf4e8', text:'#2a6b35' },
  'B':  { bg:'#edf4e8', text:'#2a6b35' },
  'C+': { bg:'#fff4e0', text:'#8a5c00' },
  'C':  { bg:'#fff8e0', text:'#8a5c00' },
  'D+': { bg:'#fff0e0', text:'#a04000' },
  'D':  { bg:'#ffe8e0', text:'#b02a00' },
  'F':  { bg:'#fdecea', text:'#b71c1c' },
}
function pctToGrade(pct) {
  if (pct>=80) return 'A'
  if (pct>=75) return 'B+'
  if (pct>=70) return 'B'
  if (pct>=65) return 'C+'
  if (pct>=60) return 'C'
  if (pct>=55) return 'D+'
  if (pct>=50) return 'D'
  return 'F'
}

// ── CLOScorePanel ─────────────────────────────────────────────
// props: course_id, stid (optional), semester (optional)
export default function CLOScorePanel({ course_id, stid, semester }) {
  const [data, setData]   = useState(null)
  const [mode, setMode]   = useState('simple')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!course_id) return
    setLoading(true)
    const qs = new URLSearchParams()
    if (stid)     qs.append('stid', stid)
    if (semester) qs.append('semester', semester)
    api.get(`/assessment/clo-scores/${course_id}?${qs}`)
      .then(setData).catch(console.error).finally(() => setLoading(false))
  }, [course_id, stid, semester])

  if (loading) return <p style={{ fontSize:13, color:'#aaa' }}>กำลังโหลด…</p>
  if (!data)   return null

  const { components, simple, detail } = data

  // โครงสร้างคะแนน (แสดงก่อนเสมอ)
  const totalMax = components.reduce((s, c) => s + Number(c.max_score), 0)

  return (
    <div>
      {/* โครงสร้างคะแนนวิชา */}
      <div style={{ marginBottom:14 }}>
        <div style={{ fontSize:12, color:'#888', marginBottom:6, fontWeight:500 }}>
          โครงสร้างคะแนน
          <span style={{ fontWeight:400, marginLeft:6 }}>รวม {totalMax} คะแนน</span>
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
          {components.map(c => (
            <div key={c.component_id}
              style={{ padding:'5px 10px', borderRadius:8, background:'#f8f6f0',
                border:'1px solid #e8e5dc', fontSize:12 }}>
              <span style={{ fontWeight:500 }}>{c.title}</span>
              <span style={{ color:'#888', marginLeft:4 }}>({c.max_score})</span>
              {c.clos?.length > 0 && (
                <span style={{ fontSize:11, color:'#aaa', marginLeft:4 }}>
                  → {c.clos.map(cl => `CLO${cl.clo_id}`).join(', ')}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Toggle */}
      <div style={{ display:'flex', gap:4, marginBottom:14, alignItems:'center' }}>
        <span style={{ fontSize:12, color:'#888', marginRight:6 }}>มุมมอง:</span>
        {[['simple','📊 ภาพรวม (เกรด)'],['detail','🔍 รายละเอียด CLO']].map(([k,l]) => (
          <button key={k} onClick={() => setMode(k)}
            style={{ padding:'5px 12px', fontSize:12, borderRadius:20, cursor:'pointer',
              border:'1px solid', fontWeight:mode===k?500:400,
              background:mode===k?'#1a1a18':'#fff', color:mode===k?'#fff':'#666',
              borderColor:mode===k?'#1a1a18':'#e0ddd6' }}>
            {l}
          </button>
        ))}
      </div>

      {/* Simple View — คะแนนรวม + เกรด (ทุก CLO ได้เหมือนกัน) */}
      {mode === 'simple' && (
        <SimpleView simple={simple} stid={stid} totalMax={totalMax}/>
      )}

      {/* Detail View — CLO breakdown */}
      {mode === 'detail' && (
        <DetailView detail={detail} components={components} stid={stid}/>
      )}
    </div>
  )
}

// ── Simple View ───────────────────────────────────────────────
function SimpleView({ simple, stid, totalMax }) {
  if (stid) {
    // แสดงของคนเดียว
    const s = simple.find(x => x.stid === stid) || simple[0]
    if (!s) return <p style={{ fontSize:13, color:'#aaa' }}>ยังไม่มีคะแนน</p>
    const pct = Number(s.score_pct) || 0
    const grade = pctToGrade(pct)
    const gc = GRADE_COLOR[grade]
    return (
      <div style={{ display:'flex', alignItems:'center', gap:20, padding:'12px 0' }}>
        <div style={{ textAlign:'center', padding:'10px 20px', borderRadius:10,
          background:gc.bg, color:gc.text, minWidth:80 }}>
          <div style={{ fontSize:32, fontWeight:700 }}>{grade}</div>
          <div style={{ fontSize:13 }}>{pct}%</div>
        </div>
        <div>
          <div style={{ fontSize:14, fontWeight:500, color:'#1a1a18', marginBottom:4 }}>
            คะแนนรวม {Number(s.total_score)||0} / {totalMax} คะแนน
          </div>
          <div style={{ fontSize:13, color:'#888' }}>
            {pct>=80?'🏆 ยอดเยี่ยม':pct>=70?'✅ ดี':pct>=60?'✔️ ผ่านเกณฑ์':'⚠️ ต้องพัฒนา'}
          </div>
          <div style={{ height:8, background:'#eae8e0', borderRadius:4, marginTop:8, width:200, overflow:'hidden' }}>
            <div style={{ height:'100%', width:`${pct}%`, borderRadius:4, transition:'width .5s',
              background:pct>=60?'#2a7d4f':pct>=42?'#e8a020':'#d44' }}/>
          </div>
        </div>
      </div>
    )
  }

  // แสดงทั้งห้อง — distribution
  const gradeMap = { A:0,'B+':0,B:0,'C+':0,C:0,'D+':0,D:0,F:0 }
  simple.forEach(s => { gradeMap[pctToGrade(Number(s.score_pct)||0)]++ })
  const total = simple.length
  return (
    <div>
      <div style={{ fontSize:12, color:'#888', marginBottom:8 }}>
        การกระจายเกรดของห้อง ({total} คน)
      </div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:12 }}>
        {Object.entries(gradeMap).map(([grade, count]) => {
          const gc = GRADE_COLOR[grade]
          return (
            <div key={grade} style={{ textAlign:'center', padding:'8px 12px',
              borderRadius:8, background:gc.bg, color:gc.text, minWidth:52 }}>
              <div style={{ fontSize:18, fontWeight:700 }}>{grade}</div>
              <div style={{ fontSize:12 }}>{count} คน</div>
              <div style={{ fontSize:11, opacity:.7 }}>
                {total>0?Math.round(count/total*100):0}%
              </div>
            </div>
          )
        })}
      </div>
      {/* รายชื่อ */}
      <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
        <thead>
          <tr style={{ borderBottom:'1px solid #eae8e0' }}>
            {['รหัส','ชื่อ','คะแนนรวม','%','เกรด'].map(h => (
              <th key={h} style={{ textAlign:'left', padding:'6px 8px', color:'#888', fontWeight:500 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {simple.map(s => {
            const pct = Number(s.score_pct)||0
            const grade = pctToGrade(pct)
            const gc = GRADE_COLOR[grade]
            return (
              <tr key={s.stid} style={{ borderBottom:'1px solid #f0ede4' }}>
                <td style={{ padding:'6px 8px' }}>{s.stid}</td>
                <td style={{ padding:'6px 8px' }}>{s.st_name}</td>
                <td style={{ padding:'6px 8px' }}>{Number(s.total_score)||0} / {totalMax}</td>
                <td style={{ padding:'6px 8px' }}>{pct}%</td>
                <td style={{ padding:'6px 8px' }}>
                  <span style={{ padding:'2px 8px', borderRadius:20, fontSize:11,
                    background:gc.bg, color:gc.text, fontWeight:500 }}>{grade}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ── Detail View ───────────────────────────────────────────────
function DetailView({ detail, components, stid }) {
  // จัดกลุ่ม detail ตาม CLO
  const byStudent = {}
  for (const row of detail) {
    if (!byStudent[row.stid]) byStudent[row.stid] = {}
    if (!byStudent[row.stid][row.clo_id]) {
      byStudent[row.stid][row.clo_id] = {
        clo_id: row.clo_id, clo_detail: row.clo_detail, parts: []
      }
    }
    byStudent[row.stid][row.clo_id].parts.push({
      component_title: row.component_title,
      score_given: row.score_given,
      max_score: row.max_score,
      component_pct: row.component_pct
    })
  }

  // คำนวณ CLO % รวม per student
  const cloSummary = {}
  for (const [sid, clos] of Object.entries(byStudent)) {
    cloSummary[sid] = {}
    for (const [cid, clo] of Object.entries(clos)) {
      const totalRaw = clo.parts.reduce((s, p) => s + Number(p.score_given||0), 0)
      const totalMax = clo.parts.reduce((s, p) => s + Number(p.max_score||0), 0)
      cloSummary[sid][cid] = totalMax > 0 ? Math.round(totalRaw/totalMax*100) : 0
    }
  }

  const allCloIds = [...new Set(detail.map(d => d.clo_id))].sort((a,b) => a-b)

  if (stid) {
    const sClos = byStudent[stid] || {}
    return (
      <div>
        {allCloIds.map(clo_id => {
          const clo = sClos[clo_id]
          const pct = cloSummary[stid]?.[clo_id] ?? null
          const grade = pct !== null ? pctToGrade(pct) : null
          const gc = grade ? GRADE_COLOR[grade] : null
          if (!clo) return (
            <div key={clo_id} style={{ padding:'10px 0', borderBottom:'1px solid #f0ede4' }}>
              <span style={{ fontSize:13, fontWeight:500, color:'#aaa' }}>CLO {clo_id}</span>
              <span style={{ fontSize:12, color:'#ccc', marginLeft:8 }}>ยังไม่มีคะแนน</span>
            </div>
          )
          return (
            <div key={clo_id} style={{ marginBottom:16, borderBottom:'1px solid #f0ede4', paddingBottom:14 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:8 }}>
                <div>
                  <span style={{ fontSize:13, fontWeight:500 }}>CLO {clo_id}</span>
                  <span style={{ fontSize:12, color:'#888', marginLeft:8 }}>{clo.clo_detail}</span>
                </div>
                {gc && (
                  <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                    <span style={{ fontSize:13, color:'#555' }}>{pct}%</span>
                    <span style={{ padding:'3px 10px', borderRadius:20, fontSize:12,
                      background:gc.bg, color:gc.text, fontWeight:600 }}>{grade}</span>
                  </div>
                )}
              </div>
              {/* แสดงแต่ละ component */}
              <div style={{ paddingLeft:12 }}>
                {clo.parts.map((p, i) => (
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:8,
                    padding:'4px 0', fontSize:12, color:'#666' }}>
                    <span style={{ minWidth:120 }}>{p.component_title}</span>
                    <span style={{ color:'#aaa' }}>{p.score_given}/{p.max_score}</span>
                    <div style={{ flex:1, height:5, background:'#eae8e0', borderRadius:4, overflow:'hidden' }}>
                      <div style={{ height:'100%', width:`${p.component_pct}%`, borderRadius:4,
                        background: p.component_pct>=60?'#2a7d4f':p.component_pct>=42?'#e8a020':'#d44' }}/>
                    </div>
                    <span style={{ minWidth:36, textAlign:'right', color:'#555' }}>{p.component_pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  // ทั้งห้อง — ตาราง CLO × นักศึกษา
  const students = [...new Set(detail.map(d => d.stid))]
  return (
    <div style={{ overflowX:'auto' }}>
      <table style={{ borderCollapse:'collapse', fontSize:12, minWidth:400 }}>
        <thead>
          <tr style={{ borderBottom:'1px solid #eae8e0' }}>
            <th style={{ padding:'6px 10px', textAlign:'left', color:'#888', fontWeight:500 }}>รหัส</th>
            <th style={{ padding:'6px 10px', textAlign:'left', color:'#888', fontWeight:500 }}>ชื่อ</th>
            {allCloIds.map(c => (
              <th key={c} style={{ padding:'6px 10px', textAlign:'center', color:'#888', fontWeight:500 }}>
                CLO {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {students.map(sid => {
            const firstName = detail.find(d => d.stid===sid)
            return (
              <tr key={sid} style={{ borderBottom:'1px solid #f0ede4' }}>
                <td style={{ padding:'6px 10px' }}>{sid}</td>
                <td style={{ padding:'6px 10px', whiteSpace:'nowrap' }}>{firstName?.st_name||''}</td>
                {allCloIds.map(clo_id => {
                  const pct = cloSummary[sid]?.[clo_id]
                  const grade = pct !== undefined ? pctToGrade(pct) : null
                  const gc = grade ? GRADE_COLOR[grade] : null
                  return (
                    <td key={clo_id} style={{ padding:'6px 10px', textAlign:'center' }}>
                      {gc
                        ? <span style={{ padding:'1px 7px', borderRadius:20,
                            background:gc.bg, color:gc.text, fontWeight:500 }}>{grade}</span>
                        : <span style={{ color:'#ccc' }}>-</span>}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

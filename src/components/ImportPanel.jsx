import { useState, useRef } from 'react'
import { api } from '../utils/api'

// ── Column info ────────────────────────────────────────────────
const SCORES_COLS = [
  { col:'stid',             desc:'รหัสนักศึกษา',                         ex:'66010001',   req:true  },
  { col:'score_given',      desc:'คะแนนที่ได้รับ (ตัวเลข)',                ex:'85.5',       req:true  },
  { col:'component_id',     desc:'รหัสส่วนคะแนน (ดูจากระบบ)',             ex:'12',         req:false, note:'ใช้แทน course_id+semester+component_title ได้' },
  { col:'course_id',        desc:'รหัสวิชา',                              ex:'CS1373',     req:false, note:'ใช้คู่กับ semester และ component_title' },
  { col:'semester',         desc:'เทอมที่สอน (รูปแบบ ภาค/ปี)',            ex:'1/2568',     req:false },
  { col:'component_title',  desc:'ชื่อส่วนคะแนนตรงกับที่สร้างในระบบ',     ex:'Final Exam', req:false },
]

const STUDENTS_COLS = [
  { col:'stid',        desc:'รหัสนักศึกษา',                        ex:'66010001',       req:true  },
  { col:'st_name',     desc:'ชื่อ-นามสกุลเต็ม',                     ex:'นายสมชาย เรียนดี', req:true  },
  { col:'cur_id',      desc:'รหัสหลักสูตร (ดูจากหน้าสร้างหลักสูตร)',  ex:'1',              req:true  },
  { col:'cur_improve', desc:'เวอร์ชันหลักสูตร (ปกติเริ่มที่ 1)',       ex:'1',              req:true  },
  { col:'intake_year', desc:'ปีที่เข้าศึกษา (พ.ศ.)',                  ex:'2566',           req:true  },
  { col:'email',       desc:'อีเมลนักศึกษา',                         ex:'s66010001@hcu.ac.th', req:false },
]

const SCORES_EXAMPLE_A = [
  { stid:'66010001', score_given:88, component_id:12 },
  { stid:'66010002', score_given:75, component_id:12 },
  { stid:'66010003', score_given:91, component_id:12 },
]
const SCORES_EXAMPLE_B = [
  { stid:'66010001', score_given:88, course_id:'CS1373', semester:'1/2568', component_title:'Final Exam' },
  { stid:'66010002', score_given:75, course_id:'CS1373', semester:'1/2568', component_title:'Final Exam' },
]
const STUDENTS_EXAMPLE = [
  { stid:'66010001', st_name:'นายสมชาย เรียนดี',  cur_id:1, cur_improve:1, intake_year:2566, email:'s66010001@hcu.ac.th' },
  { stid:'66010002', st_name:'นางสาวมานี สุขใจ',   cur_id:1, cur_improve:1, intake_year:2566, email:'' },
]

function ColTable({ cols }) {
  return (
    <div style={{ overflowX:'auto', marginBottom:12 }}>
      <table style={{ borderCollapse:'collapse', width:'100%', fontSize:12 }}>
        <thead>
          <tr style={{ background:'#f0ede4' }}>
            {['ชื่อคอลัมน์','ความหมาย','ตัวอย่าง','บังคับ'].map(h => (
              <th key={h} style={{ padding:'5px 10px', textAlign:'left', fontWeight:500,
                color:'#555', borderBottom:'2px solid #e0ddd6', whiteSpace:'nowrap' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cols.map(c => (
            <tr key={c.col} style={{ borderBottom:'1px solid #f0ede4' }}>
              <td style={{ padding:'5px 10px', fontFamily:'monospace', color:'#4a6741',
                fontWeight:500, whiteSpace:'nowrap' }}>{c.col}</td>
              <td style={{ padding:'5px 10px', color:'#444', lineHeight:1.4 }}>
                {c.desc}
                {c.note && <div style={{ fontSize:11, color:'#aaa', marginTop:1 }}>{c.note}</div>}
              </td>
              <td style={{ padding:'5px 10px', color:'#888', fontStyle:'italic', whiteSpace:'nowrap' }}>{c.ex}</td>
              <td style={{ padding:'5px 10px', textAlign:'center',
                color:c.req?'#d44':'#aaa', fontWeight:c.req?600:400 }}>
                {c.req ? '✓ ต้องมี' : 'ไม่บังคับ'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ExcelPreview({ rows }) {
  if (!rows.length) return null
  const cols = Object.keys(rows[0])
  return (
    <div style={{ overflowX:'auto' }}>
      <table style={{ borderCollapse:'collapse', fontSize:11, background:'#fff' }}>
        <thead>
          <tr style={{ background:'#c6efce' }}>
            {cols.map(c => (
              <th key={c} style={{ padding:'4px 10px', border:'1px solid #d0d0d0',
                fontFamily:'monospace', color:'#276221', whiteSpace:'nowrap' }}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ background: i%2===0?'#fff':'#f9fdf9' }}>
              {cols.map(c => (
                <td key={c} style={{ padding:'4px 10px', border:'1px solid #e0e0e0',
                  fontFamily:'monospace', color:'#333', whiteSpace:'nowrap' }}>
                  {r[c] === '' ? <span style={{ color:'#ccc' }}>—</span> : String(r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function ImportPanel({ courseId, semester }) {
  const [tab, setTab]       = useState('scores')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr]       = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const fileRef = useRef()

  const upload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) { setErr('กรุณาเลือกไฟล์ก่อน'); return }
    setErr(''); setResult(null); setLoading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const path = tab === 'scores' ? '/api/assessment/import-scores' : '/api/import/students'
      const token = localStorage.getItem('token')
      const res = await fetch(path, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setResult(data)
      if (fileRef.current) fileRef.current.value = ''
    } catch (e) { setErr(e.message) }
    setLoading(false)
  }

  const downloadTemplate = async () => {
    const token = localStorage.getItem('token')
    let url = '/api/import/template/students'
    if (tab === 'scores') {
      const qs = new URLSearchParams()
      if (courseId) qs.append('course_id', courseId)
      if (semester) qs.append('semester', semester)
      url = `/api/assessment/template/scores?${qs}`
    }
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = tab === 'scores' ? 'template_scores.xlsx' : 'template_students.xlsx'
    a.click()
  }

  return (
    <div>
      {/* Tab switcher */}
      <div style={{ display:'flex', gap:4, marginBottom:14 }}>
        {[['scores','📝 คะแนน'],['students','👥 นักศึกษา']].map(([k,l]) => (
          <button key={k} onClick={() => { setTab(k); setResult(null); setErr(''); setShowGuide(false) }}
            style={{ padding:'6px 14px', fontSize:13, borderRadius:20, cursor:'pointer',
              border:'1px solid', fontWeight:tab===k?500:400,
              background:tab===k?'#1a1a18':'#fff', color:tab===k?'#fff':'#666',
              borderColor:tab===k?'#1a1a18':'#e0ddd6' }}>
            {l}
          </button>
        ))}
      </div>

      {/* Guide toggle */}
      <div style={{ marginBottom:12 }}>
        <button onClick={() => setShowGuide(v => !v)}
          style={{ fontSize:12, padding:'6px 14px', borderRadius:8, cursor:'pointer',
            border:'1px solid #e0ddd6', background: showGuide?'#f0ede4':'#fff',
            color:'#555', display:'flex', alignItems:'center', gap:6 }}>
          <span>{showGuide ? '▲' : '▼'}</span>
          <span>คู่มือการ Import — คอลัมน์และตัวอย่าง</span>
        </button>
      </div>

      {showGuide && (
        <div style={{ border:'1px solid #e0ddd6', borderRadius:10, padding:'14px 16px',
          marginBottom:14, background:'#fafaf8' }}>
          {tab === 'scores' ? (
            <>
              <h4 style={{ margin:'0 0 10px', fontSize:13, color:'#1a1a18' }}>📝 Import คะแนน</h4>
              <ColTable cols={SCORES_COLS}/>

              <div style={{ fontSize:12, color:'#666', margin:'8px 0 6px', fontWeight:500 }}>
                ตัวอย่าง วิธีที่ 1 — ใช้ component_id (เร็วกว่า):
              </div>
              <ExcelPreview rows={SCORES_EXAMPLE_A}/>

              <div style={{ fontSize:12, color:'#666', margin:'12px 0 6px', fontWeight:500 }}>
                ตัวอย่าง วิธีที่ 2 — ระบุชื่อวิชา+เทอม+ชื่อ component:
              </div>
              <ExcelPreview rows={SCORES_EXAMPLE_B}/>

              <div style={{ fontSize:11, color:'#aaa', marginTop:10, lineHeight:1.6 }}>
                💡 กด <strong>⬇ Template</strong> เพื่อดาวน์โหลดไฟล์ตัวอย่างที่มีรายชื่อนักศึกษาในวิชาและ component ที่สร้างไว้แล้ว
              </div>
            </>
          ) : (
            <>
              <h4 style={{ margin:'0 0 10px', fontSize:13, color:'#1a1a18' }}>👥 Import นักศึกษา</h4>
              <ColTable cols={STUDENTS_COLS}/>

              <div style={{ fontSize:12, color:'#666', margin:'8px 0 6px', fontWeight:500 }}>
                ตัวอย่าง:
              </div>
              <ExcelPreview rows={STUDENTS_EXAMPLE}/>

              <div style={{ fontSize:11, color:'#aaa', marginTop:10, lineHeight:1.6 }}>
                💡 <strong>cur_id</strong> และ <strong>cur_improve</strong> ดูได้จากหน้า "ภาพรวม PLO" หรือถามผู้รับผิดชอบหลักสูตร
                — ปกติ cur_id=1, cur_improve=1 สำหรับหลักสูตรแรก
              </div>
            </>
          )}
        </div>
      )}

      {err && (
        <div style={{ padding:'10px 12px', background:'#fdecea', color:'#b71c1c',
          borderRadius:8, fontSize:13, marginBottom:10 }}>{err}</div>
      )}
      {result && (
        <div style={{ padding:'10px 12px', background:'#e6f4e8', color:'#2a6b35',
          borderRadius:8, fontSize:13, marginBottom:10 }}>
          <strong>{result.message}</strong>
          <span style={{ marginLeft:10, color:'#555' }}>
            บันทึก {result.saved ?? result.inserted}/{result.total} รายการ
          </span>
          {result.errors?.length > 0 && (
            <details style={{ marginTop:6 }}>
              <summary style={{ cursor:'pointer', fontSize:12, color:'#888' }}>
                ข้อผิดพลาด {result.errors.length} รายการ
              </summary>
              <ul style={{ margin:'6px 0 0 16px', fontSize:12, color:'#b71c1c' }}>
                {result.errors.slice(0,10).map((e,i) => (
                  <li key={i}>{e.stid || e.row || `แถว ${i+1}`}: {e.error}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
        <input type="file" ref={fileRef} accept=".xlsx,.xls,.csv"
          style={{ fontSize:13, flex:1, minWidth:200 }}/>
        <button onClick={upload} disabled={loading}
          style={{ padding:'9px 18px', fontSize:13, fontWeight:500, borderRadius:8,
            background:'#1a1a18', color:'#fff', border:'none', cursor:'pointer',
            opacity:loading?.6:1, whiteSpace:'nowrap' }}>
          {loading ? 'กำลัง import…' : 'อัปโหลด'}
        </button>
        <button onClick={downloadTemplate}
          style={{ padding:'9px 14px', fontSize:13, borderRadius:8, cursor:'pointer',
            border:'1px solid #e0ddd6', background:'none', color:'#666', whiteSpace:'nowrap' }}>
          ⬇ Template
        </button>
      </div>
    </div>
  )
}

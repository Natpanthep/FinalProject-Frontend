import { useState, useRef } from 'react'
import { api } from '../utils/api'

export default function ImportPanel({ courseId, semester }) {
  const [tab, setTab]       = useState('scores')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr]       = useState('')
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
      <div style={{ display:'flex', gap:4, marginBottom:14 }}>
        {[['scores','📝 คะแนน'],['students','👥 นักศึกษา']].map(([k,l]) => (
          <button key={k} onClick={() => { setTab(k); setResult(null); setErr('') }}
            style={{ padding:'6px 14px', fontSize:13, borderRadius:20, cursor:'pointer',
              border:'1px solid', fontWeight:tab===k?500:400,
              background:tab===k?'#1a1a18':'#fff', color:tab===k?'#fff':'#666',
              borderColor:tab===k?'#1a1a18':'#e0ddd6' }}>
            {l}
          </button>
        ))}
      </div>

      <div style={{ background:'#f8f6f0', borderRadius:8, padding:'10px 14px',
        marginBottom:12, fontSize:12, color:'#666', lineHeight:1.8 }}>
        {tab === 'scores' ? <>
          <strong>คอลัมน์ที่ต้องมี:</strong> stid, score_given<br/>
          พร้อมอย่างใดอย่างหนึ่ง:<br/>
          · component_id (ถ้ารู้ ID แล้ว)<br/>
          · course_id + semester + component_title (ระบบหา component ให้)
        </> : <>
          <strong>คอลัมน์ที่ต้องมี:</strong> stid, st_name, cur_id, cur_improve, intake_year<br/>
          <span style={{ color:'#aaa' }}>คอลัมน์เสริม: email</span>
        </>}
      </div>

      {err && (
        <div style={{ padding:'10px 12px', background:'#fdecea', color:'#b71c1c',
          borderRadius:8, fontSize:13, marginBottom:10 }}>{err}</div>
      )}
      {result && (
        <div style={{ padding:'10px 12px', background:'#e6f4e8', color:'#2a6b35',
          borderRadius:8, fontSize:13, marginBottom:10 }}>
          <strong>{result.message}</strong>
          <span style={{ marginLeft:10, color:'#555' }}>
            บันทึก {result.saved || result.inserted}/{result.total} รายการ
          </span>
          {result.errors?.length > 0 && (
            <details style={{ marginTop:6 }}>
              <summary style={{ cursor:'pointer', fontSize:12, color:'#888' }}>
                ข้อผิดพลาด {result.errors.length} รายการ
              </summary>
              <ul style={{ margin:'6px 0 0 16px', fontSize:12, color:'#b71c1c' }}>
                {result.errors.slice(0,10).map((e,i) => <li key={i}>{e.stid||e.row}: {e.error}</li>)}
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

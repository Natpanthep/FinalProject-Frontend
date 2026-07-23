import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'

const inp = { width:'100%',padding:'10px 12px',fontSize:14,border:'1px solid #e0ddd6',
  borderRadius:8,background:'#fafaf8',outline:'none',boxSizing:'border-box' }
const btn = { width:'100%',padding:'11px',fontSize:14,fontWeight:500,
  background:'#1a1a18',color:'#fff',border:'none',borderRadius:8,cursor:'pointer' }

function redirect(role) {
  if (role==='teacher') return '/teacher'
  if (role==='curriculum_manager') return '/manager'
  if (role==='academic_affairs') return '/academic'
  return '/student'
}

export function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email:'', password:'' })
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => { if (user) navigate(redirect(user.role), { replace:true }) }, [user, navigate])

  const handle = async e => {
    e.preventDefault(); setErr(''); setLoading(true)
    try {
      const d = await login(form.email, form.password)
      navigate(redirect(d.role), { replace:true })
    } catch (e) { setErr(e.message) }
    setLoading(false)
  }

  return (
    <div style={wrap}>
      <div style={card}>
        <Logo/>
        <h2 style={heading}>เข้าสู่ระบบ</h2>
        {err && <ErrBox msg={err}/>}
        <form onSubmit={handle}>
          <Row label="อีเมล"><input style={inp} type="email" value={form.email} required
            onChange={e=>setForm({...form,email:e.target.value})}/></Row>
          <Row label="รหัสผ่าน"><input style={inp} type="password" value={form.password} required
            onChange={e=>setForm({...form,password:e.target.value})}/></Row>
          <button style={{...btn,marginTop:20,opacity:loading?.6:1}} disabled={loading}>
            {loading?'กำลังเข้าสู่ระบบ…':'เข้าสู่ระบบ'}
          </button>
        </form>
        <p style={foot}>ยังไม่มีบัญชี? <Link to="/register" style={{color:'#1a1a18',fontWeight:500}}>ลงทะเบียน</Link></p>
      </div>
    </div>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const ROLES = [
    { key:'student',           label:'👨‍🎓 นักศึกษา' },
    { key:'teacher',           label:'👩‍🏫 อาจารย์' },
    { key:'curriculum_manager',label:'🏛️ ผู้รับผิดชอบหลักสูตร' },
  ]
  const [role, setRole]           = useState('student')
  const [lookupDone, setLookup]   = useState(false)
  const [studentInfo, setStudentInfo] = useState(null)
  const [form, setForm]           = useState({
    stid:'', teacher_name:'', manager_name:'',
    email:'', password:'', confirmPassword:'',
    department:''
  })
  const [err, setErr]     = useState('')
  const [ok, setOk]       = useState('')
  const [loading, setLoading] = useState(false)

  const f = k => e => setForm({...form,[k]:e.target.value})

  const lookupStudent = async () => {
    setErr(''); setLookup(false); setStudentInfo(null)
    if (!form.stid.trim()) { setErr('กรุณากรอกรหัสนักศึกษา'); return }
    setLoading(true)
    try {
      const d = await api.get(`/curriculum/students/lookup?stid=${form.stid.trim()}`)
      setStudentInfo(d); setLookup(true)
    } catch (e) { setErr(e.message) }
    setLoading(false)
  }

  const handle = async e => {
    e.preventDefault(); setErr(''); setOk('')
    if (form.password !== form.confirmPassword) { setErr('รหัสผ่านไม่ตรงกัน'); return }
    setLoading(true)
    try {
      let path, body
      if (role==='student') {
        path='/auth/register/student'
        body={ stid:form.stid.trim(), email:form.email, password:form.password }
      } else if (role==='teacher') {
        path='/auth/register/teacher'
        body={ teacher_name:form.teacher_name, email:form.email, password:form.password, department:form.department }
      } else {
        path='/auth/register/manager'
        body={ name:form.manager_name, email:form.email, password:form.password, department:form.department }
      }
      const r = await api.post(path, body)
      setOk(r.message||'ลงทะเบียนสำเร็จ!')
      setTimeout(()=>navigate('/login'), 1500)
    } catch (e) { setErr(e.message) }
    setLoading(false)
  }

  return (
    <div style={wrap}>
      <div style={{...card,maxWidth:480}}>
        <Logo/>
        <h2 style={heading}>สร้างบัญชีใหม่</h2>

        {/* Role Toggle */}
        <div style={{display:'flex',gap:6,marginBottom:20,flexWrap:'wrap'}}>
          {ROLES.map(r=>(
            <button key={r.key} onClick={()=>{setRole(r.key);setLookup(false);setStudentInfo(null);setErr('')}}
              style={{flex:1,minWidth:100,padding:'8px 6px',fontSize:12,fontWeight:500,borderRadius:8,
                border:'1px solid',cursor:'pointer',
                background:role===r.key?'#1a1a18':'#fafaf8',
                color:role===r.key?'#fff':'#444',
                borderColor:role===r.key?'#1a1a18':'#e0ddd6'}}>
              {r.label}
            </button>
          ))}
        </div>

        {err && <ErrBox msg={err}/>}
        {ok && <div style={{padding:'10px 12px',background:'#e6f4e8',color:'#2a6b35',
          border:'1px solid #a8d5b0',borderRadius:8,fontSize:13,marginBottom:12}}>{ok}</div>}

        {/* Student lookup */}
        {role==='student' && !lookupDone && (
          <div>
            <p style={{fontSize:13,color:'#888',marginBottom:12}}>
              กรอกรหัสนักศึกษาเพื่อตรวจสอบว่ามีข้อมูลในระบบ
            </p>
            <Row label="รหัสนักศึกษา">
              <input style={inp} value={form.stid} placeholder="เช่น 66010123"
                onChange={f('stid')}/>
            </Row>
            <button onClick={lookupStudent}
              style={{...btn,marginTop:8,opacity:loading?.6:1}} disabled={loading}>
              {loading?'กำลังค้นหา…':'ตรวจสอบรหัสนักศึกษา'}
            </button>
            <p style={foot}>มีบัญชีแล้ว? <Link to="/login" style={{color:'#1a1a18',fontWeight:500}}>เข้าสู่ระบบ</Link></p>
          </div>
        )}

        {role==='student' && lookupDone && studentInfo && (
          <form onSubmit={handle}>
            <div style={{background:'#f4f2ec',borderRadius:8,padding:'12px 14px',marginBottom:14}}>
              <p style={{margin:0,fontSize:13,fontWeight:500}}>{studentInfo.st_name}</p>
              <p style={{margin:'4px 0 0',fontSize:12,color:'#888'}}>
                {studentInfo.cud_name} · ปีเข้า {studentInfo.intake_year}
              </p>
            </div>
            <Row label="อีเมล">
              <input style={inp} type="email" value={form.email} required onChange={f('email')}
                placeholder={studentInfo.email||'กรอกอีเมลของคุณ'}/>
            </Row>
            <Row label="รหัสผ่าน (อย่างน้อย 6 ตัว)">
              <input style={inp} type="password" value={form.password} required minLength={6} onChange={f('password')}/>
            </Row>
            <Row label="ยืนยันรหัสผ่าน">
              <input style={inp} type="password" value={form.confirmPassword} required onChange={f('confirmPassword')}/>
            </Row>
            <button style={{...btn,marginTop:16,opacity:loading?.6:1}} disabled={loading}>
              {loading?'กำลังสร้างบัญชี…':'ลงทะเบียน'}
            </button>
            <button type="button" onClick={()=>{setLookup(false);setStudentInfo(null)}}
              style={{...btn,marginTop:8,background:'none',color:'#888',border:'1px solid #e0ddd6'}}>
              เปลี่ยนรหัสนักศึกษา
            </button>
          </form>
        )}

        {role==='teacher' && (
          <form onSubmit={handle}>
            <Row label="ชื่อ-นามสกุล">
              <input style={inp} value={form.teacher_name} required onChange={f('teacher_name')}/>
            </Row>
            <Row label="ภาควิชา / สาขา">
              <input style={inp} value={form.department} onChange={f('department')}
                placeholder="เช่น วิทยาการคอมพิวเตอร์"/>
            </Row>
            <Row label="อีเมล">
              <input style={inp} type="email" value={form.email} required onChange={f('email')}/>
            </Row>
            <Row label="รหัสผ่าน">
              <input style={inp} type="password" value={form.password} required minLength={6} onChange={f('password')}/>
            </Row>
            <Row label="ยืนยันรหัสผ่าน">
              <input style={inp} type="password" value={form.confirmPassword} required onChange={f('confirmPassword')}/>
            </Row>
            <button style={{...btn,marginTop:16,opacity:loading?.6:1}} disabled={loading}>
              {loading?'กำลังสร้างบัญชี…':'ลงทะเบียน'}
            </button>
            <p style={foot}>มีบัญชีแล้ว? <Link to="/login" style={{color:'#1a1a18',fontWeight:500}}>เข้าสู่ระบบ</Link></p>
          </form>
        )}

        {role==='curriculum_manager' && (
          <form onSubmit={handle}>
            <div style={{background:'#f0f7ef',border:'1px solid #a8d5b0',borderRadius:8,
              padding:'10px 12px',marginBottom:14,fontSize:12,color:'#2a6b35'}}>
              ผู้รับผิดชอบหลักสูตร มีสิทธิ์สร้างและจัดการหลักสูตร PLO และรายวิชา
            </div>
            <Row label="ชื่อ-นามสกุล">
              <input style={inp} value={form.manager_name} required onChange={f('manager_name')}/>
            </Row>
            <Row label="หน่วยงาน / คณะ">
              <input style={inp} value={form.department} onChange={f('department')}
                placeholder="เช่น สาขาวิชาวิทยาการคอมพิวเตอร์"/>
            </Row>
            <Row label="อีเมล">
              <input style={inp} type="email" value={form.email} required onChange={f('email')}/>
            </Row>
            <Row label="รหัสผ่าน">
              <input style={inp} type="password" value={form.password} required minLength={6} onChange={f('password')}/>
            </Row>
            <Row label="ยืนยันรหัสผ่าน">
              <input style={inp} type="password" value={form.confirmPassword} required onChange={f('confirmPassword')}/>
            </Row>
            <button style={{...btn,marginTop:16,opacity:loading?.6:1,background:'#4a6741'}} disabled={loading}>
              {loading?'กำลังสร้างบัญชี…':'ลงทะเบียนผู้รับผิดชอบหลักสูตร'}
            </button>
            <p style={foot}>มีบัญชีแล้ว? <Link to="/login" style={{color:'#1a1a18',fontWeight:500}}>เข้าสู่ระบบ</Link></p>
          </form>
        )}
      </div>
    </div>
  )
}

function Logo() {
  return (
    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:24}}>
      <div style={{width:36,height:36,background:'#1a1a18',borderRadius:8,display:'flex',
        alignItems:'center',justifyContent:'center',color:'#fff',fontSize:16,fontWeight:700}}>P</div>
      <span style={{fontWeight:600,fontSize:16,color:'#1a1a18'}}>PLO Analytics</span>
    </div>
  )
}
function Row({ label, children }) {
  return <div style={{marginBottom:12}}>
    <label style={{display:'block',fontSize:13,color:'#666',marginBottom:4}}>{label}</label>
    {children}
  </div>
}
function ErrBox({ msg }) {
  return <div style={{padding:'10px 12px',background:'#fdecea',color:'#b71c1c',
    border:'1px solid #f5c6c6',borderRadius:8,fontSize:13,marginBottom:12}}>{msg}</div>
}
const wrap    = { minHeight:'100vh',background:'#f4f2ec',display:'flex',alignItems:'center',justifyContent:'center',padding:'2rem 1rem' }
const card    = { background:'#fff',borderRadius:16,padding:'2rem',width:'100%',maxWidth:420,boxShadow:'0 1px 4px rgba(0,0,0,.08)' }
const heading = { fontSize:22,fontWeight:500,margin:'0 0 20px',color:'#1a1a18' }
const foot    = { textAlign:'center',marginTop:16,fontSize:13,color:'#888' }

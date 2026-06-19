import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../utils/api'
import CLOScorePanel from '../components/CLOScorePanel'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Tooltip, ResponsiveContainer, Legend } from 'recharts'

export default function StudentDashboard() {
  const { user, logout } = useAuth()
  const [data, setData] = useState(null)
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('plo')
  const [selCourse, setSelCourse] = useState(null)

  useEffect(() => {
    if (!user?.stid) return
    const stid = user.stid || user.user_ref
    api.get(`/plo/student/${stid}`).then(d => {
      setData(d)
      if (d.student?.cur_id) {
        api.get(`/curriculum/${d.student.cur_id}/${d.student.cur_improve}/plan`)
          .then(setPlan).catch(()=>{})
      }
    }).catch(console.error).finally(()=>setLoading(false))
  }, [user])

  if (loading) return <Shell user={user} logout={logout}><Spin/></Shell>
  if (!data)   return <Shell user={user} logout={logout}><p style={muted}>ไม่พบข้อมูล</p></Shell>

  const { student, plo, clo } = data
  const passedPLO = plo.filter(p=>p.is_passed).length
  const overall   = plo.length ? Math.round(passedPLO/plo.length*100) : 0
  const radarData = plo.map(p=>({
    name:`PLO ${p.plo_id}`,
    'ระดับของคุณ': parseFloat(p.plo_pct)||0,
    'เกณฑ์ขั้นต่ำ': parseFloat(p.target_pct)||60,
  }))
  const byCourse = clo.reduce((acc,c) => {
    if (!acc[c.course_id]) acc[c.course_id]={course_id:c.course_id,course_name:c.course_name,clos:[]}
    acc[c.course_id].clos.push(c); return acc
  }, {})

  return (
    <Shell user={user} logout={logout}>
      <div style={infoBar}>
        {[['นักศึกษา',student.st_name],['รหัส',student.stid],
          ['หลักสูตร',student.curriculum_name],['ปีที่เข้า',student.intake_year]].map(([l,v])=>(
          <div key={l}><p style={il}>{l}</p><p style={iv}>{v}</p></div>
        ))}
        <div style={{marginLeft:'auto',textAlign:'right'}}>
          <p style={il}>ผ่าน PLO</p>
          <p style={{...iv, color:overall>=80?'#2a7d4f':overall>=50?'#b07d1a':'#b71c1c'}}>
            {passedPLO}/{plo.length} ({overall}%)
          </p>
        </div>
      </div>

      <div style={{display:'flex',gap:4,marginBottom:20,borderBottom:'1px solid #eae8e0',paddingBottom:0}}>
        {[['plo','📊 PLO รวม'],['plan','📅 แผนการศึกษา'],['clo','📚 CLO รายวิชา']].map(([k,label])=>(
          <button key={k} onClick={()=>{setTab(k);setSelCourse(null)}}
            style={{padding:'8px 16px',fontSize:13,fontWeight:500,background:'none',
              border:'none',borderBottom:tab===k?'2px solid #1a1a18':'2px solid transparent',
              cursor:'pointer',color:tab===k?'#1a1a18':'#888',marginBottom:-1}}>
            {label}
          </button>
        ))}
      </div>

      {tab==='plo' && <>
        <Card title="กราฟแมงมุม PLO">
          <div style={{height:320}}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} margin={{top:10,right:30,bottom:10,left:30}}>
                <PolarGrid stroke="#e8e6de"/>
                <PolarAngleAxis dataKey="name" tick={{fontSize:12,fill:'#666'}}/>
                <PolarRadiusAxis angle={90} domain={[0,100]} tick={{fontSize:10,fill:'#aaa'}}/>
                <Radar name="ระดับของคุณ" dataKey="ระดับของคุณ"
                  stroke="#1a1a18" fill="#1a1a18" fillOpacity={0.15} strokeWidth={2}/>
                <Radar name="เกณฑ์ขั้นต่ำ" dataKey="เกณฑ์ขั้นต่ำ"
                  stroke="#e8a020" fill="#e8a020" fillOpacity={0.08}
                  strokeWidth={1.5} strokeDasharray="5 3"/>
                <Tooltip formatter={v=>`${v}%`}/>
                <Legend iconSize={12} wrapperStyle={{fontSize:12}}/>
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="รายละเอียด PLO">
          {plo.map(p=><PLORow key={p.pid} p={p}/>)}
        </Card>
      </>}

      {tab==='plan' && (
        <Card title="แผนการศึกษา">
          {plan ? Object.entries(plan.plan).sort(([a],[b])=>{
            const na=a==='เลือก'?99:Number(a); const nb=b==='เลือก'?99:Number(b); return na-nb
          }).map(([year,sems])=>(
            <div key={year} style={{marginBottom:20}}>
              <h4 style={{fontSize:14,fontWeight:500,margin:'0 0 10px',color:'#1a1a18',
                paddingBottom:6,borderBottom:'1px solid #eae8e0'}}>
                {year==='เลือก'?'📚 วิชาเลือก':`ชั้นปีที่ ${year}`}
              </h4>
              {Object.entries(sems).sort(([a],[b])=>{
                const na=a==='เลือก'?99:Number(a); const nb=b==='เลือก'?99:Number(b); return na-nb
              }).map(([sem,courses])=>(
                <div key={sem} style={{marginBottom:12}}>
                  <div style={{fontSize:12,fontWeight:500,color:'#888',marginBottom:6}}>
                    {sem==='เลือก'?'เทอมเลือกได้':`ภาคการศึกษาที่ ${sem}`}
                  </div>
                  <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                    {courses.map(c=>{
                      const taken=byCourse[c.course_id]
                      return (
                        <div key={c.course_id}
                          style={{padding:'6px 10px',borderRadius:8,fontSize:12,border:'1px solid',
                            cursor:'pointer',background:taken?'#e6f4e8':'#f8f6f0',
                            borderColor:taken?'#a8d5b0':'#e0ddd6',color:taken?'#2a6b35':'#555'}}
                          onClick={()=>{setSelCourse(c.course_id);setTab('clo')}}>
                          <div style={{fontWeight:500}}>{c.course_id}</div>
                          <div style={{fontSize:11,marginTop:2}}>{c.course_name}</div>
                          <div style={{fontSize:10,color:'#aaa',marginTop:1}}>
                            {c.credits} หน่วยกิต{taken?<span style={{color:'#2a6b35'}}> ✓</span>:''}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )) : <p style={muted}>ไม่พบแผนการศึกษา</p>}
        </Card>
      )}

      {tab==='clo' && (
        <Card title="คะแนน CLO รายวิชา">
          <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:16}}>
            {Object.values(byCourse).map(c=>(
              <button key={c.course_id} onClick={()=>setSelCourse(c.course_id)}
                style={{padding:'5px 12px',fontSize:12,borderRadius:20,cursor:'pointer',
                  border:'1px solid',fontWeight:selCourse===c.course_id?500:400,
                  background:selCourse===c.course_id?'#1a1a18':'#fff',
                  color:selCourse===c.course_id?'#fff':'#555',
                  borderColor:selCourse===c.course_id?'#1a1a18':'#e0ddd6'}}>
                {c.course_id}
              </button>
            ))}
          </div>
          {selCourse ? (
            <>
              <div style={{fontSize:13,fontWeight:500,marginBottom:12}}>
                {byCourse[selCourse]?.course_name}
              </div>
              <CLOScorePanel course_id={selCourse} stid={user.stid||user.user_ref}/>
            </>
          ) : <p style={muted}>เลือกวิชาเพื่อดูคะแนน CLO</p>}
        </Card>
      )}
    </Shell>
  )
}

function PLORow({p}) {
  const pct=parseFloat(p.plo_pct)||0; const target=parseFloat(p.target_pct)||60; const pass=p.is_passed
  return (
    <div style={{marginBottom:16}}>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
        <span style={{fontSize:13,fontWeight:500}}>PLO {p.plo_id}</span>
        <div style={{display:'flex',gap:12,alignItems:'center'}}>
          <span style={{fontSize:12,color:'#888'}}>ผ่าน {p.passed_clo}/{p.total_clo} CLO</span>
          <span style={{fontSize:13,fontWeight:500,color:pass?'#2a7d4f':pct>=target*.7?'#b07d1a':'#b71c1c'}}>
            {Math.round(pct)}%
          </span>
          <span style={{fontSize:11,padding:'2px 8px',borderRadius:20,fontWeight:500,
            background:pass?'#e6f4e8':'#fdecea',color:pass?'#2a7d4f':'#b71c1c'}}>
            {pass?'✓ ผ่าน':'✗ ยังไม่ผ่าน'}
          </span>
        </div>
      </div>
      <p style={{fontSize:12,color:'#888',margin:'0 0 6px',lineHeight:1.5}}>{p.plo_detail}</p>
      <div style={{height:8,background:'#eae8e0',borderRadius:4,overflow:'hidden',position:'relative'}}>
        <div style={{height:'100%',width:`${Math.min(pct,100)}%`,borderRadius:4,transition:'width .5s',
          background:pass?'#2a7d4f':pct>=target*.7?'#e8a020':'#d44'}}/>
        <div style={{position:'absolute',top:0,left:`${target}%`,width:2,height:'100%',background:'#e8a020'}}/>
      </div>
      <div style={{textAlign:'right',marginTop:3}}>
        <span style={{fontSize:11,color:'#aaa'}}>เกณฑ์ {target}%</span>
      </div>
    </div>
  )
}

function Shell({user,logout,children}) {
  return (
    <div style={{minHeight:'100vh',background:'#f4f2ec',fontFamily:'Sarabun,system-ui,sans-serif'}}>
      <header style={{background:'#fff',borderBottom:'1px solid #eae8e0',padding:'0 2rem',height:56,
        display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:10}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:30,height:30,background:'#1a1a18',borderRadius:6,display:'flex',
            alignItems:'center',justifyContent:'center',color:'#fff',fontSize:14,fontWeight:700}}>P</div>
          <span style={{fontWeight:600,fontSize:15,color:'#1a1a18'}}>PLO Analytics</span>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:16}}>
          <span style={{fontSize:13,color:'#888'}}>{user?.st_name||user?.display_name}</span>
          <button onClick={logout} style={{fontSize:12,padding:'6px 12px',borderRadius:6,
            border:'1px solid #e0ddd6',background:'none',cursor:'pointer',color:'#666'}}>ออกจากระบบ</button>
        </div>
      </header>
      <main style={{maxWidth:900,margin:'0 auto',padding:'1.5rem'}}>{children}</main>
    </div>
  )
}
function Card({title,children}) {
  return (
    <div style={{background:'#fff',borderRadius:12,padding:'1.25rem',marginBottom:16,border:'1px solid #eae8e0'}}>
      <h3 style={{margin:'0 0 16px',fontSize:15,fontWeight:500}}>{title}</h3>
      {children}
    </div>
  )
}
function Spin() { return <div style={{padding:'3rem',textAlign:'center',color:'#aaa'}}>กำลังโหลด…</div> }
const infoBar={background:'#fff',borderRadius:12,padding:'1rem 1.25rem',marginBottom:16,
  border:'1px solid #eae8e0',display:'flex',gap:24,alignItems:'flex-start',flexWrap:'wrap'}
const il={margin:0,fontSize:11,color:'#aaa',marginBottom:2}
const iv={margin:0,fontSize:14,fontWeight:500,color:'#1a1a18'}
const muted={fontSize:13,color:'#aaa',padding:'1rem 0'}

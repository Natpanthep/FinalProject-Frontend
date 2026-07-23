import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import StudentDashboard from './pages/StudentDashboard'
import TeacherDashboard from './pages/TeacherDashboard'
import CurriculumManagerDashboard from './pages/CurriculumManagerDashboard'
import AcademicAffairsDashboard from './pages/AcademicAffairsDashboard'

function PrivateRoute({ children, role }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center',
      justifyContent:'center', color:'#888', fontFamily:'system-ui' }}>
      กำลังโหลด…
    </div>
  )
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) {
    if (user.role === 'teacher') return <Navigate to="/teacher" replace />
    if (user.role === 'curriculum_manager') return <Navigate to="/manager" replace />
    if (user.role === 'academic_affairs') return <Navigate to="/academic" replace />
    return <Navigate to="/student" replace />
  }
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/student"  element={
            <PrivateRoute role="student"><StudentDashboard /></PrivateRoute>
          } />
          <Route path="/teacher"  element={
            <PrivateRoute role="teacher"><TeacherDashboard /></PrivateRoute>
          } />
          <Route path="/manager"  element={
            <PrivateRoute role="curriculum_manager"><CurriculumManagerDashboard /></PrivateRoute>
          } />
          <Route path="/academic" element={
            <PrivateRoute role="academic_affairs"><AcademicAffairsDashboard /></PrivateRoute>
          } />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

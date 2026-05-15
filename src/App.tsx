import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ToastHost from './components/ToastHost'
import Setup from './pages/Setup'
import Bargain from './pages/Bargain'
import Result from './pages/Result'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/setup" replace />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/bargain" element={<Bargain />} />
        <Route path="/result" element={<Result />} />
        <Route path="*" element={<Navigate to="/setup" replace />} />
      </Routes>
      <ToastHost />
    </Layout>
  )
}

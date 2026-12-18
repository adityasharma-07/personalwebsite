import Resume from './pages/Resume'
import Sky from './pages/Sky'

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path === '/resume' ? <Resume /> : <Sky />
}

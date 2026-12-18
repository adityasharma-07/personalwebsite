import Desktop from './desktop/Desktop'
import Resume from './pages/Resume'
import Sky from './pages/Sky'

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/resume') return <Resume />
  if (path === '/desktop') return <Desktop />
  return <Sky />
}

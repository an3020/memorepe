export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', background: 'white', fontFamily: 'Arial, sans-serif', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid #f0f0f0' }}>
        <a href="/" style={{ fontSize: '18px', fontWeight: '500', textDecoration: 'none', color: '#111' }}>
          memo<span style={{ color: '#059669' }}>repe</span>
        </a>
        <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
          <a href="/explorar" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Explorar</a>
          <a href="/blog" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Blog</a>
          <a href="/dashboard" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Entrar</a>
        </div>
      </nav>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 24px' }}>
        <div style={{ maxWidth: '440px', textAlign: 'center' }}>
          <p style={{ fontSize: '64px', fontWeight: '500', color: '#059669', margin: '0 0 8px 0', letterSpacing: '-2px' }}>404</p>
          <h1 style={{ fontSize: '22px', fontWeight: '500', color: '#111', margin: '0 0 12px 0' }}>Esta página no existe</h1>
          <p style={{ fontSize: '14px', color: '#6b7280', lineHeight: '1.6', margin: '0 0 28px 0' }}>
            Es posible que el enlace esté mal escrito o que el banco ya no esté disponible. Puedes buscar otro banco de preguntas o volver al inicio.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="/explorar" style={{ display: 'inline-block', padding: '10px 20px', fontSize: '14px', fontWeight: '500', color: 'white', background: '#059669', borderRadius: '10px', textDecoration: 'none' }}>
              Explorar bancos
            </a>
            <a href="/" style={{ display: 'inline-block', padding: '10px 20px', fontSize: '14px', fontWeight: '500', color: '#065f46', background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: '10px', textDecoration: 'none' }}>
              Ir al inicio
            </a>
          </div>
        </div>
      </main>
    </div>
  )
}

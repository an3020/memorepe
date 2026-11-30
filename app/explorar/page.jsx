import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { Fragment } from 'react'
import FeedbackButton from '@/app/components/FeedbackButton'
import BuscadorExplorar from '@/app/components/BuscadorExplorar'
import ModalQuiz from '@/app/components/ModalQuiz'
import { mostrarEstudiando } from '@/lib/estudiando'

export const metadata = {
  title: 'Explorar bancos de preguntas para exámenes | Memorepe',
  description: 'Busca entre los bancos de preguntas públicos de Memorepe: parciales universitarios, exámenes de ingreso y de manejo. Estudia gratis con repetición espaciada.',
  alternates: { canonical: '/explorar' },
}

export default async function Explorar({ searchParams }) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch (e) {}
        }
      }
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const params = await searchParams
  const categoria = params?.categoria || ''
  const busqueda = params?.q || ''
  const esBusquedaAutor = busqueda.startsWith('@')

  let quizzes = []
  let autorEncontrado = null

  if (esBusquedaAutor) {
    const username = busqueda.slice(1).toLowerCase()
    const { data: usuarioData } = await supabase
      .from('users')
      .select('id, username')
      .ilike('username', username)
      .single()

    if (usuarioData) {
      autorEncontrado = usuarioData
      let query = supabase
        .from('quizzes')
        .select('*, users(username)')
        .eq('visibility', 'public')
        .eq('user_id', usuarioData.id)
        .order('student_count', { ascending: false })

      if (categoria) query = query.eq('category', categoria)
      const { data } = await query
      quizzes = data || []
    }
  } else {
    let query = supabase
      .from('quizzes')
      .select('*, users(username)')
      .eq('visibility', 'public')
      .order('student_count', { ascending: false })

    if (categoria) query = query.eq('category', categoria)

    // Búsqueda por palabras: primero los bancos que tienen TODAS las palabras,
    // después los que tienen algunas (ver supabase/2026-10-04-busqueda-por-palabras.sql)
    let rpcOk = false
    if (busqueda) {
      const { data: hits, error: errBusqueda } = await supabase
        .rpc('search_quizzes', { p_q: busqueda, p_categoria: categoria || null })
      if (!errBusqueda && hits) {
        rpcOk = true
        if (hits.length > 0) {
          const { data } = await supabase
            .from('quizzes')
            .select('*, users(username)')
            .in('id', hits.map(h => h.id))
          const porId = Object.fromEntries((data || []).map(q => [q.id, q]))
          quizzes = hits
            .filter(h => porId[h.id])
            .map(h => ({ ...porId[h.id], _parcial: h.coincidencias < h.total }))
        }
      } else {
        // Si la función todavía no existe en Supabase, búsqueda clásica
        query = query.or('title.ilike.%' + busqueda + '%,subject.ilike.%' + busqueda + '%')
      }
    }

    if (!rpcOk) {
      const { data } = await query
      quizzes = data || []
    }
  }

  const completos = quizzes.filter(q => !q._parcial)
  const parciales = quizzes.filter(q => q._parcial)
  const primerParcialId = parciales[0]?.id

  // Paginación: la página pesaba cientos de KB con todos los bancos. Se muestran de a 24
  // y el enlace "Ver más" amplía la lista (es un enlace común, Google lo puede seguir).
  const POR_PAGINA = 24
  const pagina = Math.max(1, parseInt(params?.pagina, 10) || 1)
  const visibles = quizzes.slice(0, pagina * POR_PAGINA)
  const hayMas = quizzes.length > visibles.length

  // Registrar la búsqueda (admin: qué busca la gente y qué no encuentra)
  if (busqueda && !esBusquedaAutor) {
    const { error: errLog } = await supabase.rpc('log_search', {
      p_q: busqueda, p_resultados: completos.length, p_categoria: categoria || null, p_parciales: parciales.length,
    })
    if (errLog) await supabase.rpc('log_search', { p_q: busqueda, p_resultados: completos.length, p_categoria: categoria || null })
  }

  let progressMap = {}
  if (user && quizzes.length > 0) {
    const quizIds = quizzes.map(q => q.id)
    const { data: progressData } = await supabase
      .rpc('get_user_quizzes_progress', { p_user_id: user.id, p_quiz_ids: quizIds })
    if (progressData) {
      progressData.forEach(p => { progressMap[p.quiz_id] = p })
    }
  }

  const categorias = [
    { value: '', label: 'Todo' },
    { value: 'derecho', label: 'Derecho' },
    { value: 'medicina', label: 'Medicina' },
    { value: 'economia', label: 'Economia' },
    { value: 'historia', label: 'Historia' },
    { value: 'idiomas', label: 'Idiomas' },
    { value: 'exactas', label: 'Exactas' },
    { value: 'otro', label: 'Otro' },
  ]

  const catColors = {
    derecho:  { bg: '#e0f2fe', color: '#0369a1' },
    medicina: { bg: '#d1fae5', color: '#065f46' },
    economia: { bg: '#fef3c7', color: '#92400e' },
    historia: { bg: '#fce7f3', color: '#9d174d' },
    idiomas:  { bg: '#ede9fe', color: '#5b21b6' },
    exactas:  { bg: '#e0e7ff', color: '#3730a3' },
    otro:     { bg: '#f3f4f6', color: '#374151' },
  }

  const pillBase = { fontSize: '12px', padding: '5px 14px', borderRadius: '20px', border: '1px solid #e5e7eb', color: '#6b7280', textDecoration: 'none', display: 'inline-block' }
  const pillActive = { ...pillBase, border: '1px solid #6ee7b7', background: '#d1fae5', color: '#065f46', fontWeight: '500' }

  function buildUrl(cat, q) {
    const parts = []
    if (cat) parts.push('categoria=' + cat)
    if (q) parts.push('q=' + encodeURIComponent(q))
    return '/explorar' + (parts.length ? '?' + parts.join('&') : '')
  }

  function timeAgo(dateStr) {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = Math.floor((now - date) / 1000)
    if (diff < 60) return 'hace un momento'
    if (diff < 3600) return 'hace ' + Math.floor(diff / 60) + ' min'
    if (diff < 86400) return 'hace ' + Math.floor(diff / 3600) + ' h'
    if (diff < 604800) return 'hace ' + Math.floor(diff / 86400) + ' dias'
    return date.toLocaleDateString('es-AR')
  }

  return (
    <div style={{ minHeight: '100vh', background: 'white', fontFamily: 'Arial, sans-serif' }}>
      <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid #f0f0f0' }}>
        <a href="/dashboard" style={{ fontSize: '18px', fontWeight: '500', textDecoration: 'none', color: '#111' }}>
          memo<span style={{ color: '#059669' }}>repe</span>
        </a>
        <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
          <a href="/dashboard" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Inicio</a>
          <a href="/explorar" style={{ fontSize: '13px', fontWeight: '500', color: '#111', textDecoration: 'none' }}>Explorar</a>
          <a href="/blog" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Blog</a>
          <a href="/crear-quiz" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Crear quiz</a>
        </div>
      </nav>

      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '32px 24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '500', color: '#111', marginBottom: '6px' }}>Explorar quizzes</h1>
        <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '20px' }}>{quizzes.length} quizzes publicos disponibles</p>

        <BuscadorExplorar defaultValue={busqueda} categoria={categoria} />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '24px' }}>
          {categorias.map(cat => {
            const isActive = categoria === cat.value || (!categoria && cat.value === '')
            return (
              <a key={cat.value} href={buildUrl(cat.value, busqueda)} style={isActive ? pillActive : pillBase}>
                {cat.label}
              </a>
            )
          })}
        </div>

        {esBusquedaAutor && (
          <div style={{ marginBottom: '16px' }}>
            {autorEncontrado ? (
              <p style={{ fontSize: '13px', color: '#6b7280' }}>
                Quizzes de <strong style={{ color: '#059669' }}>@{autorEncontrado.username}</strong> · {quizzes.length} resultado{quizzes.length !== 1 ? 's' : ''}
              </p>
            ) : (
              <p style={{ fontSize: '13px', color: '#6b7280' }}>
                No encontramos el usuario <strong>{busqueda}</strong>
              </p>
            )}
          </div>
        )}

        {!esBusquedaAutor && busqueda && (
          <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '16px' }}>
            Resultados para <strong>{busqueda}</strong>
          </p>
        )}

        {quizzes.length > 0 ? (
          <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '12px' }}>
            {visibles.map(quiz => {
              const catStyle = catColors[quiz.category] || catColors.otro
              const username = quiz.users?.username
              const fechaActualizacion = timeAgo(quiz.updated_at || quiz.created_at)
              const p = progressMap[quiz.id]
              const tieneProgreso = p && p.seen > 0

              const metaParts = [
                quiz.subject,
                quiz.faculty,
                quiz.teacher && 'Prof. ' + quiz.teacher,
                quiz.year_course,
              ].filter(Boolean)

              const urlEstudiar = user
                ? '/estudiar/' + quiz.id + '/inicio'
                : '/estudiar/' + quiz.id + '?modo=invitado'

              const esMio = user && quiz.user_id === user.id

              const cabeceraParcial = quiz.id === primerParcialId && (
                <div style={{ gridColumn: '1 / -1', fontSize: '13px', color: '#6b7280', margin: completos.length ? '16px 0 0' : '0' }}>
                  {completos.length
                    ? 'También puede servirte'
                    : 'No encontramos bancos con todas las palabras. Estos coinciden en parte.'}
                </div>
              )

              return (
                <Fragment key={quiz.id}>
                {cabeceraParcial}
                <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column' }}>

                  <div style={{ marginBottom: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '500', padding: '2px 8px', borderRadius: '6px', background: catStyle.bg, color: catStyle.color }}>
                      {quiz.category || 'Otro'}
                    </span>
                  </div>

                  <a href={quiz.slug ? '/q/' + quiz.slug : '/quiz/' + quiz.id} style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#111', marginBottom: '4px', lineHeight: '1.3', textDecoration: 'none' }}>
                    {quiz.title}
                  </a>

                  {metaParts.length > 0 && (
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '10px', lineHeight: '1.5' }}>
                      {metaParts.join(' · ')}
                    </div>
                  )}

                  {quiz.description && (
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '10px', lineHeight: '1.5', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {quiz.description}
                    </div>
                  )}

                  {quiz.notes && (
                    <div style={{ fontSize: '12px', color: '#78350f', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '8px 10px', marginBottom: '10px', lineHeight: '1.4', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {quiz.notes}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '12px', marginBottom: tieneProgreso ? '10px' : '0' }}>
                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>{quiz.question_count} preguntas</span>
                    {mostrarEstudiando(quiz.student_count) && <span style={{ fontSize: '12px', color: '#9ca3af' }}>{quiz.student_count} estudiando</span>}
                    {quiz.official_source && <span title={'Respuestas oficiales · ' + quiz.official_source} style={{ fontSize: '12px', color: '#059669' }}>✓ Respuestas oficiales</span>}
                  </div>

                  {tieneProgreso && (
                    <div style={{ marginTop: '10px', padding: '8px 10px', background: '#f9fafb', borderRadius: '8px' }}>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', marginBottom: '6px' }}>
                        <span style={{ color: '#6b7280' }}>Round {p.round}</span>
                        <span style={{ color: '#059669', fontWeight: '500' }}>{p.dominated_pct}% dominadas</span>
                        {p.due_today > 0 && <span style={{ color: '#d97706', fontWeight: '500' }}>{p.due_today} para repasar hoy</span>}
                        {p.unseen > 0 && <span style={{ color: '#9ca3af' }}>{p.unseen} sin ver</span>}
                      </div>
                      <div style={{ height: '3px', background: '#e5e7eb', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: p.dominated_pct + '%', background: '#059669', borderRadius: '3px' }} />
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f0f0', paddingTop: '10px', marginTop: 'auto' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {username && (
                        <a href={'/usuario/' + username} style={{ fontSize: '11px', color: '#059669', fontWeight: '500', textDecoration: 'none' }}>@{username}</a>
                      )}
                      <span style={{ fontSize: '11px', color: '#9ca3af' }}>{fechaActualizacion}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <ModalQuiz quiz={quiz} progressMap={progressMap} />
                      {esMio && (
                        <a href={'/quiz/' + quiz.id + '/gestionar'} style={{ fontSize: '12px', fontWeight: '500', color: '#6b7280', background: 'white', border: '1px solid #e5e7eb', padding: '5px 12px', borderRadius: '6px', textDecoration: 'none' }}>
                          Gestionar
                        </a>
                      )}
                      <a href={urlEstudiar} style={{ fontSize: '12px', fontWeight: '500', color: '#065f46', background: '#d1fae5', border: '1px solid #6ee7b7', padding: '5px 12px', borderRadius: '6px', textDecoration: 'none' }}>
                        {tieneProgreso ? 'Continuar' : 'Estudiar'}
                      </a>
                    </div>
                  </div>
                </div>
                </Fragment>
              )
            })}
          </div>
          {hayMas && (
            <div style={{ textAlign: 'center', marginTop: '24px' }}>
              <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '10px' }}>
                Mostrando {visibles.length} de {quizzes.length}
              </p>
              <a
                href={buildUrl(categoria, busqueda) + (buildUrl(categoria, busqueda).includes('?') ? '&' : '?') + 'pagina=' + (pagina + 1)}
                style={{ display: 'inline-block', padding: '10px 24px', fontSize: '13px', fontWeight: '500', color: '#065f46', background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: '10px', textDecoration: 'none' }}
              >
                Ver más quizzes
              </a>
            </div>
          )}
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 24px' }}>
            <p style={{ fontSize: '16px', fontWeight: '500', color: '#111', marginBottom: '8px' }}>
              {busqueda ? 'No encontramos resultados' : 'No hay quizzes en esta categoria'}
            </p>
            <p style={{ fontSize: '13px', color: '#9ca3af' }}>
              {busqueda ? 'Proba con otro termino.' : 'Se el primero en crear uno.'}
            </p>
          </div>
        )}
      </div>
      <FeedbackButton />
    </div>
  )
}

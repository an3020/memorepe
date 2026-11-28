import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { mostrarEstudiando } from '@/lib/estudiando'
import { bancoIndexable } from '@/lib/seo'

function getLabels(type) {
  const map = {
    universitario: { subject: 'Materia', faculty: 'Facultad', teacher: 'Cátedra', year_course: 'Año / Curso' },
    conducir:      { subject: 'Municipio / Distrito', faculty: 'País', teacher: 'Curso', year_course: 'Año' },
    certificacion: { subject: 'Certificación', faculty: 'Organismo', teacher: 'Promoción', year_course: 'Año' },
    idiomas:       { subject: 'Examen', faculty: 'Nivel', teacher: 'Comisión', year_course: 'Año' },
    oposiciones:   { subject: 'Organismo', faculty: 'País', teacher: 'Convocatoria', year_course: 'Año' },
  }
  return map[type] || map.universitario
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } catch (e) {}
        }
      }
    }
  )
  const { data: quiz } = await supabase.from('quizzes').select('title, description, notes, subject, faculty, question_count, visibility, users(username)').eq('slug', slug).single()
  if (!quiz) return { title: 'Quiz no encontrado — Memorepe' }
  const desc = quiz.description ||
    `${quiz.question_count} preguntas de ${quiz.subject || 'estudio'}${quiz.faculty ? ' · ' + quiz.faculty : ''}. Estudiá gratis con repetición espaciada en Memorepe.`
  // Título para Google: el título del banco + palabras clave al final.
  // En la interfaz el banco sigue mostrando solo su título.
  const extras = []
  // "Preguntero" es un término argentino: no se agrega en México, Perú (allá es "balotario"), Panamá ni EE. UU.
  const otroPais = /UNAM|CENEVAL|EXANI|IPN|UAM|MTC|Per[uú]|balotario|USCIS|ciudadan|citizenship|Panam[aá]|Sertracen|ATTT/i.test((quiz.faculty || '') + ' ' + quiz.title)
  if (!otroPais && !/pregunter/i.test(quiz.title)) extras.push('Preguntero')
  const sinTildes = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (quiz.faculty && !sinTildes(quiz.title).includes(sinTildes(quiz.faculty))) extras.push(quiz.faculty)
  const seoTitle = quiz.title + (extras.length ? ' | ' + extras.join(' ') : '') + ' — Memorepe'

  return {
    title: seoTitle,
    description: desc,
    alternates: { canonical: 'https://memorepe.com/q/' + slug },
    // Bancos chicos o no públicos: se pueden estudiar, pero no se indexan
    ...(bancoIndexable(quiz) ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title: seoTitle,
      description: desc,
      type: 'website',
      url: 'https://memorepe.com/q/' + slug,
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Memorepe: tu próximo examen ya tiene fecha' }],
    },
  }
}

export default async function QuizSlug({ params }) {
  const { slug } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } catch (e) {}
        }
      }
    }
  )

  const { data: quiz } = await supabase.from('quizzes').select('*, users(username)').eq('slug', slug).single()

  if (!quiz || quiz.visibility === 'private') {
    return (
      <div style={{ minHeight: '100vh', background: 'white', fontFamily: 'Arial, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '16px', fontWeight: '500', color: '#111', marginBottom: '8px' }}>Quiz no disponible</p>
          <a href="/explorar" style={{ fontSize: '13px', color: '#059669', textDecoration: 'none' }}>Explorar quizzes públicos</a>
        </div>
      </div>
    )
  }

  const { data: questions } = await supabase.from('questions').select('id, body, type').eq('quiz_id', quiz.id).order('order').limit(15)

  const catColors = {
    derecho: { bg: '#e0f2fe', color: '#0369a1' },
    medicina: { bg: '#d1fae5', color: '#065f46' },
    economia: { bg: '#fef3c7', color: '#92400e' },
    historia: { bg: '#fce7f3', color: '#9d174d' },
    idiomas: { bg: '#ede9fe', color: '#5b21b6' },
    exactas: { bg: '#e0e7ff', color: '#3730a3' },
    otro: { bg: '#f3f4f6', color: '#374151' },
  }

  const catStyle = catColors[quiz.category] || catColors.otro
  const username = quiz.users?.username
  const pageUrl = 'https://memorepe.com/q/' + slug
  const labels = getLabels(quiz.content_type)

  const metaItems = [
    quiz.subject     && { label: labels.subject,     value: quiz.subject },
    quiz.faculty     && { label: labels.faculty,     value: quiz.faculty },
    quiz.teacher     && { label: labels.teacher,     value: quiz.teacher },
    quiz.year_course && { label: labels.year_course, value: quiz.year_course },
    username         && { label: 'Autor',            value: '@' + username, href: '/usuario/' + username },
    { label: 'Preguntas',  value: quiz.question_count },
    mostrarEstudiando(quiz.student_count) && { label: 'Estudiando', value: quiz.student_count },
    quiz.official_source && { label: 'Respuestas', value: '✓ Oficiales · ' + quiz.official_source },
  ].filter(Boolean)

  const quizSchema = {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    'name': quiz.title,
    'description': quiz.description || `${quiz.question_count} preguntas de ${quiz.subject || 'estudio'} con repetición espaciada en Memorepe.`,
    'url': pageUrl,
    'numberOfQuestions': quiz.question_count,
    ...(quiz.subject && { 'about': { '@type': 'Thing', 'name': quiz.subject } }),
    ...(quiz.faculty && { 'educationalAlignment': { '@type': 'AlignmentObject', 'targetName': quiz.faculty } }),
    'provider': { '@type': 'Organization', 'name': 'Memorepe', 'url': 'https://memorepe.com' },
    ...(username && { 'author': { '@type': 'Person', 'name': '@' + username, 'url': 'https://memorepe.com/usuario/' + username } }),
  }

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      { '@type': 'ListItem', 'position': 1, 'name': 'Inicio', 'item': 'https://memorepe.com' },
      { '@type': 'ListItem', 'position': 2, 'name': 'Explorar', 'item': 'https://memorepe.com/explorar' },
      { '@type': 'ListItem', 'position': 3, 'name': quiz.title, 'item': pageUrl },
    ],
  }

  return (
    <div style={{ minHeight: '100vh', background: 'white', fontFamily: 'Arial, sans-serif' }}>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(quizSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid #f0f0f0' }}>
        <a href="/" style={{ fontSize: '18px', fontWeight: '500', letterSpacing: '-0.5px', textDecoration: 'none', color: '#111' }}>
          memo<span style={{ color: '#059669' }}>repe</span>
        </a>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <a href="/blog" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Blog</a>
          <a href="/explorar" style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'none' }}>Explorar</a>
          <a href="/dashboard" style={{ fontSize: '13px', fontWeight: '500', color: '#065f46', background: '#d1fae5', border: '1px solid #6ee7b7', padding: '6px 14px', borderRadius: '8px', textDecoration: 'none' }}>
            Entrar
          </a>
        </div>
      </nav>

      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '48px 24px' }}>

        <div style={{ marginBottom: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: '500', padding: '2px 8px', borderRadius: '6px', background: catStyle.bg, color: catStyle.color }}>
            {quiz.category || 'Otro'}
          </span>
        </div>

        <h1 style={{ fontSize: '32px', fontWeight: '500', color: '#111', lineHeight: '1.2', marginBottom: '24px', letterSpacing: '-0.5px' }}>
          {quiz.title}
        </h1>

        <div style={{ border: '1px solid #e5e7eb', borderRadius: '12px', overflow: 'hidden', marginBottom: '24px' }}>
          {metaItems.map(({ label, value, href }, i) => (
            <div key={label} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '11px 16px',
              background: i % 2 === 0 ? 'white' : '#f9fafb',
              borderBottom: i < metaItems.length - 1 ? '1px solid #f0f0f0' : 'none',
            }}>
              <span style={{ fontSize: '13px', color: '#9ca3af' }}>{label}</span>
              {href
                ? <a href={href} style={{ fontSize: '13px', fontWeight: '500', color: '#059669', textDecoration: 'none' }}>{value}</a>
                : <span style={{ fontSize: '13px', fontWeight: '500', color: '#111' }}>{value}</span>
              }
            </div>
          ))}
        </div>

        {quiz.description && (
          <p style={{ fontSize: '15px', color: '#374151', lineHeight: '1.7', marginBottom: '16px' }}>
            {quiz.description}
          </p>
        )}

        {quiz.notes && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px 16px', marginBottom: '24px', fontSize: '14px', color: '#78350f', lineHeight: '1.5', whiteSpace: 'pre-line' }}>
            <p style={{ fontSize: '11px', fontWeight: '600', color: '#92400e', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Notas del autor
            </p>
            {quiz.notes}
          </div>
        )}

        {/* CTA principal — dos opciones */}
        <div style={{ background: '#f0fdf4', border: '1px solid #6ee7b7', borderRadius: '16px', padding: '28px', marginBottom: '40px', textAlign: 'center' }}>
          <div style={{ fontSize: '32px', marginBottom: '12px' }}>🎯</div>
          <h2 style={{ fontSize: '18px', fontWeight: '500', color: '#065f46', marginBottom: '8px' }}>
            Estudiá este quiz con repetición espaciada
          </h2>
          <p style={{ fontSize: '14px', color: '#059669', lineHeight: '1.6', marginBottom: '24px', maxWidth: '420px', margin: '0 auto 24px' }}>
            Memorepe usa un algoritmo científico que te muestra cada pregunta en el momento exacto antes de que la olvides.
          </p>

          {/* Botón principal: registrado */}
          <a
            href={'/estudiar/' + quiz.id + '/inicio'}
            style={{ display: 'block', padding: '14px 32px', fontSize: '15px', fontWeight: '500', color: 'white', background: '#059669', borderRadius: '10px', textDecoration: 'none', marginBottom: '10px' }}
          >
            Empezar a estudiar gratis →
          </a>
          <p style={{ fontSize: '12px', color: '#059669', marginBottom: '16px' }}>
            Solo necesitás una cuenta de Google. Es gratis.
          </p>

          {/* Separador */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div style={{ flex: 1, height: '1px', background: '#6ee7b7' }} />
            <span style={{ fontSize: '12px', color: '#6ee7b7' }}>o</span>
            <div style={{ flex: 1, height: '1px', background: '#6ee7b7' }} />
          </div>

          {/* Botón secundario: invitado */}
          <a
            href={'/estudiar/' + quiz.id + '?modo=invitado'}
            style={{ display: 'block', padding: '12px 32px', fontSize: '13px', fontWeight: '500', color: '#065f46', background: 'white', border: '1px solid #6ee7b7', borderRadius: '10px', textDecoration: 'none' }}
          >
            Probar 20 preguntas sin registrarse
          </a>
          <p style={{ fontSize: '11px', color: '#9ca3af', marginTop: '8px' }}>
            Sin cuenta · Sin progreso guardado · Con publicidad
          </p>
        </div>

        {questions && questions.length > 0 && (
          <div style={{ marginBottom: '40px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: '500', color: '#111', marginBottom: '6px' }}>
              Preguntas de este quiz
            </h2>
            <p style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '20px' }}>
              Mostramos {questions.length} de {quiz.question_count} preguntas. Registrate para estudiarlas todas.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {questions.map((q, idx) => (
                <div key={q.id} style={{ border: '1px solid #e5e7eb', borderRadius: '10px', padding: '16px' }}>
                  <div style={{ fontSize: '11px', color: '#9ca3af', marginBottom: '6px', display: 'flex', gap: '8px' }}>
                    <span>{idx + 1}</span><span>·</span>
                    <span>{q.type === 'single' ? 'Una correcta' : 'Múltiple correcta'}</span>
                  </div>
                  <div style={{ fontSize: '14px', color: '#111', lineHeight: '1.5' }}>{q.body}</div>
                </div>
              ))}
            </div>
            {quiz.question_count > 15 && (
              <div style={{ marginTop: '16px', border: '1px dashed #e5e7eb', borderRadius: '10px', padding: '20px', textAlign: 'center' }}>
                <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '12px' }}>
                  + {quiz.question_count - 15} preguntas más disponibles
                </p>
                <a href={'/estudiar/' + quiz.id + '/inicio'} style={{ fontSize: '13px', fontWeight: '500', color: '#059669', textDecoration: 'none' }}>
                  Estudiar todas las preguntas gratis →
                </a>
              </div>
            )}
          </div>
        )}

        <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: '32px', marginBottom: '32px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '500', color: '#111', marginBottom: '12px' }}>
            ¿Qué es Memorepe?
          </h2>
          <p style={{ fontSize: '14px', color: '#6b7280', lineHeight: '1.7', marginBottom: '16px' }}>
            Memorepe es una plataforma de estudio gratuita basada en repetición espaciada — el método científicamente probado para aprender más en menos tiempo. El algoritmo SM-2 calcula cuándo necesitás repasar cada pregunta para no olvidarla, y el planificador de exámenes te dice exactamente cuánto estudiar cada día para llegar preparado.
          </p>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <a href="/explorar" style={{ fontSize: '13px', color: '#059669', textDecoration: 'none', fontWeight: '500' }}>Explorar más quizzes →</a>
            <a href="/" style={{ fontSize: '13px', color: '#6b7280', textDecoration: 'none' }}>Conocer Memorepe →</a>
          </div>
        </div>

      </div>

      <footer style={{ borderTop: '1px solid #f0f0f0', padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <a href="/" style={{ fontSize: '14px', fontWeight: '500', color: '#9ca3af', textDecoration: 'none' }}>
          memo<span style={{ color: '#059669' }}>repe</span>
        </a>
        <div style={{ display: 'flex', gap: '16px' }}>
          <a href="/blog" style={{ fontSize: '12px', color: '#d1d5db', textDecoration: 'none' }}>Blog</a>
          <a href="/explorar" style={{ fontSize: '12px', color: '#d1d5db', textDecoration: 'none' }}>Explorar</a>
          <a href="/privacidad" style={{ fontSize: '12px', color: '#d1d5db', textDecoration: 'none' }}>Privacidad</a>
          <a href="/terminos" style={{ fontSize: '12px', color: '#d1d5db', textDecoration: 'none' }}>Términos</a>
        </div>
      </footer>
    </div>
  )
}

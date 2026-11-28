import { MetadataRoute } from 'next'
import { createClient } from '@/lib/supabase'
import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { MIN_PREGUNTAS_INDEX } from '@/lib/seo'
import { estaPublicado } from '@/lib/blog'

export const revalidate = 0 // siempre fresco

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createClient()

  const { data: quizzes } = await supabase
    .from('quizzes')
    .select('id, slug, updated_at, user_id')
    .eq('visibility', 'public')
    .gte('question_count', MIN_PREGUNTAS_INDEX) // los bancos chicos no se indexan

  // Solo perfiles con al menos un banco indexable (los perfiles vacíos no aportan)
  const autores = new Set((quizzes || []).map(q => q.user_id))
  const { data: todosUsers } = await supabase
    .from('users')
    .select('id, username, created_at')
  const users = (todosUsers || []).filter(u => autores.has(u.id) && u.username)

  // Solo quizzes SIN slug (los viejos)
  const quizUrls = quizzes?.filter(q => !q.slug).map(quiz => ({
    url: `https://memorepe.com/quiz/${quiz.id}`,
    lastModified: new Date(quiz.updated_at || new Date()),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  })) || []

  // Solo quizzes CON slug (los nuevos, mayor prioridad)
  const quizSlugUrls = quizzes?.filter(q => q.slug).map(quiz => ({
    url: `https://memorepe.com/q/${quiz.slug}`,
    lastModified: new Date(quiz.updated_at || new Date()),
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  })) || []

  const userUrls = users.map(user => ({
    url: `https://memorepe.com/usuario/${user.username}`,
    lastModified: new Date(user.created_at),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }))

  const postsDir = path.join(process.cwd(), 'app/blog/posts')
  const blogUrls: MetadataRoute.Sitemap = fs.existsSync(postsDir)
    ? fs.readdirSync(postsDir)
      .filter(f => f.endsWith('.md'))
      .flatMap(file => {
        const { data } = matter(fs.readFileSync(path.join(postsDir, file), 'utf8'))
        if (!estaPublicado(data.date)) return [] // programadas: todavía no
        return [{
          url: `https://memorepe.com/blog/${data.slug || file.replace('.md', '')}`,
          lastModified: new Date(data.date || new Date()),
          changeFrequency: 'monthly' as const,
          priority: 0.8,
        }]
      })
    : []

  return [
    {
      url: 'https://memorepe.com',
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 1,
    },
    {
      url: 'https://memorepe.com/explorar',
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.9,
    },
    {
      url: 'https://memorepe.com/ayuda',
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    },
    {
      url: 'https://memorepe.com/blog',
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    ...blogUrls,
    ...quizSlugUrls,
    ...quizUrls,
    ...userUrls,
  ]
}
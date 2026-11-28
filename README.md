# Memorepe

Plataforma de estudio con **repetición espaciada** (algoritmo SM-2), planificador de exámenes y bancos de preguntas de opción múltiple. Pensada para estudiantes universitarios de habla hispana. Sitio: [memorepe.com](https://memorepe.com).

## Stack

- **Frontend:** Next.js 16 (App Router, Turbopack) y React 19
- **Base de datos y auth:** Supabase (PostgreSQL, RLS, login con Google)
- **Deploy:** Vercel (despliegue automático desde la rama `main`)
- **IA:** API de Anthropic, para importar preguntas desde Word, PDF o texto libre
- **Librerías de apoyo:** `pdfjs-dist`, `mammoth`, `gray-matter`, `remark`, `remark-html`

## Cómo correrlo en local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Crea un archivo `.env.local` con estas variables (los valores están en Supabase, Anthropic y Vercel; **nunca** se suben al repositorio):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ANTHROPIC_API_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Otros comandos: `npm run build`, `npm run start`, `npm run lint`.

## Estructura

```
app/
  page.tsx                 Landing
  dashboard/               Panel del usuario
  explorar/                Búsqueda de bancos públicos
  q/[slug]/                Página pública de un banco (SEO)
  quiz/[id]/               Bancos antiguos, sin slug
  estudiar/[id]/           Modo estudio (SM-2)
  planificador/            Planificador de exámenes
  crear-quiz/              Crear bancos y cargar preguntas
  usuario/[username]/      Perfil público
  blog/                    Blog; las entradas son archivos .md en blog/posts
  admin/                   Panel de administración
  components/              Componentes de cliente compartidos
  sitemap.ts, robots.ts    SEO técnico
  not-found.jsx, error.jsx Páginas de error
lib/                       Utilidades (supabase, seo, blog, niveles, fechas...)
supabase/                  Scripts SQL con fecha, para ejecutar en el SQL Editor
contenido/                 Material fuente de bancos oficiales (CSV)
public/                    Imágenes y archivos estáticos (blog, preguntas)
proxy.ts                   Refresco de sesión, bloqueo de usuarios y caché de rutas públicas (antes middleware.ts)
```

## Convenciones del proyecto

- **Estilos inline** (`style={{ }}`). No se usa Tailwind.
- Color principal: verde `#059669` (claro `#d1fae5`, borde `#6ee7b7`).
- Las páginas con consultas a Supabase son Server Components; los componentes con eventos van en `app/components/` como Client Components.
- Mensajes del sistema y ayuda en español neutro.
- Los cambios en la base de datos se guardan como un `.sql` con fecha en `supabase/`.
- Next.js 16 tiene cambios respecto de versiones anteriores: ante la duda, consultar la documentación incluida en `node_modules/next/dist/docs/`.

## Blog y publicación programada

Cada entrada es un `.md` en `app/blog/posts/` con este encabezado:

```
---
title: "Título de la entrada"
slug: "slug-de-la-entrada"
date: "2026-12-01"
excerpt: "Resumen corto, para el listado y el SEO."
image: "/blog/portada.svg"
---
```

Una entrada solo se muestra cuando su `date` (formato `YYYY-MM-DD`) es hoy o anterior, según la hora de Argentina. Las de fecha futura quedan ocultas en el listado, en el sitemap y en su URL (404). No hace falta volver a desplegar para publicarlas. La lógica está en `lib/blog.js`.

## Bancos de preguntas

Los bancos se pueden cargar a mano, por CSV, desde Google Sheets o con IA. Formato del CSV:

```
pregunta,opcion1,opcion2,opcion3,opcion4,opcion5,correctas,explicacion,imagen
```

- Máximo 5 opciones. `correctas` usa índices desde 1 (por ejemplo `"1,3"`); más de una correcta es una pregunta múltiple.
- Sin comillas dobles dentro del texto ni saltos de línea.
- Un banco con muy pocas preguntas se puede estudiar, pero no se indexa en Google (ver `lib/seo.js`).

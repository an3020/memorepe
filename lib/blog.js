// Publicación programada del blog.
// Una entrada se muestra solo cuando su `date` (frontmatter, formato YYYY-MM-DD)
// es hoy o anterior, según la hora de Argentina. Las que tienen fecha futura
// quedan ocultas en el índice, el sitemap y la URL directa (404).

export function hoyAR() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date()) // YYYY-MM-DD
}

export function estaPublicado(date) {
  if (!date) return false
  const d = date instanceof Date ? date.toISOString().slice(0, 10) : String(date).slice(0, 10)
  return d <= hoyAR()
}

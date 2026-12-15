import { db } from '../database/index.js'

function chapterPattern(name: string): RegExp {
  return new RegExp(name.trim().split(/\s+/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'i')
}

export function rebuildChapterContent(textbookId: string): void {
  const book = db.prepare('SELECT extracted_text FROM textbooks WHERE id = ?').get(textbookId) as { extracted_text: string } | undefined
  if (!book) return
  const chapters = db.prepare('SELECT id, name, manual_content FROM chapters WHERE textbook_id = ? ORDER BY created_at').all(textbookId) as { id: string; name: string; manual_content: string }[]
  const matches = chapters.map((chapter) => {
    const match = chapterPattern(chapter.name).exec(book.extracted_text)
    return { ...chapter, start: match?.index ?? -1, end: match ? match.index + match[0].length : -1 }
  }).filter((chapter) => chapter.start >= 0).sort((a, b) => a.start - b.start)
  const update = db.prepare('UPDATE chapters SET content_text = ? WHERE id = ?')
  const transaction = db.transaction(() => {
    for (const [index, chapter] of matches.entries()) {
      const next = matches[index + 1]
      const content = chapter.manual_content || book.extracted_text.slice(chapter.end, next?.start ?? book.extracted_text.length).trim()
      update.run(content, chapter.id)
    }
    for (const chapter of chapters.filter((item) => !matches.some((match) => match.id === item.id))) {
      update.run(chapter.manual_content, chapter.id)
    }
  })
  transaction()
}

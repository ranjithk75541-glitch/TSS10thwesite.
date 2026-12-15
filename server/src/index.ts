import 'dotenv/config'
import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { db } from './database/index.js'
import { extractPdf } from './services/pdf.js'
import { rebuildChapterContent } from './services/chapters.js'
import { generateQuestions, questionTypes, validateManualQuestions, type ExamQuestion } from './services/ai.js'

const app = express()
const port = Number(process.env.PORT) || 3001
const uploadDirectory = path.resolve(process.cwd(), 'server/uploads')
fs.mkdirSync(uploadDirectory, { recursive: true })
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const diskStorage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, _file, callback) => callback(null, `${randomUUID()}.upload`),
})
const upload = multer({
  storage: diskStorage,
  limits: { fileSize: (Number(process.env.MAX_UPLOAD_MB) || 50) * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype !== 'application/pdf' && path.extname(file.originalname).toLowerCase() !== '.pdf') {
      callback(new Error('Only PDF textbooks are supported.'))
      return
    }
    callback(null, true)
  },
})

const subjects = ['English', 'Mathematics', 'Physical Science', 'Biological Science', 'Social Studies']
type Textbook = {
  id: string
  name: string
  subject: string
  filename: string
  page_count: number
  processing_status: string
  processing_message: string
  created_at: string
}
type Chapter = { id: string; textbook_id: string; name: string; content_text: string; created_at: string }
type Paper = {
  id: string
  subject: string
  textbook_id: string
  chapter_ids: string
  question_type: string
  duration_minutes: number
  questions_json: string
  answer_key_json: string
  created_at: string
}
type Exam = {
  id: string
  paper_id: string
  subject: string
  textbook_name: string
  chapters_json: string
  question_type: string
  duration_minutes: number
  questions_json: string
  answers_json: string
  status: string
  started_at: string
  submitted_at: string | null
  correct_count: number | null
  total_questions: number
}

function publicTextbook(book: Textbook) {
  const chapters = db.prepare('SELECT id, name, length(content_text) AS content_length, CASE WHEN length(content_text) >= 100 THEN 1 ELSE 0 END AS ready FROM chapters WHERE textbook_id = ? ORDER BY created_at').all(book.id)
  return {
    id: book.id,
    name: book.name,
    subject: book.subject,
    filename: book.filename,
    pageCount: book.page_count,
    status: book.processing_status,
    processingMessage: book.processing_message,
    createdAt: book.created_at,
    chapters,
  }
}

function publicQuestions(questions: ExamQuestion[]) {
  return questions.map(({ correctIndex: _correctIndex, ...question }, index) => ({ ...question, number: index + 1 }))
}

function questionCount(value: unknown): number {
  const count = Number(value)
  if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error('Choose between 1 and 50 questions.')
  return count
}

function durationValue(value: unknown): number {
  const duration = Number(value)
  if (!Number.isInteger(duration) || duration < 1 || duration > 180) throw new Error('Choose an exam duration between 1 and 180 minutes.')
  return duration
}

function makePaper(input: {
  subject: string
  textbookId: string
  chapterIds: string[]
  questionType: string
  durationMinutes: number
  questions: ExamQuestion[]
}) {
  const book = db.prepare('SELECT * FROM textbooks WHERE id = ?').get(input.textbookId) as Textbook | undefined
  if (!book) throw new Error('Select an uploaded textbook first.')
  if (book.subject !== input.subject) throw new Error('The selected textbook does not match the selected subject.')
  const chapters = db.prepare(`SELECT id, name, content_text FROM chapters WHERE textbook_id = ? AND id IN (${input.chapterIds.map(() => '?').join(',')})`).all(input.textbookId, ...input.chapterIds) as Chapter[]
  if (!input.chapterIds.length || chapters.length !== new Set(input.chapterIds).size) throw new Error('Select at least one valid chapter from this textbook.')
  if (chapters.some((chapter) => chapter.content_text.trim().length < 100)) {
    throw new Error('At least one selected chapter has too little extracted text. Edit its chapter heading or provide readable chapter text.')
  }
  const id = randomUUID()
  db.prepare(`INSERT INTO papers (id, subject, textbook_id, chapter_ids, question_type, duration_minutes, questions_json, answer_key_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, input.subject, book.id, JSON.stringify(chapters.map((chapter) => chapter.id)), input.questionType,
    input.durationMinutes, JSON.stringify(input.questions), JSON.stringify(input.questions.map((question) => question.correctIndex)), new Date().toISOString(),
  )
  return { id, textbook: book, chapters }
}

function startExam(paper: Paper) {
  const id = randomUUID()
  const questions = JSON.parse(paper.questions_json) as ExamQuestion[]
  const chapters = db.prepare(`SELECT id, name FROM chapters WHERE id IN (${JSON.parse(paper.chapter_ids).map(() => '?').join(',')})`)
    .all(...JSON.parse(paper.chapter_ids)) as { id: string; name: string }[]
  const book = db.prepare('SELECT name FROM textbooks WHERE id = ?').get(paper.textbook_id) as { name: string }
  const startedAt = new Date().toISOString()
  db.prepare(`INSERT INTO exams (id, paper_id, subject, textbook_name, chapters_json, question_type, duration_minutes, questions_json, started_at, total_questions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, paper.id, paper.subject, book.name, JSON.stringify(chapters.map((chapter) => chapter.name)),
    paper.question_type, paper.duration_minutes, paper.questions_json, startedAt, questions.length,
  )
  return { id, startedAt, remainingSeconds: paper.duration_minutes * 60, questions: publicQuestions(questions) }
}

function resultFor(exam: Exam) {
  const questions = JSON.parse(exam.questions_json) as ExamQuestion[]
  const answerKey = JSON.parse((db.prepare('SELECT answer_key_json FROM papers WHERE id = ?').get(exam.paper_id) as { answer_key_json: string }).answer_key_json) as number[]
  const answers = JSON.parse(exam.answers_json) as Record<string, number>
  const correctCount = exam.correct_count ?? answerKey.reduce((total, key, index) => total + (answers[String(index)] === key ? 1 : 0), 0)
  const answeredCount = Object.keys(answers).length
  const elapsedSeconds = Math.max(0, Math.min(exam.duration_minutes * 60, Math.floor((new Date(exam.submitted_at ?? new Date().toISOString()).getTime() - new Date(exam.started_at).getTime()) / 1000)))
  return {
    id: exam.id,
    subject: exam.subject,
    textbookName: exam.textbook_name,
    chapters: JSON.parse(exam.chapters_json) as string[],
    questionType: exam.question_type,
    durationMinutes: exam.duration_minutes,
    totalQuestions: questions.length,
    correctCount,
    incorrectCount: answeredCount - correctCount,
    unansweredCount: questions.length - answeredCount,
    obtainedMarks: correctCount,
    totalMarks: questions.length,
    percentage: Math.round((correctCount / questions.length) * 100),
    elapsedSeconds,
    submittedAt: exam.submitted_at,
    status: exam.status,
    review: questions.map((question, index) => ({
      ...question,
      number: index + 1,
      selectedIndex: answers[String(index)] ?? null,
      correct: answers[String(index)] === answerKey[index],
    })),
  }
}

app.get('/api/health', (_req, res) => res.json({ ok: true }))

app.get('/api/dashboard', (_req, res) => {
  const textbooks = (db.prepare('SELECT * FROM textbooks ORDER BY created_at DESC').all() as Textbook[]).map(publicTextbook)
  const recentExams = db.prepare(`SELECT id, subject, textbook_name AS textbookName, chapters_json, correct_count AS correctCount,
      total_questions AS totalQuestions, duration_minutes AS durationMinutes, submitted_at AS submittedAt
    FROM exams WHERE status = 'submitted' ORDER BY submitted_at DESC LIMIT 6`).all() as {
    id: string; subject: string; textbookName: string; chapters_json: string; correctCount: number; totalQuestions: number; durationMinutes: number; submittedAt: string
  }[]
  const totals = db.prepare(`SELECT COUNT(*) AS examCount, COALESCE(SUM(correct_count), 0) AS correct, COALESCE(SUM(total_questions), 0) AS questions
    FROM exams WHERE status = 'submitted'`).get() as { examCount: number; correct: number; questions: number }
  res.json({
    subjects,
    textbooks,
    recentExams: recentExams.map((exam) => ({ ...exam, chapters: JSON.parse(exam.chapters_json) as string[], percentage: Math.round((exam.correctCount / exam.totalQuestions) * 100) })),
    performance: { examCount: totals.examCount, accuracy: totals.questions ? Math.round((totals.correct / totals.questions) * 100) : 0 },
    aiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
  })
})

app.get('/api/textbooks', (_req, res) => {
  const books = db.prepare('SELECT * FROM textbooks ORDER BY created_at DESC').all() as Textbook[]
  res.json(books.map(publicTextbook))
})

app.post('/api/textbooks', upload.single('file'), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a PDF file to upload.' })
  const temporaryPath = req.file.path
  try {
    const subject = String(req.body.subject ?? '')
    const name = String(req.body.name ?? '').trim() || req.file.originalname.replace(/\.pdf$/i, '')
    if (!subjects.includes(subject)) throw new Error('Select a supported subject.')
    if (!name || name.length > 120) throw new Error('Textbook name must be between 1 and 120 characters.')
    const buffer = await fs.promises.readFile(temporaryPath)
    if (buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error('The selected file is not a valid PDF. Please choose a PDF textbook.')
    const extracted = await extractPdf(buffer)
    if (extracted.text.length < 100) throw new Error('Very little readable text was found. Add a clearer PDF or try a better scan.')
    const id = randomUUID()
    const storedPath = path.join(uploadDirectory, `${id}.pdf`)
    await fs.promises.rename(temporaryPath, storedPath)
    db.prepare(`INSERT INTO textbooks (id, name, subject, filename, stored_path, extracted_text, page_count, processing_status, processing_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?)`).run(
      id, name, subject, req.file.originalname, storedPath, extracted.text, extracted.pages,
      extracted.usedOcr ? 'Text extracted with OCR. Review the text before adding chapters.' : 'Text extracted and ready for chapter selection.',
      new Date().toISOString(),
    )
    res.status(201).json(publicTextbook(db.prepare('SELECT * FROM textbooks WHERE id = ?').get(id) as Textbook))
  } catch (error) {
    await fs.promises.rm(temporaryPath, { force: true })
    next(error)
  }
})

app.get('/api/textbooks/:id/text', (req, res) => {
  const book = db.prepare('SELECT id, name, extracted_text FROM textbooks WHERE id = ?').get(req.params.id) as { id: string; name: string; extracted_text: string } | undefined
  if (!book) return res.status(404).json({ error: 'Textbook not found.' })
  res.json({ id: book.id, name: book.name, text: book.extracted_text })
})

app.get('/api/textbooks/:id/pdf', (req, res) => {
  const book = db.prepare('SELECT filename, stored_path FROM textbooks WHERE id = ?').get(req.params.id) as { filename: string; stored_path: string } | undefined
  if (!book || !fs.existsSync(book.stored_path)) return res.status(404).json({ error: 'PDF file not found.' })
  res.type('application/pdf').attachment(book.filename).sendFile(book.stored_path)
})

app.post('/api/textbooks/:id/chapters', (req, res) => {
  const textbookId = req.params.id
  const name = String(req.body.name ?? '').trim()
  const manualContent = String(req.body.content ?? '').trim()
  if (!name || name.length > 160) return res.status(400).json({ error: 'Chapter name must be between 1 and 160 characters.' })
  if (manualContent.length > 100000) return res.status(400).json({ error: 'Chapter text is too long. Keep it under 100,000 characters.' })
  const book = db.prepare('SELECT id FROM textbooks WHERE id = ?').get(textbookId)
  if (!book) return res.status(404).json({ error: 'Textbook not found.' })
  try {
    const id = randomUUID()
    db.prepare('INSERT INTO chapters (id, textbook_id, name, manual_content, created_at) VALUES (?, ?, ?, ?, ?)').run(id, textbookId, name, manualContent, new Date().toISOString())
    rebuildChapterContent(textbookId)
    const chapter = db.prepare('SELECT id, name, length(content_text) AS contentLength FROM chapters WHERE id = ?').get(id) as { id: string; name: string; contentLength: number }
    if (chapter.contentLength < 100) {
      db.prepare('DELETE FROM chapters WHERE id = ?').run(id)
      return res.status(422).json({ error: 'Could not find this chapter heading in the extracted PDF text. Check the spelling or paste this chapter’s text in the optional text box.' })
    }
    return res.status(201).json(chapter)
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint')) return res.status(409).json({ error: 'That chapter is already in this textbook.' })
    throw error
  }
})

app.patch('/api/textbooks/:id/chapters/:chapterId', (req, res) => {
  const name = String(req.body.name ?? '').trim()
  const manualContent = req.body.content === undefined ? undefined : String(req.body.content).trim()
  if (!name || name.length > 160 || (manualContent !== undefined && manualContent.length > 100000)) return res.status(400).json({ error: 'Enter a chapter name (up to 160 characters) and text under 100,000 characters.' })
  const chapter = db.prepare('SELECT id, textbook_id FROM chapters WHERE id = ? AND textbook_id = ?').get(req.params.chapterId, req.params.id) as { id: string; textbook_id: string } | undefined
  if (!chapter) return res.status(404).json({ error: 'Chapter not found.' })
  if (manualContent === undefined) db.prepare('UPDATE chapters SET name = ? WHERE id = ?').run(name, chapter.id)
  else db.prepare('UPDATE chapters SET name = ?, manual_content = ? WHERE id = ?').run(name, manualContent, chapter.id)
  rebuildChapterContent(chapter.textbook_id)
  const updated = db.prepare('SELECT id, name, length(content_text) AS contentLength FROM chapters WHERE id = ?').get(chapter.id)
  res.json(updated)
})

app.delete('/api/textbooks/:id/chapters/:chapterId', (req, res) => {
  const chapter = db.prepare('SELECT id, textbook_id FROM chapters WHERE id = ? AND textbook_id = ?').get(req.params.chapterId, req.params.id) as { id: string; textbook_id: string } | undefined
  if (!chapter) return res.status(404).json({ error: 'Chapter not found.' })
  db.prepare('DELETE FROM chapters WHERE id = ?').run(chapter.id)
  rebuildChapterContent(chapter.textbook_id)
  res.status(204).end()
})

app.post('/api/papers/generate', async (req, res, next) => {
  try {
    const count = questionCount(req.body.count)
    const durationMinutes = durationValue(req.body.durationMinutes)
    const questionType = String(req.body.questionType ?? '')
    if (!questionTypes.includes(questionType as typeof questionTypes[number])) throw new Error('Choose a supported question type.')
    const chapterIds = Array.isArray(req.body.chapterIds) ? req.body.chapterIds.map(String) : []
    const textbookId = String(req.body.textbookId ?? '')
    const subject = String(req.body.subject ?? '')
    const chapters = db.prepare(`SELECT id, name, content_text FROM chapters WHERE textbook_id = ? AND id IN (${chapterIds.map(() => '?').join(',')})`)
      .all(textbookId, ...chapterIds) as Chapter[]
    if (!chapterIds.length || chapters.length !== new Set(chapterIds).size) throw new Error('Select at least one valid chapter.')
    if (chapters.some((chapter) => chapter.content_text.trim().length < 100)) throw new Error('One or more selected chapters need more readable text before question generation.')
    const perChapter = Math.ceil(count / chapters.length)
    const questions: ExamQuestion[] = []
    for (const chapter of chapters) {
      if (questions.length >= count) break
      const generated = await generateQuestions({
        content: chapter.content_text,
        chapterName: chapter.name,
        count: Math.min(perChapter, count - questions.length),
        questionType,
        difficulty: String(req.body.difficulty ?? 'Standard'),
      })
      questions.push(...generated)
    }
    if (!questions.length) throw new Error('The selected chapter text did not support any valid questions. Check the extracted text or select a different chapter.')
    const paper = makePaper({ subject, textbookId, chapterIds, questionType, durationMinutes, questions })
    res.status(201).json({
      id: paper.id,
      questions: publicQuestions(questions),
      requestedCount: count,
      availableCount: questions.length,
      limitation: questions.length < count ? `Only ${questions.length} valid questions could be made from these chapters. The paper will use ${questions.length} questions.` : null,
      source: 'AI-generated',
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/papers/manual', (req, res, next) => {
  try {
    const questions = validateManualQuestions(req.body.questions)
    if (questions.length < 1 || questions.length > 50) throw new Error('Add between 1 and 50 manual questions.')
    const paper = makePaper({
      subject: String(req.body.subject ?? ''),
      textbookId: String(req.body.textbookId ?? ''),
      chapterIds: Array.isArray(req.body.chapterIds) ? req.body.chapterIds.map(String) : [],
      questionType: `Manual · ${String(req.body.questionType ?? 'Mixed MCQs')}`,
      durationMinutes: durationValue(req.body.durationMinutes),
      questions,
    })
    res.status(201).json({ id: paper.id, questions: publicQuestions(questions), requestedCount: questions.length, availableCount: questions.length, limitation: null, source: 'Manually created' })
  } catch (error) {
    next(error)
  }
})

app.post('/api/exams/start', (req, res) => {
  const paper = db.prepare('SELECT * FROM papers WHERE id = ?').get(String(req.body.paperId ?? '')) as Paper | undefined
  if (!paper) return res.status(404).json({ error: 'Question paper not found. Generate it again to continue.' })
  res.status(201).json(startExam(paper))
})

app.get('/api/exams/:id', (req, res) => {
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id) as Exam | undefined
  if (!exam) return res.status(404).json({ error: 'Examination not found.' })
  if (exam.status === 'submitted') return res.json({ status: 'submitted', result: resultFor(exam) })
  const elapsed = Math.floor((Date.now() - new Date(exam.started_at).getTime()) / 1000)
  if (elapsed >= exam.duration_minutes * 60) return res.json({ status: 'expired', examId: exam.id })
  res.json({
    status: 'in_progress',
    id: exam.id,
    subject: exam.subject,
    textbookName: exam.textbook_name,
    chapters: JSON.parse(exam.chapters_json) as string[],
    durationMinutes: exam.duration_minutes,
    remainingSeconds: Math.max(0, exam.duration_minutes * 60 - elapsed),
    questions: publicQuestions(JSON.parse(exam.questions_json) as ExamQuestion[]),
    answers: JSON.parse(exam.answers_json) as Record<string, number>,
  })
})

app.put('/api/exams/:id/answers', (req, res) => {
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id) as Exam | undefined
  if (!exam) return res.status(404).json({ error: 'Examination not found.' })
  if (exam.status !== 'in_progress') return res.status(409).json({ error: 'This examination has already been submitted.' })
  const questions = JSON.parse(exam.questions_json) as ExamQuestion[]
  const answers = req.body.answers as Record<string, unknown>
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return res.status(400).json({ error: 'Answers must be an object keyed by question number.' })
  const cleaned: Record<string, number> = {}
  for (const [index, option] of Object.entries(answers)) {
    const questionIndex = Number(index)
    if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= questions.length) return res.status(400).json({ error: 'An answer references an invalid question.' })
    if (!Number.isInteger(option) || Number(option) < 0 || Number(option) > 3) return res.status(400).json({ error: 'Select one of the four answer options.' })
    cleaned[String(questionIndex)] = Number(option)
  }
  db.prepare('UPDATE exams SET answers_json = ? WHERE id = ?').run(JSON.stringify(cleaned), exam.id)
  res.json({ saved: true })
})

app.post('/api/exams/:id/submit', (req, res) => {
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(req.params.id) as Exam | undefined
  if (!exam) return res.status(404).json({ error: 'Examination not found.' })
  if (exam.status === 'submitted') return res.json(resultFor(exam))
  const answers = req.body.answers === undefined ? JSON.parse(exam.answers_json) as Record<string, number> : req.body.answers as Record<string, number>
  const questions = JSON.parse(exam.questions_json) as ExamQuestion[]
  for (const [index, selected] of Object.entries(answers)) {
    if (!Number.isInteger(Number(index)) || Number(index) < 0 || Number(index) >= questions.length || !Number.isInteger(selected) || selected < 0 || selected > 3) {
      return res.status(400).json({ error: 'One or more submitted answers are invalid.' })
    }
  }
  const answerKey = JSON.parse((db.prepare('SELECT answer_key_json FROM papers WHERE id = ?').get(exam.paper_id) as { answer_key_json: string }).answer_key_json) as number[]
  const correct = answerKey.reduce((total, key, index) => total + (answers[String(index)] === key ? 1 : 0), 0)
  db.prepare(`UPDATE exams SET answers_json = ?, status = 'submitted', submitted_at = ?, correct_count = ? WHERE id = ?`)
    .run(JSON.stringify(answers), new Date().toISOString(), correct, exam.id)
  res.json(resultFor(db.prepare('SELECT * FROM exams WHERE id = ?').get(exam.id) as Exam))
})

app.get('/api/results', (_req, res) => {
  const exams = db.prepare(`SELECT * FROM exams WHERE status = 'submitted' ORDER BY submitted_at DESC`).all() as Exam[]
  res.json(exams.map(resultFor))
})

app.get('/api/history', (_req, res) => {
  const exams = db.prepare(`SELECT id, subject, textbook_name AS textbookName, chapters_json, correct_count AS correctCount,
      total_questions AS totalQuestions, duration_minutes AS durationMinutes, submitted_at AS submittedAt
    FROM exams WHERE status = 'submitted' ORDER BY submitted_at DESC`).all() as {
    id: string; subject: string; textbookName: string; chapters_json: string; correctCount: number; totalQuestions: number; durationMinutes: number; submittedAt: string
  }[]
  res.json(exams.map((exam) => ({ ...exam, chapters: JSON.parse(exam.chapters_json) as string[], percentage: Math.round((exam.correctCount / exam.totalQuestions) * 100) })))
})

const clientBuildDirectory = path.resolve(process.cwd(), 'client/dist')
if (fs.existsSync(clientBuildDirectory)) {
  app.use(express.static(clientBuildDirectory))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next()
    return res.sendFile(path.join(clientBuildDirectory, 'index.html'))
  })
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Unexpected server error.'
  const status = error instanceof multer.MulterError ? (error.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
    : message.includes('AI is not configured') ? 503
      : message.includes('OpenAI rejected the configured API key') ? 401
      : message.includes('rate limit') ? 429
        : message.includes('PDF') ? 422
          : message.includes('between') || message.includes('Choose') || message.includes('Select') || message.includes('not enough') ? 400 : 500
  if (status === 500) console.error(error)
  res.status(status).json({ error: status === 500 ? 'The request could not be completed. Check the server logs for details.' : message })
})

app.listen(port, '0.0.0.0', () => {
  console.log(`SSC Exam Portal API listening at http://localhost:${port}`)
})

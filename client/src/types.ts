export const SUBJECTS = ['English', 'Mathematics', 'Physical Science', 'Biological Science', 'Social Studies'] as const
export type Subject = typeof SUBJECTS[number]
export type Chapter = { id: string; name: string; content_length?: number; contentLength?: number; ready?: number }
export type Textbook = {
  id: string
  name: string
  subject: Subject
  filename: string
  pageCount: number
  status: string
  processingMessage: string
  createdAt: string
  chapters: Chapter[]
}
export type Question = {
  question: string
  options: string[]
  explanation?: string
  sourceChapter: string
  number?: number
  selectedIndex?: number | null
  correct?: boolean
  correctIndex?: number
}
export type Paper = {
  id: string
  questions: Question[]
  requestedCount: number
  availableCount: number
  limitation: string | null
  source: string
}
export type Result = {
  id: string
  subject: string
  textbookName: string
  chapters: string[]
  questionType: string
  durationMinutes: number
  totalQuestions: number
  correctCount: number
  incorrectCount: number
  unansweredCount: number
  obtainedMarks: number
  totalMarks: number
  percentage: number
  elapsedSeconds: number
  submittedAt: string | null
  review: Question[]
}
export type DashboardData = {
  subjects: Subject[]
  textbooks: Textbook[]
  recentExams: { id: string; subject: string; textbookName: string; chapters: string[]; correctCount: number; totalQuestions: number; durationMinutes: number; submittedAt: string; percentage: number }[]
  performance: { examCount: number; accuracy: number }
  aiConfigured: boolean
}

import type { DashboardData, Paper, Result, Textbook } from '../types'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`)
  return data as T
}

export const api = {
  dashboard: () => request<DashboardData>('/api/dashboard'),
  textbooks: () => request<Textbook[]>('/api/textbooks'),
  upload: (file: File, subject: string, name: string, progress: (value: number) => void) => new Promise<Textbook>((resolve, reject) => {
    const form = new FormData()
    form.append('file', file)
    form.append('subject', subject)
    form.append('name', name)
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/textbooks')
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'))
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || '{}')
      if (xhr.status < 200 || xhr.status >= 300) reject(new Error(data.error || 'Upload failed.'))
      else resolve(data as Textbook)
    }
    xhr.send(form)
  }),
  addChapter: (bookId: string, name: string, content: string) => request(`/api/textbooks/${bookId}/chapters`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, content }),
  }),
  editChapter: (bookId: string, chapterId: string, name: string, content?: string) => request(`/api/textbooks/${bookId}/chapters/${chapterId}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ...(content === undefined ? {} : { content }) }),
  }),
  deleteChapter: (bookId: string, chapterId: string) => request(`/api/textbooks/${bookId}/chapters/${chapterId}`, { method: 'DELETE' }),
  text: (bookId: string) => request<{ id: string; name: string; text: string }>(`/api/textbooks/${bookId}/text`),
  generate: (input: Record<string, unknown>) => request<Paper>('/api/papers/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
  manualPaper: (input: Record<string, unknown>) => request<Paper>('/api/papers/manual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
  start: (paperId: string) => request<{ id: string }>('/api/exams/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paperId }) }),
  exam: (id: string) => request<any>(`/api/exams/${id}`),
  saveAnswers: (id: string, answers: Record<string, number>) => request(`/api/exams/${id}/answers`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) }),
  submit: (id: string, answers?: Record<string, number>) => request<Result>(`/api/exams/${id}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(answers === undefined ? {} : { answers }) }),
  results: () => request<Result[]>('/api/results'),
  history: () => request<DashboardData['recentExams']>('/api/history'),
}

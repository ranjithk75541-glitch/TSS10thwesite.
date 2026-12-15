import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, CheckCircle2, ChevronDown, ChevronLeft,
  ChevronRight, CircleHelp, Clock3, FileQuestion, FileText, GraduationCap, LayoutDashboard, LibraryBig,
  ListChecks, LoaderCircle, LockKeyhole, Menu, Plus, RefreshCw, ShieldCheck, Sparkles, Target, Trash2,
  Upload, X, XCircle,
} from 'lucide-react'
import { api } from './services/api'
import { SUBJECTS, type DashboardData, type Paper, type Question, type Result, type Subject } from './types'

const questionTypes = ['Vocabulary', 'Word meanings', 'Synonyms', 'Antonyms', 'Reading comprehension', 'Grammar', 'Mixed MCQs']
const countOptions = [5, 10, 15, 20, 25, 30, 40, 50]

function usePortalData() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    try { setData(await api.dashboard()); setError('') } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load portal data.') }
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  return { data, error, refresh }
}

function App() {
  const portal = usePortalData()
  const [mobileNav, setMobileNav] = useState(false)
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <Link className="brand" to="/" onClick={() => setMobileNav(false)}>
          <span className="brand-icon"><GraduationCap size={21} strokeWidth={2.2} /></span>
          <span>SSC<span className="brand-light">Portal</span><small>EXAM PREPARATION</small></span>
        </Link>
        <div className="nav-section">MENU</div>
        <nav className="side-nav">
          <NavLink to="/" end onClick={() => setMobileNav(false)}><LayoutDashboard size={18} /> Dashboard</NavLink>
          <NavLink to="/library" onClick={() => setMobileNav(false)}><LibraryBig size={18} /> My library</NavLink>
          <NavLink to="/setup" onClick={() => setMobileNav(false)}><FileQuestion size={18} /> New examination</NavLink>
          <NavLink to="/history" onClick={() => setMobileNav(false)}><ListChecks size={18} /> Exam history</NavLink>
          <NavLink to="/results" onClick={() => setMobileNav(false)}><Target size={18} /> My results</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="focus-card"><span className="focus-icon"><Sparkles size={16} /></span><strong>Small steps add up.</strong><p>Keep showing up. Your next best score is one practice away.</p></div>
          <div className="sidebar-footer"><ShieldCheck size={14} /> Your study space, your pace</div>
        </div>
      </aside>
      {mobileNav && <button className="mobile-backdrop" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
      <main className="main-shell">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMobileNav(true)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Telangana SSC</span><ChevronRight size={14} /><strong>Class 10</strong></div>
          <div className="topbar-right"><span className="session-dot" /> Practice mode <span className="avatar">S</span></div>
        </header>
        <div className="page-area">
          {portal.error && <div className="error-banner"><XCircle size={16} /> {portal.error}</div>}
          <Routes>
            <Route path="/" element={<Dashboard data={portal.data} refresh={portal.refresh} />} />
            <Route path="/library" element={<Library data={portal.data} refresh={portal.refresh} />} />
            <Route path="/setup" element={<ExamSetup data={portal.data} refresh={portal.refresh} />} />
            <Route path="/history" element={<History />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/results/:id" element={<ResultDetail />} />
            <Route path="/exam/:id" element={<ExamRoom />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

export default App

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}

function Dashboard({ data, refresh }: { data: DashboardData | null; refresh: () => Promise<void> }) {
  const navigate = useNavigate()
  return (
    <div className="page-stack">
      <PageHeading eyebrow="MONDAY, LET'S MAKE IT COUNT" title="Your learning space" description="A little practice today can make exam day feel a lot easier." action={<button className="button button-primary" onClick={() => navigate('/setup')}><Plus size={17} /> Start an exam</button>} />
      <section className="welcome-panel">
        <div className="welcome-copy"><span className="welcome-label"><Sparkles size={14} /> YOUR SSC STUDY COMPANION</span><h2>One chapter at a time.<br /><span>Your goal is within reach.</span></h2><p>Practice with questions built from your own textbooks, at your own pace.</p><div className="welcome-actions"><button className="button button-white" onClick={() => navigate('/setup')}>Build an examination <ArrowRight size={16} /></button><button className="button button-outline-light" onClick={() => navigate('/library')}><Upload size={15} /> Add a textbook</button></div></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-sun" /><div className="art-book"><BookOpen size={52} strokeWidth={1.2} /></div><div className="art-star star-one">✦</div><div className="art-star star-two">✦</div><div className="art-sticker"><span>KEEP</span><strong>GOING</strong><Check size={16} /></div></div>
      </section>
      <section className="stats-grid">
        <StatCard icon={<FileQuestion size={18} />} label="Exams completed" value={data?.performance.examCount ?? '—'} tone="blue" note="Your practice adds up" />
        <StatCard icon={<Target size={18} />} label="Average accuracy" value={data?.performance.examCount ? `${data.performance.accuracy}%` : '—'} tone="mint" note={data?.performance.examCount ? 'Across completed exams' : 'Your first result is waiting'} />
        <StatCard icon={<BookOpen size={18} />} label="Textbooks ready" value={data?.textbooks.length ?? '—'} tone="peach" note="Choose a chapter to begin" />
      </section>
      <div className="dashboard-columns">
        <section className="surface-card subject-card">
          <div className="section-title"><div><h3>My subjects</h3><p>Choose a subject to start studying</p></div><Link to="/library" className="text-link">View library <ArrowRight size={14} /></Link></div>
          <div className="subject-list">{SUBJECTS.map((subject, index) => {
            const count = data?.textbooks.filter((book) => book.subject === subject).length ?? 0
            return <button className="subject-row" key={subject} onClick={() => navigate('/setup')}><span className={`subject-icon subject-${index}`}><SubjectIcon index={index} /></span><span className="subject-name">{subject}<small>{count} {count === 1 ? 'textbook' : 'textbooks'}</small></span><ChevronRight size={17} className="muted-icon" /></button>
          })}</div>
        </section>
        <section className="surface-card recent-card">
          <div className="section-title"><div><h3>Recent examinations</h3><p>Your latest practice sessions</p></div><Link to="/history" className="text-link">See all <ArrowRight size={14} /></Link></div>
          {data?.recentExams.length ? <div className="recent-list">{data.recentExams.slice(0, 4).map((exam) => <Link className="recent-row" to={`/results/${exam.id}`} key={exam.id}><span className="recent-icon"><FileText size={17} /></span><span className="recent-info"><strong>{exam.subject}</strong><small>{exam.chapters.slice(0, 2).join(', ') || exam.textbookName}</small></span><span className="recent-score">{exam.percentage}%<small>{exam.correctCount}/{exam.totalQuestions}</small></span></Link>)}</div> : <EmptyState icon={<FileQuestion size={20} />} title="Your first exam is waiting" message="Create a practice paper from a textbook chapter to see your progress here." action={<button className="button button-small button-soft" onClick={() => navigate('/setup')}>Build an exam <ArrowRight size={14} /></button>} />}
        </section>
      </div>
      <section className="subject-strip"><div className="strip-icon"><GraduationCap size={19} /></div><div><strong>Made for Telangana SSC Class 10</strong><p>Study from your own textbooks across five core subjects.</p></div><span className="strip-subjects">{SUBJECTS.length} subjects <ArrowUpRight size={15} /></span></section>
      {!data && <button className="button button-small button-soft" onClick={() => void refresh()}>Refresh</button>}
    </div>
  )
}

function StatCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string | number; note: string; tone: string }) {
  return <div className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></div>
}
function SubjectIcon({ index }: { index: number }) {
  const icons = [<BookOpen size={18} />, <Target size={18} />, <Sparkles size={18} />, <Leaf size={18} />, <Globe size={18} />]
  return icons[index]
}
function Leaf({ size }: { size: number }) { return <span style={{ fontSize: size }}>❋</span> }
function Globe({ size }: { size: number }) { return <span style={{ fontSize: size }}>◎</span> }
function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><strong>{title}</strong><p>{message}</p>{action}</div>
}

function Library({ data, refresh }: { data: DashboardData | null; refresh: () => Promise<void> }) {
  const [subject, setSubject] = useState<Subject>('English')
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [activeBook, setActiveBook] = useState('')
  const [chapterName, setChapterName] = useState('')
  const [chapterText, setChapterText] = useState('')
  const [textPreview, setTextPreview] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const books = data?.textbooks ?? []
  const submitUpload = async (event: FormEvent) => {
    event.preventDefault()
    if (!file) { setError('Choose a PDF before uploading.'); return }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) { setError('Only PDF textbooks are supported.'); return }
    if (file.size > 50 * 1024 * 1024) { setError('This PDF is larger than the 50 MB upload limit.'); return }
    setUploading(true); setError(''); setSuccess(''); setProgress(0)
    try {
      const book = await api.upload(file, subject, name.trim(), setProgress)
      setSuccess(`“${book.name}” is ready. ${book.processingMessage}`)
      setActiveBook(book.id); setFile(null); setName('')
      const input = document.getElementById('pdf-file') as HTMLInputElement | null
      if (input) input.value = ''
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Textbook upload failed.') } finally { setUploading(false) }
  }
  const addChapter = async (event: FormEvent) => {
    event.preventDefault()
    if (!activeBook || !chapterName.trim()) return
    try {
      await api.addChapter(activeBook, chapterName.trim(), chapterText)
      setChapterName(''); setChapterText(''); setSuccess('Chapter added. Its text is ready for question generation.')
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Chapter could not be added.') }
  }
  const removeChapter = async (bookId: string, chapterId: string) => {
    if (!window.confirm('Delete this chapter from the textbook?')) return
    try { await api.deleteChapter(bookId, chapterId); await refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Chapter could not be deleted.') }
  }
  const loadText = async (bookId: string) => {
    try { const result = await api.text(bookId); setTextPreview(textPreview === result.text ? '' : result.text) } catch (e) { setError(e instanceof Error ? e.message : 'Could not load extracted text.') }
  }
  return <div className="page-stack">
    <PageHeading eyebrow="YOUR STUDY MATERIALS" title="My library" description="Upload your textbooks and add the chapters you want to practice." />
    <div className="library-grid">
      <section className="surface-card upload-card">
        <div className="card-heading"><span className="card-heading-icon"><Upload size={19} /></span><div><h3>Add a textbook</h3><p>Upload a PDF and we’ll prepare its text for practice.</p></div></div>
        <form className="form-stack" onSubmit={(event) => void submitUpload(event)}>
          <label className="field-label">Subject<select value={subject} onChange={(event) => setSubject(event.target.value as Subject)}>{SUBJECTS.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Textbook name <span className="optional">(optional)</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Our World through English" /></label>
          <label className={`file-drop ${file ? 'file-selected' : ''}`} htmlFor="pdf-file"><span className="drop-icon"><FileText size={20} /></span><strong>{file ? file.name : 'Choose your textbook PDF'}</strong><small>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · Ready to upload` : 'PDF only · Up to 50 MB'}</small><span className="button button-soft button-small">{file ? 'Change file' : 'Browse files'}</span><input id="pdf-file" type="file" accept="application/pdf,.pdf" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError('') }} /></label>
          {uploading && <div className="upload-progress"><div className="progress-caption"><span>{progress < 100 ? 'Uploading PDF…' : 'Extracting textbook text…'}</span><span>{progress}%</span></div><div className="progress-track"><span style={{ width: `${Math.max(progress, 5)}%` }} /></div></div>}
          {error && <div className="inline-error"><XCircle size={15} />{error}</div>}
          {success && <div className="inline-success"><CheckCircle2 size={15} />{success}</div>}
          <button className="button button-primary button-full" disabled={uploading || !file}>{uploading ? <><LoaderCircle size={17} className="spin" /> Processing…</> : <><Upload size={16} /> Upload textbook</>}</button>
          <p className="privacy-note"><LockKeyhole size={13} /> PDFs stay on this server and are not saved in your browser.</p>
        </form>
      </section>
      <section className="surface-card library-help"><span className="help-icon"><Sparkles size={19} /></span><h3>From pages to practice</h3><p>Once your PDF is processed, add chapter names exactly as they appear in the book. Each chapter’s text is kept separate when building your paper.</p><div className="help-steps"><div><span>01</span><strong>Upload</strong><small>Choose a subject and PDF</small></div><div><span>02</span><strong>Add chapters</strong><small>Enter the chapter headings</small></div><div><span>03</span><strong>Practice</strong><small>Build a chapter-based exam</small></div></div><div className="help-note"><ShieldCheck size={16} /><span><strong>Privacy first</strong><br />No textbook is shared with the browser’s local storage.</span></div></section>
    </div>
    <section className="surface-card books-section">
      <div className="section-title"><div><h3>Uploaded textbooks <span className="count-pill">{books.length}</span></h3><p>Your study shelf, organized by subject</p></div></div>
      {books.length === 0 ? <EmptyState icon={<LibraryBig size={20} />} title="Your shelf is ready for its first book" message="Upload a PDF above to start building your personal study library." /> : <div className="book-list">{books.map((book) => <article className={`book-item ${activeBook === book.id ? 'book-item-open' : ''}`} key={book.id}>
        <div className="book-main" role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setActiveBook(activeBook === book.id ? '' : book.id) }} onClick={() => { setActiveBook(activeBook === book.id ? '' : book.id); setError(''); setSuccess('') }}><span className="book-cover"><BookOpen size={21} /></span><span className="book-info"><strong>{book.name}</strong><small>{book.subject} <span>·</span> {book.pageCount} pages <span>·</span> {book.chapters.length} chapters</small><span className="book-status"><CheckCircle2 size={12} /> {book.processingMessage}</span></span><span className="book-actions"><button className="mini-action" title="Preview extracted text" onClick={(event) => { event.stopPropagation(); void loadText(book.id) }}><FileText size={16} /></button><span className="status-tag">Ready</span><ChevronDown size={16} /></span></div>
        {activeBook === book.id && <div className="book-expanded"><div className="chapter-management"><div className="chapter-heading"><div><h4>Chapters <span className="count-pill">{book.chapters.length}</span></h4><p>Add every chapter heading before creating a paper for precise source boundaries.</p></div></div>
          <form className="chapter-form" onSubmit={(event) => void addChapter(event)}><input value={chapterName} onChange={(event) => setChapterName(event.target.value)} placeholder="Chapter name as printed in the textbook" aria-label="Chapter name" required /><button className="button button-primary button-small" disabled={!chapterName.trim()}><Plus size={15} /> Add chapter</button><textarea value={chapterText} onChange={(event) => setChapterText(event.target.value)} placeholder="Optional: paste this chapter’s text if its heading isn’t detected in the PDF." rows={2} /></form>
          {book.chapters.length ? <div className="chapter-list">{book.chapters.map((chapter) => <div className="chapter-item" key={chapter.id}><span className={`chapter-ready ${chapter.ready ? '' : 'chapter-warn'}`}>{chapter.ready ? <CheckCircle2 size={15} /> : <CircleHelp size={15} />}</span>{editing === chapter.id ? <input autoFocus defaultValue={chapter.name} onKeyDown={(event) => { if (event.key === 'Enter') { void api.editChapter(book.id, chapter.id, event.currentTarget.value, '').then(refresh); setEditing(null) } }} /> : <span className="chapter-item-name">{chapter.name}</span>}<span className="chapter-size">{chapter.ready ? `${Math.round((chapter.content_length ?? 0) / 1000)}k chars` : 'Text needed'}</span><button className="mini-action" aria-label="Edit chapter" onClick={() => setEditing(editing === chapter.id ? null : chapter.id)}><FileText size={14} /></button><button className="mini-action danger-action" aria-label="Delete chapter" onClick={() => void removeChapter(book.id, chapter.id)}><Trash2 size={14} /></button></div>)}</div> : <div className="chapter-empty">No chapters yet. Add headings from the table of contents above.</div>}
          {textPreview && <div className="text-preview"><div><strong>Extracted text preview</strong><button className="mini-action" onClick={() => setTextPreview('')}><X size={14} /></button></div><pre>{textPreview.slice(0, 1800)}{textPreview.length > 1800 ? '…' : ''}</pre></div>}
        </div></div>}</article>
      )}</div>}
    </section>
  </div>
}

function ExamSetup({ data, refresh }: { data: DashboardData | null; refresh: () => Promise<void> }) {
  const navigate = useNavigate()
  const [subject, setSubject] = useState<Subject>('English')
  const [bookId, setBookId] = useState('')
  const [chapterIds, setChapterIds] = useState<string[]>([])
  const [count, setCount] = useState(20)
  const [customCount, setCustomCount] = useState('')
  const [duration, setDuration] = useState(30)
  const [customDuration, setCustomDuration] = useState('')
  const [questionType, setQuestionType] = useState('Vocabulary')
  const [difficulty, setDifficulty] = useState('Standard')
  const [paper, setPaper] = useState<Paper | null>(null)
  const [manualMode, setManualMode] = useState(false)
  const [manualQuestions, setManualQuestions] = useState<ManualQuestion[]>([emptyManualQuestion()])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const books = useMemo(() => data?.textbooks.filter((book) => book.subject === subject) ?? [], [data?.textbooks, subject])
  const selectedBook = books.find((book) => book.id === bookId) ?? books[0]
  const availableChapters = selectedBook?.chapters ?? []
  const actualCount = customCount ? Number(customCount) : count
  const actualDuration = customDuration ? Number(customDuration) : duration
  useEffect(() => {
    if (!books.some((book) => book.id === bookId)) {
      setBookId(books[0]?.id ?? '')
      setChapterIds([])
    }
  }, [books, bookId])
  useEffect(() => { setChapterIds((current) => current.filter((id) => availableChapters.some((chapter) => chapter.id === id))) }, [selectedBook?.id])
  const toggleChapter = (id: string) => setChapterIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  const generate = async () => {
    if (!selectedBook) { setError('Upload a textbook for this subject before building a paper.'); return }
    if (!chapterIds.length) { setError('Choose at least one chapter.'); return }
    if (!Number.isInteger(actualCount) || actualCount < 1 || actualCount > 50) { setError('Choose a question count from 1 to 50.'); return }
    if (!Number.isInteger(actualDuration) || actualDuration < 1 || actualDuration > 180) { setError('Set the duration between 1 and 180 minutes.'); return }
    setLoading(true); setError(''); setPaper(null)
    try {
      const result = await api.generate({ subject, textbookId: selectedBook.id, chapterIds, count: actualCount, durationMinutes: actualDuration, questionType, difficulty })
      setPaper(result)
    } catch (e) { setError(e instanceof Error ? e.message : 'Question paper could not be generated.') } finally { setLoading(false) }
  }
  const createManual = async () => {
    if (!selectedBook || !chapterIds.length) { setError('Choose a textbook and at least one chapter first.'); return }
    const valid = manualQuestions.filter((question) => question.question.trim() && question.options.every((option) => option.trim()) && question.explanation.trim())
    if (!valid.length) { setError('Complete at least one question, all four options, and an explanation.'); return }
    setLoading(true); setError('')
    try {
      setPaper(await api.manualPaper({ subject, textbookId: selectedBook.id, chapterIds, durationMinutes: actualDuration, questionType, questions: valid.map((question) => ({ ...question, sourceChapter: selectedBook.chapters.find((chapter) => chapter.id === chapterIds[0])?.name ?? '' })) }))
      setManualMode(false)
    } catch (e) { setError(e instanceof Error ? e.message : 'Manual paper could not be created.') } finally { setLoading(false) }
  }
  const start = async () => {
    if (!paper) return
    setLoading(true); setError('')
    try { const exam = await api.start(paper.id); await refresh(); navigate(`/exam/${exam.id}`) } catch (e) { setError(e instanceof Error ? e.message : 'Could not start the examination.') } finally { setLoading(false) }
  }
  return <div className="page-stack">
    <PageHeading eyebrow="SET YOUR OWN PACE" title="Build an examination" description="Choose exactly what you want to practice. Your paper stays focused on the chapters you select." />
    {error && <div className="error-banner"><XCircle size={16} /> {error}</div>}
    <div className="setup-layout">
      <section className="surface-card setup-card">
        <div className="setup-section"><div className="setup-section-head"><span className="step-number">01</span><div><h3>Choose your subject</h3><p>Pick one of the Telangana SSC Class 10 subjects.</p></div></div>
          <div className="subject-select-grid">{SUBJECTS.map((item, index) => <button key={item} className={`subject-select ${subject === item ? 'selected' : ''}`} onClick={() => { setSubject(item); setPaper(null) }}><span className={`subject-icon subject-${index}`}><SubjectIcon index={index} /></span><span>{item}</span>{subject === item && <CheckCircle2 size={15} className="selected-check" />}</button>)}</div>
        </div>
        <div className="setup-divider" />
        <div className="setup-section"><div className="setup-section-head"><span className="step-number">02</span><div><h3>Choose your textbook & chapters</h3><p>Only text from the chapters you select is used for questions.</p></div></div>
          <label className="field-label">Textbook<select value={selectedBook?.id ?? ''} onChange={(event) => { setBookId(event.target.value); setChapterIds([]); setPaper(null) }} disabled={!books.length}><option value="">{books.length ? 'Select a textbook' : 'No textbook uploaded for this subject'}</option>{books.map((book) => <option key={book.id} value={book.id}>{book.name}</option>)}</select></label>
          {!books.length && <div className="setup-empty"><BookOpen size={18} /><span>No {subject} textbook yet.</span><Link to="/library" className="text-link">Upload one <ArrowRight size={14} /></Link></div>}
          {selectedBook && <div className="chapter-picker"><div className="picker-label"><strong>Select chapters</strong><button className="text-link" onClick={() => setChapterIds(chapterIds.length === availableChapters.length ? [] : availableChapters.map((chapter) => chapter.id))}>{chapterIds.length === availableChapters.length ? 'Clear all' : 'Select all'}</button></div>{availableChapters.length ? <div className="chapter-check-list">{availableChapters.map((chapter) => { const selected = chapterIds.includes(chapter.id); return <button key={chapter.id} className={`chapter-check ${selected ? 'chapter-check-selected' : ''}`} onClick={() => toggleChapter(chapter.id)}><span className={`custom-check ${selected ? 'checked' : ''}`}>{selected && <Check size={13} />}</span><span>{chapter.name}</span>{!chapter.ready && <small className="missing-text">Needs text</small>}</button> })}</div> : <div className="chapter-empty">Add chapter headings in <Link to="/library">My library</Link> before you continue.</div>}</div>}
        </div>
        <div className="setup-divider" />
        <div className="setup-section"><div className="setup-section-head"><span className="step-number">03</span><div><h3>Customize your paper</h3><p>These settings can change each time you practice.</p></div></div>
          <label className="field-label">Number of questions<select value={customCount ? 'custom' : count} onChange={(event) => { if (event.target.value === 'custom') { setCustomCount('20'); return } setCount(Number(event.target.value)); setCustomCount('') }}>{countOptions.map((option) => <option key={option} value={option}>{option} questions</option>)}<option value="custom">Custom</option></select>{customCount !== '' && <input type="number" min={1} max={50} placeholder="1–50" value={customCount} onChange={(event) => setCustomCount(event.target.value)} />}</label>
          <label className="field-label">Examination duration<select value={customDuration ? 'custom' : duration} onChange={(event) => { if (event.target.value === 'custom') { setCustomDuration('30'); return } setDuration(Number(event.target.value)); setCustomDuration('') }}><option value={15}>15 minutes</option><option value={20}>20 minutes</option><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>60 minutes</option><option value="custom">Custom duration</option></select>{customDuration !== '' && <input type="number" min={1} max={180} placeholder="1–180 minutes" value={customDuration} onChange={(event) => setCustomDuration(event.target.value)} />}</label>
          <label className="field-label">Question style<select value={questionType} onChange={(event) => setQuestionType(event.target.value)}>{questionTypes.map((type) => <option key={type}>{type}</option>)}</select><small className="field-hint">{subject === 'English' && questionType === 'Vocabulary' ? 'Vocabulary is selected for your first English practice.' : 'Questions are generated only from your selected chapter text.'}</small></label>
          <label className="field-label">Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option>Standard</option><option>Easy</option><option>Challenging</option></select></label></div>
        <div className="setup-actions"><button className="button button-primary" onClick={() => void generate()} disabled={loading || !data?.aiConfigured}>{loading ? <><LoaderCircle size={16} className="spin" /> Preparing paper…</> : <><Sparkles size={16} /> Generate AI paper</>}</button><button className="button button-soft" onClick={() => { setManualMode(!manualMode); setPaper(null); setError('') }}><Plus size={16} /> Create manually</button></div>
        {!data?.aiConfigured && <div className="ai-notice"><CircleHelp size={16} /><span><strong>AI question generation isn’t configured.</strong> Add your OpenAI key in <code>.env</code> to enable it. You can still create your own questions below.</span></div>}
      </section>
      <aside className="setup-side">
        <section className="surface-card exam-summary"><span className="summary-icon"><FileQuestion size={19} /></span><h3>Your exam setup</h3><div className="summary-row"><span>Subject</span><strong>{subject}</strong></div><div className="summary-row"><span>Textbook</span><strong>{selectedBook?.name ?? 'Not selected'}</strong></div><div className="summary-row"><span>Chapters</span><strong>{chapterIds.length} selected</strong></div><div className="summary-row"><span>Questions</span><strong>{customCount ? `${customCount} questions` : `${count} questions`}</strong></div><div className="summary-row"><span>Duration</span><strong>{customDuration ? `${customDuration} min` : `${duration} min`}</strong></div><div className="summary-row"><span>Question style</span><strong>{questionType}</strong></div></section>
        <section className="tips-card"><span className="tip-icon"><ShieldCheck size={17} /></span><div><strong>Stay chapter-focused</strong><p>Before starting, add every chapter heading to your textbook. Questions use only content from the chosen chapters.</p></div></section>
      </aside>
    </div>
    {manualMode && <ManualQuestionEditor questions={manualQuestions} setQuestions={setManualQuestions} onSave={() => void createManual()} onCancel={() => setManualMode(false)} loading={loading} />}
    {paper && <PaperPreview paper={paper} onStart={() => void start()} onRegenerate={() => { setPaper(null); void generate() }} loading={loading} />}
  </div>
}

type ManualQuestion = { question: string; options: string[]; correctIndex: number; explanation: string }
function emptyManualQuestion(): ManualQuestion { return { question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' } }
function ManualQuestionEditor({ questions, setQuestions, onSave, onCancel, loading }: { questions: ManualQuestion[]; setQuestions: (questions: ManualQuestion[]) => void; onSave: () => void; onCancel: () => void; loading: boolean }) {
  const update = (index: number, patch: Partial<ManualQuestion>) => setQuestions(questions.map((question, item) => item === index ? { ...question, ...patch } : question))
  return <section className="surface-card manual-editor"><div className="section-title"><div><h3>Create questions manually</h3><p>Your authored paper is clearly marked as manually created.</p></div><button className="mini-action" onClick={onCancel}><X size={17} /></button></div>
    {questions.map((question, index) => <div className="manual-question" key={index}><div className="manual-q-head"><strong>Question {index + 1}</strong>{questions.length > 1 && <button className="mini-action danger-action" onClick={() => setQuestions(questions.filter((_, item) => item !== index))}><Trash2 size={15} /></button>}</div><input value={question.question} onChange={(event) => update(index, { question: event.target.value })} placeholder="Write the question" /><div className="manual-options">{question.options.map((option, optionIndex) => <label key={optionIndex}><span className="manual-option-letter">{String.fromCharCode(65 + optionIndex)}</span><input value={option} onChange={(event) => update(index, { options: question.options.map((value, item) => item === optionIndex ? event.target.value : value) })} placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`} /><input aria-label={`Set option ${String.fromCharCode(65 + optionIndex)} as correct`} type="radio" name={`correct-${index}`} checked={question.correctIndex === optionIndex} onChange={() => update(index, { correctIndex: optionIndex })} /></label>)}</div><textarea value={question.explanation} onChange={(event) => update(index, { explanation: event.target.value })} placeholder="Short explanation for after the exam" rows={2} /></div>)}
    <div className="manual-actions"><button className="button button-soft" onClick={() => setQuestions([...questions, emptyManualQuestion()])}><Plus size={15} /> Add another question</button><button className="button button-primary" onClick={onSave} disabled={loading}>{loading ? 'Saving…' : 'Preview manual paper'} <ArrowRight size={15} /></button></div>
  </section>
}

function PaperPreview({ paper, onStart, onRegenerate, loading }: { paper: Paper; onStart: () => void; onRegenerate: () => void; loading: boolean }) {
  const [showAll, setShowAll] = useState(false)
  return <section className="surface-card paper-preview"><div className="preview-heading"><div><span className="preview-pill"><CheckCircle2 size={13} /> {paper.source}</span><h2>Your question paper is ready</h2><p>{paper.availableCount} questions · Review the questions before your timed exam.</p></div><button className="button button-soft" onClick={onRegenerate} disabled={loading}><RefreshCw size={15} /> Regenerate</button></div>
    {paper.limitation && <div className="inline-notice"><CircleHelp size={16} />{paper.limitation} Review the available questions and continue only if this works for you.</div>}
    <div className="preview-questions">{paper.questions.slice(0, showAll ? paper.questions.length : 3).map((question, index) => <article className="preview-question" key={index}><span className="question-number">Q{index + 1}</span><div><strong>{question.question}</strong><div className="preview-options">{question.options.map((option, optionIndex) => <span key={optionIndex}><b>{String.fromCharCode(65 + optionIndex)}</b> {option}</span>)}</div><small><BookOpen size={12} /> {question.sourceChapter}</small></div></article>)}</div>
    {paper.questions.length > 3 && <button className="text-link preview-toggle" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show less' : `Preview all ${paper.questions.length} questions`} <ChevronDown size={14} /></button>}
    <div className="preview-actions"><button className="button button-primary" onClick={onStart} disabled={loading}><span><Clock3 size={16} /> Start timed examination</span><ArrowRight size={16} /></button><span><LockKeyhole size={13} /> Correct answers stay hidden until you submit.</span></div>
  </section>
}

type RunningExam = {
  id: string
  subject: string
  textbookName: string
  chapters: string[]
  durationMinutes: number
  remainingSeconds: number
  questions: Question[]
  answers: Record<string, number>
}

function ExamRoom() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [exam, setExam] = useState<RunningExam | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [marked, setMarked] = useState<number[]>([])
  const [remaining, setRemaining] = useState(0)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const currentQuestion = exam?.questions[questionIndex]
  const answeredCount = Object.keys(answers).length
  const storageKey = `ssc-exam-${id}`

  const finish = useCallback(async (finalAnswers: Record<string, number>) => {
    if (submitting) return
    setSubmitting(true); setError('')
    try {
      const result = await api.submit(id, finalAnswers)
      window.localStorage.removeItem(storageKey)
      navigate(`/results/${result.id}`, { replace: true })
    } catch (e) { setError(e instanceof Error ? e.message : 'Submission failed. Please try again.'); setSubmitting(false) }
  }, [id, navigate, storageKey, submitting])

  useEffect(() => {
    let active = true
    void api.exam(id).then((response) => {
      if (!active) return
      if (response.status === 'submitted') { navigate(`/results/${id}`, { replace: true }); return }
      if (response.status === 'expired') {
        const saved = window.localStorage.getItem(storageKey)
        const local = saved ? JSON.parse(saved) as { answers?: Record<string, number> } : {}
      void api.submit(id, local.answers).then(() => navigate(`/results/${id}`, { replace: true })).catch((e: Error) => setError(e.message))
        return
      }
      const saved = window.localStorage.getItem(storageKey)
      const local = saved ? JSON.parse(saved) as { answers?: Record<string, number>; marked?: number[]; index?: number } : {}
      const mergedAnswers = { ...response.answers, ...local.answers }
      setExam(response as RunningExam)
      setAnswers(mergedAnswers)
      setMarked(local.marked ?? [])
      setQuestionIndex(Math.min(local.index ?? 0, response.questions.length - 1))
      setRemaining(response.remainingSeconds)
    }).catch((e: Error) => setError(e.message)).finally(() => setLoading(false))
    return () => { active = false }
  }, [id, navigate, storageKey])

  useEffect(() => {
    if (!exam || loading) return
    window.localStorage.setItem(storageKey, JSON.stringify({ answers, marked, index: questionIndex }))
    const timer = window.setTimeout(() => {
      void api.saveAnswers(id, answers).catch((e: Error) => setError(`Your latest response could not be synced: ${e.message}`))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [answers, marked, questionIndex, exam, id, loading, storageKey])

  useEffect(() => {
    if (!exam || loading || submitting) return
    const interval = window.setInterval(() => setRemaining((value) => {
      if (value <= 1) {
        window.clearInterval(interval)
        void finish(answers)
        return 0
      }
      return value - 1
    }), 1000)
    return () => window.clearInterval(interval)
  }, [exam, loading, submitting, answers, finish])

  const answer = (option: number) => setAnswers((current) => ({ ...current, [String(questionIndex)]: option }))
  const clearAnswer = () => setAnswers((current) => {
    const updated = { ...current }
    delete updated[String(questionIndex)]
    return updated
  })
  const toggleReview = () => setMarked((current) => current.includes(questionIndex) ? current.filter((value) => value !== questionIndex) : [...current, questionIndex])
  const timeLabel = `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`

  if (loading) return <LoadingPage label="Restoring your examination…" />
  if (!exam) return <div className="exam-error"><CircleHelp size={24} /><h2>Exam unavailable</h2><p>{error || 'This examination could not be found.'}</p><Link className="button button-primary" to="/history">Go to exam history</Link></div>
  const statusLabel = (index: number) => marked.includes(index) ? answers[String(index)] !== undefined ? 'answered-marked' : 'marked' : answers[String(index)] !== undefined ? 'answered' : 'not-answered'
  return <div className="exam-page">
    <header className="exam-topbar"><Link to="/" className="exam-brand"><span className="brand-icon"><GraduationCap size={19} /></span><strong>SSC<span>Portal</span></strong></Link><div className="exam-title"><strong>{exam.subject} examination</strong><small>{exam.textbookName} · {exam.chapters.join(', ')}</small></div><div className={`exam-timer ${remaining < 300 ? 'timer-low' : ''}`}><Clock3 size={17} /><span><small>TIME LEFT</small><strong>{timeLabel}</strong></span></div></header>
    <div className="exam-toolbar"><div><strong>Question {questionIndex + 1}</strong><span> of {exam.questions.length}</span></div><div className="exam-toolbar-center"><span className="live-dot" /> Autosaved</div><button className="button button-danger-soft" onClick={() => setConfirmSubmit(true)}>Submit examination <ArrowRight size={15} /></button></div>
    <div className="exam-body">
      <section className="question-workspace"><div className="question-work-card"><div className="question-meta"><span className="question-kind">{exam.subject} · Multiple choice</span><span className="marks-label">1 mark</span></div><h1>{currentQuestion?.question}</h1><p className="choose-hint">Choose one answer</p><div className="answer-options">{currentQuestion?.options.map((option, index) => <button key={index} className={`answer-option ${answers[String(questionIndex)] === index ? 'answer-selected' : ''}`} onClick={() => answer(index)}><span className="answer-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span>{answers[String(questionIndex)] === index && <CheckCircle2 size={18} className="answer-check" />}</button>)}</div>
        <div className="question-tools"><button className={`review-button ${marked.includes(questionIndex) ? 'is-marked' : ''}`} onClick={toggleReview}>{marked.includes(questionIndex) ? <CheckCircle2 size={15} /> : <CircleHelp size={15} />}{marked.includes(questionIndex) ? 'Marked for review' : 'Mark for review'}</button>{answers[String(questionIndex)] !== undefined && <button className="text-button" onClick={clearAnswer}><X size={15} /> Clear response</button>}</div>
      </div><div className="exam-navigation"><button className="button button-soft" onClick={() => setQuestionIndex(Math.max(0, questionIndex - 1))} disabled={questionIndex === 0}><ChevronLeft size={17} /> Previous</button><span>{questionIndex + 1} of {exam.questions.length}</span><button className="button button-primary" onClick={() => setQuestionIndex(Math.min(exam.questions.length - 1, questionIndex + 1))} disabled={questionIndex === exam.questions.length - 1}>Save & next <ChevronRight size={17} /></button></div>
      </section>
      <aside className="question-sidebar"><div className="question-sidebar-head"><div><h3>Question palette</h3><p>Click a number to move to that question.</p></div><span className="palette-count">{exam.questions.length}</span></div><div className="palette-legend"><span><i className="legend-answered" /> Answered</span><span><i className="legend-unanswered" /> Not answered</span><span><i className="legend-marked" /> Review</span></div><div className="question-grid">{exam.questions.map((_, index) => <button key={index} className={`palette-question ${statusLabel(index)} ${questionIndex === index ? 'palette-current' : ''}`} onClick={() => setQuestionIndex(index)} aria-label={`Question ${index + 1}, ${statusLabel(index)}`}>{index + 1}{marked.includes(index) && <i />}</button>)}</div><div className="palette-divider" /><div className="palette-progress"><div><span>Progress</span><strong>{answeredCount}/{exam.questions.length}</strong></div><div className="progress-track"><span style={{ width: `${(answeredCount / exam.questions.length) * 100}%` }} /></div><small>{answeredCount === exam.questions.length ? 'All questions answered' : `${exam.questions.length - answeredCount} unanswered`}</small></div><div className="exam-help-note"><ShieldCheck size={16} /><span>Your answers are saved as you go. You can change them until you submit.</span></div></aside>
    </div>
    {error && <div className="floating-error">{error}<button onClick={() => setError('')} aria-label="Dismiss"><X size={14} /></button></div>}
    {confirmSubmit && <div className="modal-backdrop" role="presentation"><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="submit-title"><button className="modal-close" onClick={() => setConfirmSubmit(false)} aria-label="Close"><X size={18} /></button><span className="modal-icon"><FileQuestion size={22} /></span><h2 id="submit-title">Submit your examination?</h2><p>Take a moment to check your answers. You won’t be able to change them after submitting.</p><div className="submit-counts"><div><strong>{answeredCount}</strong><span>Answered</span></div><div><strong>{exam.questions.length - answeredCount}</strong><span>Unanswered</span></div><div><strong>{marked.length}</strong><span>For review</span></div></div>{error && <div className="inline-error"><XCircle size={14} />{error}</div>}<div className="modal-actions"><button className="button button-soft" onClick={() => setConfirmSubmit(false)} disabled={submitting}>Return to exam</button><button className="button button-primary" onClick={() => void finish(answers)} disabled={submitting}>{submitting ? 'Submitting…' : 'Yes, submit exam'} <ArrowRight size={15} /></button></div></div></div>}
  </div>
}

function History() {
  const [exams, setExams] = useState<DashboardData['recentExams']>([])
  const [historyError, setHistoryError] = useState('')
  useEffect(() => { void api.history().then(setExams).catch((error: Error) => setHistoryError(error.message)) }, [])
  const accuracy = exams.length ? Math.round(exams.reduce((total, exam) => total + exam.percentage, 0) / exams.length) : 0
  return <div className="page-stack"><PageHeading eyebrow="YOUR PRACTICE JOURNEY" title="Exam history" description="Every practice session is a step forward. Revisit your submitted papers anytime." action={<Link to="/setup" className="button button-primary"><Plus size={16} /> New examination</Link>} />
    {historyError && <div className="error-banner"><XCircle size={16} />{historyError}</div>}
    <section className="surface-card history-card"><div className="history-summary"><div><span className="stat-label">COMPLETED EXAMS</span><strong>{exams.length}</strong></div><div><span className="stat-label">OVERALL ACCURACY</span><strong>{exams.length ? `${accuracy}%` : '—'}</strong></div></div>
      {exams.length ? <div className="table-scroll"><table className="history-table"><thead><tr><th>Subject</th><th>Textbook & chapters</th><th>Score</th><th>Date completed</th><th /></tr></thead><tbody>{exams.map((exam) => <tr key={exam.id}><td><span className="table-subject"><BookOpen size={16} />{exam.subject}</span></td><td><strong>{exam.textbookName}</strong><small>{exam.chapters.join(', ')}</small></td><td><span className="table-score">{exam.correctCount}/{exam.totalQuestions}</span><small>{exam.percentage}% accuracy</small></td><td>{formatDate(exam.submittedAt)}</td><td><Link className="button button-small button-soft" to={`/results/${exam.id}`}>Review <ArrowRight size={13} /></Link></td></tr>)}</tbody></table></div> : <EmptyState icon={<ListChecks size={20} />} title="No completed exams yet" message="Once you submit an exam, you’ll find its score and detailed review here." action={<Link className="button button-small button-primary" to="/setup">Build your first exam <ArrowRight size={14} /></Link>} />}
    </section>
  </div>
}

function ResultsPage() {
  const [results, setResults] = useState<Result[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void api.results().then(setResults).catch((e: Error) => setError(e.message)) }, [])
  const average = results.length ? Math.round(results.reduce((sum, result) => sum + result.percentage, 0) / results.length) : 0
  return <div className="page-stack"><PageHeading eyebrow="LOOK HOW FAR YOU’VE COME" title="My results" description="Review your scores, answers, and explanations from every submitted examination." />
    {error && <div className="error-banner"><XCircle size={16} />{error}</div>}
    <div className="stats-grid results-stats"><StatCard icon={<FileQuestion size={18} />} label="Completed exams" value={results.length} tone="blue" note="Every session counts" /><StatCard icon={<Target size={18} />} label="Average score" value={results.length ? `${average}%` : '—'} tone="mint" note="Across all results" /><StatCard icon={<CheckCircle2 size={18} />} label="Questions answered" value={results.reduce((sum, result) => sum + result.totalQuestions, 0)} tone="peach" note="Keep your momentum" /></div>
    <section className="result-list">{results.length ? results.map((result) => <ResultCard key={result.id} result={result} />) : <div className="surface-card"><EmptyState icon={<Target size={20} />} title="Your results will appear here" message="Complete an examination to see your score, percentage, and answer-by-answer explanations." action={<Link className="button button-small button-primary" to="/setup">Start an examination <ArrowRight size={14} /></Link>} /></div>}</section>
  </div>
}

function ResultCard({ result }: { result: Result }) {
  return <Link className="surface-card result-card" to={`/results/${result.id}`}><div className={`result-ring ${result.percentage >= 70 ? 'ring-good' : result.percentage >= 40 ? 'ring-mid' : 'ring-low'}`}><strong>{result.percentage}<small>%</small></strong></div><div className="result-card-main"><span className="result-type">{result.questionType} · {result.durationMinutes} min</span><h3>{result.subject}</h3><p>{result.textbookName} <span>·</span> {result.chapters.join(', ')}</p><small>{formatDate(result.submittedAt)}</small></div><div className="result-counts"><span><CheckCircle2 size={14} /> {result.correctCount} correct</span><span><XCircle size={14} /> {result.incorrectCount} incorrect</span><span><CircleHelp size={14} /> {result.unansweredCount} unanswered</span></div><span className="result-card-action"><ArrowRight size={17} /></span></Link>
}

function ResultDetail() {
  const { id = '' } = useParams()
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { void api.results().then((items) => { const found = items.find((item) => item.id === id); if (found) setResult(found); else setError('Result not found.') }).catch((e: Error) => setError(e.message)) }, [id])
  if (!result) return error ? <div className="page-stack"><div className="error-banner"><XCircle size={16} />{error}</div><Link to="/results" className="text-link">Back to results</Link></div> : <LoadingPage label="Loading your result…" />
  const time = `${Math.floor(result.elapsedSeconds / 60)}m ${result.elapsedSeconds % 60}s`
  return <div className="page-stack"><Link className="back-link" to="/results"><ArrowLeft size={15} /> Back to all results</Link>
    <div className="result-hero"><div className={`score-gauge ${result.percentage >= 70 ? 'ring-good' : result.percentage >= 40 ? 'ring-mid' : 'ring-low'}`}><strong>{result.percentage}<small>%</small></strong><span>YOUR SCORE</span></div><div className="result-hero-copy"><span className="eyebrow">EXAMINATION COMPLETE</span><h1>Well done for showing up.</h1><p>{result.subject} · {result.textbookName}</p><div className="result-meta-tags"><span><BookOpen size={13} /> {result.chapters.join(', ')}</span><span><Clock3 size={13} /> Time taken: {time}</span></div></div><div className="score-marks"><strong>{result.obtainedMarks}<small> / {result.totalMarks}</small></strong><span>MARKS OBTAINED</span></div></div>
    <div className="stats-grid result-detail-stats"><StatCard icon={<CheckCircle2 size={18} />} label="Correct answers" value={result.correctCount} tone="mint" note="Great work on these" /><StatCard icon={<XCircle size={18} />} label="Incorrect answers" value={result.incorrectCount} tone="peach" note="Review these explanations" /><StatCard icon={<CircleHelp size={18} />} label="Unanswered" value={result.unansweredCount} tone="blue" note="Try these next time" /></div>
    <section className="surface-card answer-review"><div className="section-title"><div><h3>Answer review</h3><p>Go through each question and learn from your attempt.</p></div><span className="count-pill">{result.totalQuestions} questions</span></div>
      {result.review.map((question, index) => <article className={`review-question ${question.selectedIndex === null || question.selectedIndex === undefined ? 'review-unanswered' : question.correct ? 'review-correct' : 'review-incorrect'}`} key={index}><div className="review-q-top"><span className="question-number">Q{index + 1}</span><span className={`review-status ${question.selectedIndex === null || question.selectedIndex === undefined ? 'status-unanswered' : question.correct ? 'status-correct' : 'status-incorrect'}`}>{question.selectedIndex === null || question.selectedIndex === undefined ? 'Unanswered' : question.correct ? 'Correct' : 'Incorrect'}</span><span className="review-source"><BookOpen size={12} /> {question.sourceChapter}</span></div><h4>{question.question}</h4><div className="review-options">{question.options.map((option, optionIndex) => <div className={`review-option ${optionIndex === question.correctIndex ? 'option-correct' : ''} ${optionIndex === question.selectedIndex && !question.correct ? 'option-wrong' : ''}`} key={optionIndex}><span className="answer-letter">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>{optionIndex === question.correctIndex && <span className="option-label"><Check size={13} /> Correct answer</span>}{optionIndex === question.selectedIndex && !question.correct && <span className="option-label wrong-label"><X size={13} /> Your answer</span>}</div>)}</div><div className="explanation"><Sparkles size={15} /><span><strong>Why:</strong> {question.explanation}</span></div></article>)}
    </section>
  </div>
}

function LoadingPage({ label }: { label: string }) {
  return <div className="loading-page"><LoaderCircle className="spin" size={23} /><span>{label}</span></div>
}
function NotFound() {
  return <div className="not-found"><h1>Page not found</h1><p>That page isn’t part of your study space.</p><Link className="button button-primary" to="/">Back to dashboard</Link></div>
}
function formatDate(value: string | null | undefined) {
  if (!value) return 'Just now'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

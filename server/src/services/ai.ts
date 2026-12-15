import OpenAI from 'openai'
import { z } from 'zod'

const questionSchema = z.object({
  question: z.string().min(8),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(4),
  sourceChapter: z.string().min(1),
})

export type ExamQuestion = z.infer<typeof questionSchema>
const questionListSchema = z.array(questionSchema)

export const questionTypes = ['Vocabulary', 'Word meanings', 'Synonyms', 'Antonyms', 'Reading comprehension', 'Grammar', 'Mixed MCQs'] as const

function splitIntoChunks(text: string, maxLength = 10000): string[] {
  const chunks: string[] = []
  for (let cursor = 0; cursor < text.length; cursor += maxLength) {
    const end = Math.min(cursor + maxLength, text.length)
    const boundary = end < text.length ? text.lastIndexOf('\n', end) : end
    const chunkEnd = boundary > cursor + maxLength * 0.55 ? boundary : end
    chunks.push(text.slice(cursor, chunkEnd))
    cursor = chunkEnd
  }
  return chunks.filter((chunk) => chunk.trim().length > 80).slice(0, 12)
}

export async function generateQuestions(input: {
  content: string
  chapterName: string
  count: number
  questionType: string
  difficulty: string
}): Promise<ExamQuestion[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) throw new Error('AI is not configured yet. Add OPENAI_API_KEY to .env and restart the server, or use Manual questions.')
  const client = new OpenAI({ apiKey })
  const chunks = splitIntoChunks(input.content)
  if (!chunks.length) throw new Error(`There is not enough readable content in “${input.chapterName}” to make questions.`)

  const targetPerChunk = Math.ceil(input.count / chunks.length)
  const allQuestions: ExamQuestion[] = []
  const signatures = new Set<string>()
  for (const chunk of chunks) {
    if (allQuestions.length >= input.count) break
    let response: OpenAI.Chat.Completions.ChatCompletion
    try {
      response = await client.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'Create factual Class 10 multiple-choice questions using only the supplied textbook excerpt. Never add outside knowledge, infer unsupported facts, or invent meanings. If the excerpt cannot support a question, return fewer questions. Return JSON exactly as {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","sourceChapter":"..."}]}. Each item must have exactly four distinct options and exactly one defensible answer. Avoid duplicates.',
          },
          {
            role: 'user',
            content: `Chapter: ${input.chapterName}\nQuestion style: ${input.questionType}\nDifficulty: ${input.difficulty}\nReturn at most ${Math.min(targetPerChunk, input.count - allQuestions.length)} valid questions.\nTEXTBOOK EXCERPT:\n${chunk}`,
          },
        ],
      })
    } catch (error) {
      if (error instanceof OpenAI.AuthenticationError) throw new Error('OpenAI rejected the configured API key. Check OPENAI_API_KEY in .env and restart the server.')
      if (error instanceof OpenAI.RateLimitError) throw new Error('The OpenAI rate limit or usage quota was reached. Check the provider account and try again later.')
      if (error instanceof OpenAI.APIConnectionError) throw new Error('Could not connect to OpenAI. Check the server’s internet connection and try again.')
      throw error
    }
    const raw = response.choices[0]?.message.content
    if (!raw) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      continue
    }
    const candidateArray = Array.isArray(parsed) ? parsed : (parsed as { questions?: unknown }).questions
    const validated = questionListSchema.safeParse(candidateArray)
    if (!validated.success) continue
    for (const question of validated.data) {
      const signature = question.question.toLowerCase().replace(/[^a-z0-9]/g, '')
      if (signatures.has(signature) || new Set(question.options.map((option) => option.toLowerCase())).size !== 4) continue
      signatures.add(signature)
      allQuestions.push({ ...question, sourceChapter: input.chapterName })
      if (allQuestions.length === input.count) break
    }
  }
  return allQuestions.slice(0, input.count)
}

export function validateManualQuestions(value: unknown): ExamQuestion[] {
  const parsed = questionListSchema.safeParse(value)
  if (!parsed.success) throw new Error('Each manual question needs a prompt, four options, one answer, an explanation, and a source chapter.')
  return parsed.data
}

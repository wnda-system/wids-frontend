import createClient from 'openapi-fetch'
import type { paths } from './schema'

const origin = globalThis.location?.origin
// Absolute URL on the same origin: identical in the browser, and also works
// where `Request` cannot resolve relative URLs (tests).
export const API_BASE = `${origin && origin !== 'null' ? origin : ''}/api/v1`

export const api = createClient<paths>({
  baseUrl: API_BASE,
  credentials: 'same-origin',
  // Resolve fetch at call time so it can be replaced (MSW, tests).
  fetch: (req) => globalThis.fetch(req),
  // The contract wants `metrics=a,b,c` (form, explode=false).
  querySerializer: { array: { style: 'form', explode: false } },
})

/** RFC 9457 problem details, thrown for every non-2xx response. */
export class ApiError extends Error {
  status: number
  title: string
  detail?: string
  constructor(status: number, title: string, detail?: string) {
    super(detail ? `${title}: ${detail}` : title)
    this.name = 'ApiError'
    this.status = status
    this.title = title
    this.detail = detail
  }
}

interface Result<T> {
  data?: T
  error?: unknown
  response: Response
}

function toApiError(error: unknown, response: Response): ApiError {
  const p = (error && typeof error === 'object' ? error : {}) as {
    title?: string
    detail?: string
  }
  return new ApiError(response.status, p.title || response.statusText || `HTTP ${response.status}`, p.detail)
}

/** Unwrap an openapi-fetch result, throwing ApiError on failure. */
export async function unwrap<T>(p: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await p
  if (!response.ok) throw toApiError(error, response)
  return data as T
}

export function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.detail ? `${e.title}: ${e.detail}` : e.title
  if (e instanceof Error) return e.message
  return 'Unexpected error'
}

export function blobDownloadUrl(id: number): string {
  return `/api/v1/blobs/${id}/download`
}

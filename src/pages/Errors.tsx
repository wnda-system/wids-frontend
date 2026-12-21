import { Link } from 'react-router-dom'

export function Forbidden() {
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <div className="text-3xl font-bold">403</div>
      <p className="mt-1 text-muted-foreground">Administrator access is required for this page.</p>
      <Link to="/" className="mt-3 inline-block text-primary underline">Back to overview</Link>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <div className="text-3xl font-bold">404</div>
      <p className="mt-1 text-muted-foreground">Page not found.</p>
      <Link to="/" className="mt-3 inline-block text-primary underline">Back to overview</Link>
    </div>
  )
}

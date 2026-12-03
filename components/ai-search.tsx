"use client"

import * as React from "react"
import { Search, X, Loader2, Sparkles, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useLanguage } from "@/components/language-provider"
import { useAuth } from "@/components/auth-provider"
import { SignInGate } from "@/components/sign-in-gate"
import { auth } from "@/lib/firebase"
import { cn } from "@/lib/utils"

interface SearchResult {
  bookId: string
  bookName: string
  chapter: number
  verse: number
  text: string
  confidence: number
}

interface AISearchProps {
  onNavigate: (bookId: string, chapter: number, verse: number) => void
  onOpenChange: (open: boolean) => void
}

export function AISearch({ onNavigate, onOpenChange }: AISearchProps) {
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [isSignInGateOpen, setIsSignInGateOpen] = React.useState(false)
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const requestRef = React.useRef<AbortController | null>(null)

  const { t } = useLanguage()
  const { user } = useAuth()

  const handleExpand = () => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return

    // The top layer keeps the view above the sticky header and the book list.
    dialog.showModal()
    onOpenChange(true)
    inputRef.current?.focus({ preventScroll: true })
  }

  const handleTriggerClick = () => {
    if (!user) {
      setIsSignInGateOpen(true)
      return
    }
    handleExpand()
  }

  const handleClose = (restoreFocus = true) => {
    requestRef.current?.abort()
    requestRef.current = null
    dialogRef.current?.close()
    onOpenChange(false)
    setQuery("")
    setResults([])
    setError(null)
    setIsLoading(false)
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true })
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()

    const searchQuery = query.trim()
    if (!searchQuery || requestRef.current) return

    const request = new AbortController()
    requestRef.current = request

    setIsLoading(true)
    setError(null)
    setResults([])

    try {
      const idToken = await auth.currentUser?.getIdToken()
      if (request.signal.aborted) return
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`
      }

      const response = await fetch("/api/search", {
        method: "POST",
        headers,
        body: JSON.stringify({ query: searchQuery }),
        signal: request.signal,
      })

      const data = await response.json()
      if (request.signal.aborted) return

      if (!response.ok) {
        setError(data.error || t.aiSearchError)
        return
      }

      if (data.results.length === 0) {
        setError(t.aiSearchNoResults)
        return
      }

      setResults(data.results)
    } catch {
      if (!request.signal.aborted) setError(t.aiSearchError)
    } finally {
      if (requestRef.current === request) {
        requestRef.current = null
        setIsLoading(false)
      }
    }
  }

  const handleSelectResult = (result: SearchResult) => {
    handleClose(false)
    onNavigate(result.bookId, result.chapter, result.verse)
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon"
        onClick={handleTriggerClick}
        className="h-9 w-9"
        aria-label={t.aiSearch}
        aria-haspopup="dialog"
      >
        <Search className="h-5 w-5" />
      </Button>
      <SignInGate
        open={isSignInGateOpen}
        onOpenChange={setIsSignInGateOpen}
        onSignedIn={handleExpand}
        featureLabel={t.aiSearch}
      />
      <dialog
        ref={dialogRef}
        data-verse-search
        aria-label={t.aiSearch}
        onCancel={(event) => {
          event.preventDefault()
          handleClose()
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-background p-0 text-foreground backdrop:bg-background"
      >
        <div className="flex h-full flex-col">
          <div className="shrink-0 border-b border-border px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
            <div className="mx-auto flex max-w-2xl items-center gap-2">
              <form onSubmit={handleSearch} className="min-w-0 flex-1">
                <div className="relative">
                  <Sparkles aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.aiSearchPlaceholder}
                    aria-label={t.aiSearchPlaceholder}
                    className="h-11 bg-card pl-10 pr-4 dark:bg-card"
                    disabled={isLoading}
                  />
                </div>
              </form>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleClose()}
                className="h-11 w-11 shrink-0"
                aria-label={t.closeSearch}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto max-w-2xl px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {!isLoading && results.length === 0 && !error && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t.aiSearchInstructions}
                </p>
              )}

              {isLoading && (
                <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>{t.searching}</span>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {results.length > 0 && (
                <div className="space-y-3">
                  {results.map((result, index) => (
                    <button
                      key={`${result.bookId}-${result.chapter}-${result.verse}-${index}`}
                      onClick={() => handleSelectResult(result)}
                      className={cn(
                        "w-full rounded-lg border border-foreground/25 bg-muted p-4 text-left transition-colors",
                        "hover:border-foreground/45 hover:bg-accent active:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <p className="font-semibold text-foreground">
                            {t.books[result.bookId as keyof typeof t.books] || result.bookName} {result.chapter}:{result.verse}
                          </p>
                          <div className="flex items-center gap-2 text-xs">
                            <span className={cn(
                              "rounded-full px-2 py-0.5",
                              result.confidence >= 80 ? "bg-green-500/20 text-green-800 dark:text-green-400" :
                              result.confidence >= 50 ? "bg-yellow-500/20 text-yellow-800 dark:text-yellow-400" :
                              "bg-background text-muted-foreground"
                            )}>
                              {result.confidence}% match
                            </span>
                          </div>
                        </div>
                        <ChevronRight aria-hidden="true" className="ml-3 h-5 w-5 shrink-0 text-muted-foreground" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </>
  )
}

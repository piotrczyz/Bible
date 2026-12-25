"use client"

import * as React from "react"
import { type Book, getBook } from "@/lib/bible-data"
import { formatString } from "@/lib/translations"
import { BookList } from "@/components/book-list"
import { ChapterGrid } from "@/components/chapter-grid"
import { VerseReader } from "@/components/verse-reader"
import { SettingsSheet } from "@/components/settings-sheet"
import { TimelineSheet } from "@/components/timeline-sheet"
import { AISearch } from "@/components/ai-search"
import { PullToRefresh } from "@/components/pull-to-refresh"
import { useLanguage } from "@/components/language-provider"
import { useScrollDirection } from "@/hooks/use-scroll-direction"
import { useWakeLock } from "@/hooks/use-wake-lock"
import { Button } from "@/components/ui/button"
import { ChevronLeft, Home } from "lucide-react"
import { ScriptureIcon } from "@/components/scripture-icon"
import { cn } from "@/lib/utils"

type View = "books" | "chapters" | "reader"
type TestamentFilter = "all" | "old" | "new"

const NAV_STATE_KEY = "bible-nav-state"

interface NavState {
  view: View
  bookId: string | null
  chapter: number
  filter: TestamentFilter
}

export default function BibleApp() {
  const [view, setView] = React.useState<View>("books")
  const [selectedBook, setSelectedBook] = React.useState<Book | null>(null)
  const [selectedChapter, setSelectedChapter] = React.useState<number>(1)
  const [initialVerse, setInitialVerse] = React.useState<number | undefined>(undefined)
  const [filter, setFilter] = React.useState<TestamentFilter>("all")
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const { t } = useLanguage()
  const { isVisible: barsVisible } = useScrollDirection({ threshold: 10 })
  useWakeLock()

  // Restore navigation state on mount (for pull-to-refresh)
  React.useEffect(() => {
    try {
      const saved = sessionStorage.getItem(NAV_STATE_KEY)
      if (saved) {
        const state: NavState = JSON.parse(saved)
        setView(state.view)
        setFilter(state.filter)
        setSelectedChapter(state.chapter)
        if (state.bookId) {
          const book = getBook(state.bookId)
          if (book) {
            setSelectedBook(book)
          }
        }
        // Clear after restoring so normal navigation starts fresh
        sessionStorage.removeItem(NAV_STATE_KEY)
      }
    } catch {
      // Ignore errors reading sessionStorage
    }
  }, [])

  // Save state before refresh
  const handleRefresh = React.useCallback(() => {
    const state: NavState = {
      view,
      bookId: selectedBook?.id ?? null,
      chapter: selectedChapter,
      filter,
    }
    sessionStorage.setItem(NAV_STATE_KEY, JSON.stringify(state))
    window.location.reload()
  }, [view, selectedBook, selectedChapter, filter])

  const handleSelectBook = (book: Book) => {
    setSelectedBook(book)
    setView("chapters")
  }

  const handleSelectChapter = (chapter: number) => {
    setSelectedChapter(chapter)
    setInitialVerse(undefined) // Clear initial verse for normal navigation
    setView("reader")
  }

  const handleNavigate = (bookId: string, chapter: number) => {
    const book = getBook(bookId)
    if (book) {
      setSelectedBook(book)
      setSelectedChapter(chapter)
    }
  }

  const handleNavigateFromTimeline = (bookId: string, chapter: number) => {
    const book = getBook(bookId)
    if (book) {
      setSelectedBook(book)
      setSelectedChapter(chapter)
      setInitialVerse(undefined)
      setView("reader")
    }
  }

  const handleNavigateFromSearch = (bookId: string, chapter: number, verse: number) => {
    const book = getBook(bookId)
    if (book) {
      setSelectedBook(book)
      setSelectedChapter(chapter)
      setInitialVerse(verse)
      setView("reader")
    }
  }

  const handleBack = () => {
    if (view === "reader") {
      setView("chapters")
    } else if (view === "chapters") {
      setView("books")
      setSelectedBook(null)
    }
  }

  const handleHome = () => {
    setView("books")
    setSelectedBook(null)
  }

  // Get translated book name
  const getBookName = (book: Book) => {
    return t.books[book.id as keyof typeof t.books] || book.name
  }

  return (
    <PullToRefresh onRefresh={handleRefresh} disabled={isSearchOpen}>
      <div className="min-h-dvh bg-background">
        {/* Header */}
        <header
        className={cn(
          "sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80 pt-[env(safe-area-inset-top)]",
          "transition-transform duration-300 ease-in-out",
          !barsVisible && "-translate-y-full"
        )}
      >
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            {view !== "books" && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleBack}
                className="h-9 w-9"
              >
                <ChevronLeft className="h-5 w-5" />
                <span className="sr-only">{t.back}</span>
              </Button>
            )}

            {view === "books" && (
              <div className="flex items-center gap-2">
                <ScriptureIcon className="h-5 w-5" />
                <h1 className="font-serif text-xl font-medium">{t.appTitle}</h1>
              </div>
            )}

            {view === "chapters" && selectedBook && (
              <button
                onClick={handleBack}
                className="text-lg font-semibold hover:underline underline-offset-4"
              >
                {getBookName(selectedBook)}
              </button>
            )}

            {view === "reader" && selectedBook && (
              <button
                onClick={() => setView("chapters")}
                className="text-lg font-semibold hover:underline underline-offset-4"
              >
                {getBookName(selectedBook)} {selectedChapter}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <AISearch onNavigate={handleNavigateFromSearch} onOpenChange={setIsSearchOpen} />
            <TimelineSheet onNavigate={handleNavigateFromTimeline} />
            <SettingsSheet />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={cn("mx-auto max-w-4xl", isSearchOpen && "invisible")}>
        {/* Book Selection View */}
        {view === "books" && (
          <div className="px-4 py-6">
            {/* Testament Filter */}
            <div className="mb-6 flex gap-2">
              <FilterButton
                active={filter === "all"}
                onClick={() => setFilter("all")}
              >
                {t.all}
              </FilterButton>
              <FilterButton
                active={filter === "old"}
                onClick={() => setFilter("old")}
              >
                {t.oldTestament}
              </FilterButton>
              <FilterButton
                active={filter === "new"}
                onClick={() => setFilter("new")}
              >
                {t.newTestament}
              </FilterButton>
            </div>

            <BookList onSelectBook={handleSelectBook} filter={filter} />
          </div>
        )}

        {/* Chapter Selection View */}
        {view === "chapters" && selectedBook && (
          <>
            <div className="px-4 py-6 pb-24">
              <p className="mb-4 text-sm text-muted-foreground">
                {formatString(t.chaptersCount, { count: selectedBook.chapters })}
              </p>
              <ChapterGrid book={selectedBook} onSelectChapter={handleSelectChapter} />
            </div>

            {/* Bottom Navigation */}
            <div
              className={cn(
                "fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80 pb-[env(safe-area-inset-bottom)]",
                "transition-transform duration-300 ease-in-out",
                !barsVisible && "translate-y-full"
              )}
            >
              <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="gap-1 text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sm:hidden">{t.back}</span>
                  <span className="hidden sm:inline">{t.back}</span>
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleHome}
                  className="h-9 w-9 text-muted-foreground hover:text-foreground"
                >
                  <Home className="h-5 w-5" />
                  <span className="sr-only">{t.home}</span>
                </Button>

                <div className="w-[68px]" />
              </div>
            </div>
          </>
        )}

        {/* Reader View */}
        {view === "reader" && selectedBook && (
          <VerseReader
            book={selectedBook}
            chapter={selectedChapter}
            onNavigate={handleNavigate}
            onHome={handleHome}
            initialVerse={initialVerse}
          />
        )}
      </main>
      </div>
    </PullToRefresh>
  )
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "min-h-[44px] rounded-full border px-4 py-2 text-sm font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-card-foreground hover:border-primary hover:bg-accent"
      )}
    >
      {children}
    </button>
  )
}

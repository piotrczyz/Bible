"use client"

import { useRef, useEffect, useState } from "react"
import { type Book, bibleBooks, getBook } from "@/lib/bible-data"
import { useSettings } from "@/components/settings-provider"
import { useLanguage } from "@/components/language-provider"
import { useReadingHistory } from "@/components/reading-history-provider"
import { useVerses } from "@/hooks/use-verses"
import { useScrollDirection } from "@/hooks/use-scroll-direction"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ChevronLeft, ChevronRight, Home, CheckCheck } from "lucide-react"
import { cn } from "@/lib/utils"

interface VerseReaderProps {
  book: Book
  chapter: number
  onNavigate: (bookId: string, chapter: number) => void
  onHome: () => void
  initialVerse?: number
}

export function VerseReader({ book, chapter, onNavigate, onHome, initialVerse }: VerseReaderProps) {
  const { fontSize, versionId, currentVersion } = useSettings()
  const { t } = useLanguage()
  const {
    selectedVerses,
    setChapterContext,
    toggleVerse,
    selectAllVerses,
    clearSelection,
    resetSelection,
  } = useReadingHistory()
  const { verses, isLoading, error } = useVerses(versionId, book.id, chapter)
  const { isVisible: barsVisible } = useScrollDirection({ threshold: 10 })

  // Track highlighted verse from search (with fade-out animation)
  const [highlightedVerse, setHighlightedVerse] = useState<number | null>(null)

  // Clear selection on mount (fresh start for every chapter visit)
  const hasInitialized = useRef(false)
  useEffect(() => {
    if (!hasInitialized.current) {
      resetSelection()
      hasInitialized.current = true
    }
  }, [resetSelection])

  // Set chapter context when chapter changes (creates new timeline record)
  useEffect(() => {
    setChapterContext(book.id, chapter, versionId)
  }, [book.id, chapter, versionId, setChapterContext])

  // Scroll to initial verse when navigating from search and show fade-out highlight
  useEffect(() => {
    if (initialVerse && !isLoading && verses.length > 0) {
      const verseElement = document.getElementById(`verse-${initialVerse}`)
      if (verseElement) {
        // Set highlight immediately
        setHighlightedVerse(initialVerse)

        // Small delay to ensure the DOM is ready, then scroll
        setTimeout(() => {
          verseElement.scrollIntoView({ behavior: "smooth", block: "center" })
        }, 100)

        // Clear highlight after animation (3 seconds)
        const fadeTimeout = setTimeout(() => {
          setHighlightedVerse(null)
        }, 3000)

        return () => clearTimeout(fadeTimeout)
      }
    }
  }, [initialVerse, isLoading, verses.length])

  // Handle verse click - toggle read status
  const handleVerseClick = (verseNumber: number) => {
    toggleVerse(verseNumber)
  }

  // Handle select all toggle
  const handleSelectAllToggle = () => {
    if (selectedVerses.size === verses.length && verses.length > 0) {
      clearSelection()
    } else {
      selectAllVerses(verses.length)
    }
  }

  // Get translated book name
  const getBookName = (b: Book) => {
    return t.books[b.id as keyof typeof t.books] || b.name
  }

  const getPreviousChapter = () => {
    if (chapter > 1) {
      return { bookId: book.id, chapter: chapter - 1 }
    }
    // Go to previous book's last chapter
    const bookIndex = bibleBooks.findIndex((b) => b.id === book.id)
    if (bookIndex > 0) {
      const prevBook = bibleBooks[bookIndex - 1]
      return { bookId: prevBook.id, chapter: prevBook.chapters }
    }
    return null
  }

  const getNextChapter = () => {
    if (chapter < book.chapters) {
      return { bookId: book.id, chapter: chapter + 1 }
    }
    // Go to next book's first chapter
    const bookIndex = bibleBooks.findIndex((b) => b.id === book.id)
    if (bookIndex < bibleBooks.length - 1) {
      const nextBook = bibleBooks[bookIndex + 1]
      return { bookId: nextBook.id, chapter: 1 }
    }
    return null
  }

  const prev = getPreviousChapter()
  const next = getNextChapter()
  const prevBook = prev ? getBook(prev.bookId) : null
  const nextBook = next ? getBook(next.bookId) : null

  // Swipe gesture handling
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return

    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y
    const swipeThreshold = 50

    // Only navigate if horizontal swipe is dominant (not scrolling)
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > swipeThreshold) {
      if (deltaX < 0 && next) {
        // Swipe left = next chapter
        onNavigate(next.bookId, next.chapter)
      } else if (deltaX > 0 && prev) {
        // Swipe right = previous chapter
        onNavigate(prev.bookId, prev.chapter)
      }
    }

    touchStartRef.current = null
  }

  const allSelected = selectedVerses.size === verses.length && verses.length > 0

  return (
    <div
      className="flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top fade: text dissolves under the status bar once the header slides away */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[calc(env(safe-area-inset-top)+4.5rem)]"
        style={{
          background:
            "linear-gradient(to bottom, var(--background) env(safe-area-inset-top), color-mix(in oklch, var(--background) 85%, transparent) calc(env(safe-area-inset-top) + 1.25rem), transparent)",
        }}
      />

      <article
        className="prose prose-neutral dark:prose-invert mx-auto max-w-2xl px-4 pb-24 pt-6"
        style={{ fontSize: `${fontSize}px` }}
      >
        {/* Version indicator */}
        {currentVersion && (
          <div className="mb-4 text-center">
            <span className="text-xs font-medium text-muted-foreground bg-secondary/50 px-2 py-1 rounded">
              {currentVersion.abbreviation}
            </span>
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && !isLoading && (
          <div className="text-center py-8">
            <p className="text-destructive">{error}</p>
            <p className="text-sm text-muted-foreground mt-2">
              {t.errorTryAgain}
            </p>
          </div>
        )}

        {/* Verses with eye icon for read status */}
        {!isLoading && !error && (
          <div className="space-y-4">
            {verses.map((verse, index) => {
              const verseNumber = index + 1
              const isSelected = selectedVerses.has(verseNumber)
              return (
                <p
                  key={index}
                  id={`verse-${verseNumber}`}
                  onClick={() => handleVerseClick(verseNumber)}
                  className={cn(
                    "font-serif leading-[1.35] [font-variant-numeric:oldstyle-nums] cursor-pointer rounded-lg px-2 py-1 -mx-2 transition-all duration-200",
                    // Unselected: grey background indicating tappable
                    !isSelected && "bg-secondary/40 hover:bg-secondary/50 active:bg-secondary/60 active:scale-[0.99]",
                    // Selected: clear background with pop animation
                    isSelected && "bg-transparent hover:bg-secondary/20 animate-[select_0.2s_ease-out]",
                    // Search highlight animation
                    highlightedVerse === verseNumber && "bg-highlight ring-2 ring-highlight-foreground/40 animate-pulse"
                  )}
                >
                  <sup className="text-xs font-sans text-muted-foreground select-none mr-1">
                    {verseNumber}
                  </sup>
                  <span
                    className={cn(
                      "transition-[color] duration-200",
                      isSelected ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {verse}
                  </span>
                </p>
              )
            })}
          </div>
        )}
      </article>

      {/* Chapter Navigation */}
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
            onClick={() => prev && onNavigate(prev.bookId, prev.chapter)}
            disabled={!prev}
            className={cn(
              "gap-1 text-muted-foreground hover:text-foreground",
              !prev && "invisible"
            )}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">
              {prevBook?.id === book.id
                ? `${t.chapter} ${prev?.chapter}`
                : `${prevBook ? getBookName(prevBook) : ''} ${prev?.chapter}`
              }
            </span>
            <span className="sm:hidden">{t.prev}</span>
          </Button>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSelectAllToggle}
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
              title={allSelected ? (t.clearSelection || "Clear selection") : (t.selectAll || "Select all")}
            >
              <CheckCheck className={cn(
                "h-5 w-5",
                allSelected && "text-primary"
              )} />
              <span className="sr-only">{t.selectAll || "Select all"}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={onHome}
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
            >
              <Home className="h-5 w-5" />
              <span className="sr-only">{t.home}</span>
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => next && onNavigate(next.bookId, next.chapter)}
            disabled={!next}
            className={cn(
              "gap-1 text-muted-foreground hover:text-foreground",
              !next && "invisible"
            )}
          >
            <span className="hidden sm:inline">
              {nextBook?.id === book.id
                ? `${t.chapter} ${next?.chapter}`
                : `${nextBook ? getBookName(nextBook) : ''} ${next?.chapter}`
              }
            </span>
            <span className="sm:hidden">{t.next}</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

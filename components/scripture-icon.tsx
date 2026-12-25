import { cn } from "@/lib/utils"

interface ScriptureIconProps {
  className?: string
}

// App mark: an open book with a spark above the gutter. The book takes the
// current text color; the spark uses the highlight (gold) token.
export function ScriptureIcon({ className }: ScriptureIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="104 76 304 338"
      className={cn("h-7 w-7", className)}
      aria-hidden="true"
    >
      <path d="M251 220C217 196 166 190 120 202V382C166 370 217 376 251 400Z" fill="currentColor" />
      <path d="M261 220C295 196 346 190 392 202V382C346 370 295 376 261 400Z" fill="currentColor" />
      <path
        d="M256 92Q256 138 302 138Q256 138 256 184Q256 138 210 138Q256 138 256 92Z"
        className="fill-highlight-foreground"
      />
    </svg>
  )
}

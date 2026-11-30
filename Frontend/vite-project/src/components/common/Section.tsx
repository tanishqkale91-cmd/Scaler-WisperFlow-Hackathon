import type { HTMLAttributes, ReactNode } from 'react'

interface SectionProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode
  tone?: 'paper' | 'tint'
}

export function Section({
  children,
  className = '',
  tone = 'paper',
  ...props
}: SectionProps) {
  return (
    <section
      className={`section ${tone === 'tint' ? 'section--tint' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </section>
  )
}

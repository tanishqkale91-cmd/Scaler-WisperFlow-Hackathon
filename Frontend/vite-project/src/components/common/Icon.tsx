import type { ReactNode, SVGProps } from 'react'

export type IconName =
  | 'arrow-right'
  | 'check'
  | 'close'
  | 'globe'
  | 'handshake'
  | 'menu'
  | 'mic'
  | 'offer'
  | 'shield'
  | 'users'

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName
  size?: number
}

const paths: Record<IconName, ReactNode> = {
  'arrow-right': <path d="M5 12h14m-6-6 6 6-6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m18 6-12 12M6 6l12 12" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  handshake: (
    <>
      <path d="m8 12 2 2a2 2 0 0 0 3 0l3-3" />
      <path d="m3 9 4-4 4 2 3-1 7 4-4 6-3 1-4-2-3 1-5-4z" />
      <path d="m7 5-3 3m13 8 2 2" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8" />
    </>
  ),
  offer: (
    <>
      <path d="M4 5h16v11H8l-4 4z" />
      <path d="M8 9h8m-8 4h5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6z" />
      <path d="m8 12 2.5 2.5L16 9" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1zm12-9a3 3 0 1 0-1-5.8M17 14a5 5 0 0 1 3.5 5v1" />
    </>
  ),
}

export function Icon({ name, size = 20, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {paths[name]}
    </svg>
  )
}

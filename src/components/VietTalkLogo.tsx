export function VietTalkLogo({ size = 48 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="18" fill="#1D4ED8" />
      <path
        d="M16 22C16 18.6863 18.6863 16 22 16H36C39.3137 16 42 18.6863 42 22V31C42 34.3137 39.3137 37 36 37H25L18 42.5V37.2C16.798 36.103 16 34.629 16 33V22Z"
        fill="#FFFFFF"
      />
      <path
        d="M28 29C28 26.2386 30.2386 24 33 24H45C47.7614 24 50 26.2386 50 29V39C50 41.7614 47.7614 44 45 44H44V49L37.5 44H33C30.2386 44 28 41.7614 28 39V29Z"
        fill="#10B981"
      />
      <rect x="34" y="30" width="2.8" height="8" rx="1.4" fill="#FFFFFF" />
      <rect x="38.5" y="28" width="2.8" height="12" rx="1.4" fill="#FFFFFF" />
      <rect x="43" y="31" width="2.8" height="6" rx="1.4" fill="#FFFFFF" />
    </svg>
  );
}

export function GoogleGIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

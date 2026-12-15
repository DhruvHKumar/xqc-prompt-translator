interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "h-10 w-10" }: BrandLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="6" fill="#0A0A0A" />
      <path
        d="M10.5 8.5H20.2C24.2 8.5 26.8 10.9 26.8 14.7C26.8 18.5 24.2 20.9 20.2 20.9H14.8V24.5H10.5V8.5ZM14.8 12.1V17.3H19.7C21.5 17.3 22.5 16.3 22.5 14.7C22.5 13.1 21.5 12.1 19.7 12.1H14.8Z"
        fill="#FFFFFF"
      />
      <path
        d="M9.5 28.2C11.3 26.7 13.1 29.7 14.9 28.2C16.7 26.7 18.5 29.7 20.3 28.2C22.1 26.7 23.9 29.7 25.7 28.2"
        stroke="#FF5500"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <rect x="26.5" y="21.2" width="2.4" height="7" rx="1" fill="#FACC15" />
    </svg>
  );
}

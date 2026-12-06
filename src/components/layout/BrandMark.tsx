interface BrandMarkProps {
  size?: number;
  className?: string;
  /** بدون مربع كحلي — للاستخدام فوق خلفية كحلية. */
  bare?: boolean;
}

/**
 * مونوجرام مَجْرَى: حرف M مبني من قناتين (عمودان ووسط على شكل V)،
 * قضبان القناة على اليمين، وخط ذهبي رفيع بينهم. مسارات هندسية، مش صورة.
 */
export function BrandMark({ size = 44, className = "", bare = false }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="شعار مَجْرَى"
      className={className}
    >
      <defs>
        <linearGradient id="majra-mg" x1="10" y1="14" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#17B8B3" />
          <stop offset="1" stopColor="#145B8C" />
        </linearGradient>
      </defs>
      {bare ? null : <rect width="64" height="64" rx="14" fill="#0B1F33" />}
      <path
        d="M13 51V15h11l8 15 8-15h11v36"
        fill="none"
        stroke="url(#majra-mg)"
        strokeWidth="7"
        strokeLinejoin="miter"
      />
      <path d="M43 26h13M43 38h9" stroke="url(#majra-mg)" strokeWidth="4" />
      <path d="M33 33h17" stroke="#D6A84F" strokeWidth="1.8" />
    </svg>
  );
}

/**
 * الرسمة المؤسسية: نقطة ذهبية بيطلع منها مجرى من ثلاث شرائط.
 * تُستخدم في الأغلفة ورؤوس الأقسام — «من الفكرة إلى التطبيق».
 */
export function StreamMark({ width = 220, className = "" }: { width?: number; className?: string }) {
  const stream = (y: number, opacity: number, w: number) => (
    <path
      d={`M6 ${y} C 40 ${y - 8}, 76 ${y + 10}, 120 ${y} S 196 ${y - 6}, ${width - 8} ${y + 2}`}
      fill="none"
      stroke="url(#majra-stream)"
      strokeWidth={w}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
  return (
    <svg
      width={width}
      height={72}
      viewBox={`0 0 ${width} 72`}
      role="img"
      aria-label="نقطة الفكرة ومجرى التطبيق"
      className={className}
    >
      <defs>
        <linearGradient id="majra-stream" x1="0" y1="0" x2={width} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#17B8B3" />
          <stop offset="1" stopColor="#145B8C" />
        </linearGradient>
      </defs>
      {stream(24, 0.95, 3.2)}
      {stream(38, 0.7, 3.2)}
      {stream(52, 0.45, 3.2)}
      <circle cx="8" cy="24" r="5.4" fill="#D6A84F" />
    </svg>
  );
}

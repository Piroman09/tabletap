import { cn } from "@/lib/utils";

export function VegMark({
  isVeg,
  className,
  size = 16,
}: {
  isVeg: boolean;
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      role="img"
      aria-label={isVeg ? "Vegetarian" : "Non-vegetarian"}
      className={cn("shrink-0", className)}
    >
      {isVeg ? (
        <>
          <rect
            x="1"
            y="1"
            width="14"
            height="14"
            rx="2.5"
            fill="none"
            stroke="#15803d"
            strokeWidth="1.5"
          />
          <circle cx="8" cy="8" r="3.4" fill="#15803d" />
        </>
      ) : (
        <>
          <rect
            x="1"
            y="1"
            width="14"
            height="14"
            rx="2.5"
            fill="none"
            stroke="#9a3412"
            strokeWidth="1.5"
          />
          <path d="M8 4.1 13.2 12.4H2.8L8 4.1Z" fill="#9a3412" />
        </>
      )}
    </svg>
  );
}

export type SpinnerSize = 'sm' | 'md' | 'lg' | 'xl';

export interface SpinnerProps {
  size?: SpinnerSize;
  color?: string;
  label?: string;
}

const sizeClasses: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-12 w-12 border-4',
  xl: 'h-16 w-16 border-4',
};

export default function Spinner({
  size = 'sm',
  color = 'text-white',
  label = 'Loading...',
}: SpinnerProps) {
  return (
    <div className="inline-flex items-center justify-center" role="status" aria-label={label}>
      <div
        className={[
          'animate-spin rounded-full border-solid border-current border-t-transparent',
          sizeClasses[size],
          color,
        ].join(' ')}
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}

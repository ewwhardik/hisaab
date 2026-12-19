import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { X } from '@phosphor-icons/react';
import { EASE_OUT_EXPO, SPRING_SNAPPY, SPRING_SOFT } from './MotionPrimitives';

/**
 * Machined Double-Bezel (Doppelrand) card container.
 */
export function Card({
  children,
  className = '',
  outerClassName = '',
  padding = 'p-5',
  flat = false,
}: {
  children: ReactNode;
  className?: string;
  outerClassName?: string;
  padding?: string;
  flat?: boolean;
}) {
  if (flat) {
    return (
      <div className={`rounded-[14px] border border-border-hairline bg-surface ${padding} ${outerClassName} ${className}`}>
        {children}
      </div>
    );
  }
  return (
    <div className={`bezel-shell rounded-[18px] p-1 transition-shadow duration-300 hover:shadow-[0_6px_22px_-12px_rgba(12,24,19,0.14)] ${outerClassName}`}>
      <div className={`bezel-core rounded-[14px] h-full ${padding} ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'brand' | 'danger' | 'caution' | 'dark';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-subtle/90 text-ink-secondary border-border-hairline',
    brand: 'bg-brand-soft text-brand border-[#BDDCCA]',
    danger: 'bg-danger-soft text-danger border-[#F5C5C1]',
    caution: 'bg-caution-soft text-caution border-[#F0D39A]',
    dark: 'bg-ink text-white border-ink',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'island';
  size?: 'sm' | 'md';
  children: ReactNode;
}

/**
 * Tactile spring-powered button with optional pill Island architecture.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-brand text-white border border-brand shadow-[0_1px_2px_rgba(13,104,71,0.28),inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover disabled:opacity-50',
    island:
      'bg-ink text-white border border-ink rounded-full shadow-[0_8px_20px_-8px_rgba(12,24,19,0.45),inset_0_1px_0_rgba(255,255,255,0.15)] hover:bg-[#192D25] disabled:opacity-50',
    secondary:
      'bg-surface text-ink border border-border-strong/80 shadow-[0_1px_1px_rgba(12,24,19,0.03)] hover:bg-subtle hover:border-border-strong disabled:opacity-50',
    ghost:
      'bg-transparent text-ink-secondary border border-transparent hover:bg-subtle hover:text-ink disabled:opacity-50',
    danger:
      'bg-danger-soft text-danger border border-[#F5C5C1] hover:bg-[#FEE4E2] disabled:opacity-50',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
  };
  const radius = variant === 'island' ? 'rounded-full' : 'rounded-lg';

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={SPRING_SNAPPY}
      className={`group inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${radius} font-medium transition-colors duration-150 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function StatCard({
  label,
  value,
  valueNode,
  sublabel,
  tone = 'default',
  badge,
  icon,
}: {
  label: string;
  value?: string;
  valueNode?: ReactNode;
  sublabel: string;
  tone?: 'default' | 'brand' | 'danger' | 'caution';
  badge?: ReactNode;
  icon?: ReactNode;
}) {
  const valueColor =
    tone === 'brand'
      ? 'text-brand'
      : tone === 'danger'
        ? 'text-danger'
        : tone === 'caution'
          ? 'text-caution'
          : 'text-ink';
  return (
    <div className="bezel-shell rounded-[18px] p-1 h-full transition-shadow duration-300 hover:shadow-[0_10px_26px_-14px_rgba(12,24,19,0.16)]">
      <div className="bezel-core rounded-[14px] p-4 sm:p-5 h-full flex flex-col justify-between gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-ink-secondary">{label}</span>
          {icon && (
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-subtle text-ink-muted shrink-0"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className={`font-mono text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums ${valueColor}`}>
            {valueNode ?? value}
          </span>
          {badge}
        </div>
        <p className="text-xs text-ink-muted leading-snug">{sublabel}</p>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="text-base sm:text-[17px] font-semibold tracking-[-0.015em] text-ink">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-xs sm:text-[13px] text-ink-secondary max-w-[68ch] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/38 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={SPRING_SOFT}
            className={`w-full ${maxWidth} max-h-[90dvh] rounded-[20px] bg-white/80 p-1.5 shadow-[0_28px_70px_-20px_rgba(12,24,19,0.38)] ring-1 ring-white/60`}
          >
            <div className="max-h-[calc(90dvh-12px)] overflow-y-auto rounded-[15px] bg-surface border border-border-hairline">
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border-hairline bg-surface/95 backdrop-blur-sm px-5 py-4">
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-ink">{title}</h3>
                  {subtitle && <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="rounded-full p-1.5 text-ink-muted hover:bg-subtle hover:text-ink transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-5">{children}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Lightweight, safe Markdown renderer for Coach responses (no dangerouslySetInnerHTML!).
 */
export function MarkdownProse({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);

  const renderInline = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((p, i) => {
      if (p.startsWith('**') && p.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${i}`} className="font-semibold text-ink">
            {p.slice(2, -2)}
          </strong>
        );
      }
      if (p.startsWith('*') && p.endsWith('*')) {
        return (
          <em key={`${keyPrefix}-${i}`} className="italic">
            {p.slice(1, -1)}
          </em>
        );
      }
      return <span key={`${keyPrefix}-${i}`}>{p}</span>;
    });
  };

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter(Boolean);
        const isBulletList = lines.every((l) => /^[-•]\s+/.test(l.trim()));
        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-brand">
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{renderInline(l.replace(/^[-•]\s+/, ''), `${bIdx}-${lIdx}`)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx}>
            {lines.map((l, lIdx) => (
              <span key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(l, `${bIdx}-${lIdx}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

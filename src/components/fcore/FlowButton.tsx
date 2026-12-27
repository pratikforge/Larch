import React from 'react';

export type FlowButtonVariant = 'primary' | 'outline' | 'accent' | 'on-dark' | 'ink' | 'light' | 'dark-solid';
export type FlowButtonSize = 'md' | 'sm';

export interface FlowButtonProps {
  children: React.ReactNode;
  variant?: FlowButtonVariant;
  size?: FlowButtonSize;
  fullWidth?: boolean;
  href?: string;
  download?: string | boolean;
  target?: string;
  rel?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  ariaLabel?: string;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  className?: string;
}

const ArrowIcon: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

export const FlowButton: React.FC<FlowButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  href,
  download,
  target,
  rel,
  onClick,
  type = 'button',
  disabled = false,
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  className = '',
}) => {
  const variantClass =
    variant === 'primary'
      ? 'fc-flow-btn--primary'
      : variant === 'accent'
        ? 'fc-flow-btn--accent'
        : variant === 'on-dark'
          ? 'fc-flow-btn--on-dark'
          : variant === 'ink'
            ? 'fc-flow-btn--ink'
            : variant === 'light'
              ? 'fc-flow-btn--light'
              : variant === 'dark-solid'
                ? 'fc-flow-btn--dark-solid'
                : '';
  const sizeClass = size === 'sm' ? 'fc-flow-btn--sm' : '';
  const widthClass = fullWidth ? 'fc-flow-btn--full' : '';
  const composed = ['fc-flow-btn', variantClass, sizeClass, widthClass, className]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <ArrowIcon className="fc-flow-arr fc-flow-arr-left" />
      <span className="fc-flow-text">{children}</span>
      <span className="fc-flow-circle" aria-hidden="true" />
      <ArrowIcon className="fc-flow-arr fc-flow-arr-right" />
    </>
  );

  if (href && !disabled) {
    return (
      <a
        href={href}
        download={download}
        target={target}
        rel={rel}
        onClick={onClick}
        aria-label={ariaLabel}
        className={composed}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={disabled ? 'true' : undefined}
      onClick={disabled ? undefined : onClick}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      className={composed}
    >
      {inner}
    </button>
  );
};

export interface FlowIconButtonProps {
  direction: 'prev' | 'next';
  ariaLabel: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

export const FlowIconButton: React.FC<FlowIconButtonProps> = ({
  direction,
  ariaLabel,
  onClick,
  disabled = false,
  className = '',
}) => {
  const path = direction === 'prev' ? 'M19 12H5M11 19l-7-7 7-7' : 'M5 12h14M13 5l7 7-7 7';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      className={`fc-flow-icon-btn fc-flow-icon-btn--${direction} ${className}`.trim()}
    >
      <span className="fc-flow-circle" aria-hidden="true" />
      <svg viewBox="0 0 24 24" className="fc-flow-icon-arr fc-flow-icon-arr--main" aria-hidden="true">
        <path d={path} />
      </svg>
      <svg viewBox="0 0 24 24" className="fc-flow-icon-arr fc-flow-icon-arr--alt" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
};

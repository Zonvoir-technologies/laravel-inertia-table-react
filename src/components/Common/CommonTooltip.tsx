import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  clamp,
  getTooltipCoordinates,
  tooltipArrowClasses,
  type TooltipCoordinates,
  type TooltipPlacement,
} from '../../helpers/tooltipPlacements';

export interface CommonTooltipProps {
  text?: string;
  content?: ReactNode;
  placement?: TooltipPlacement;
  offset?: number;
  disabled?: boolean;
  children?: ReactNode;
}

export default function CommonTooltip({
  text = '',
  content,
  placement = 'top',
  offset = 8,
  disabled = false,
  children,
}: CommonTooltipProps) {
  const [visible, setVisible] = useState(false);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [positionStyle, setPositionStyle] = useState<CSSProperties>({});
  const frameRef = useRef<number | null>(null);
  const tooltipId = useId();

  const updatePosition = useCallback((): void => {
    if (!triggerRef.current || !tooltipRef.current) {
      return;
    }

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
    }

    frameRef.current = requestAnimationFrame((): void => {
      frameRef.current = null;

      if (!triggerRef.current || !tooltipRef.current) {
        return;
      }

      const trigger: DOMRect = triggerRef.current.getBoundingClientRect();
      const tooltip: DOMRect = tooltipRef.current.getBoundingClientRect();
      const padding = 8;
      const coordinates: TooltipCoordinates = getTooltipCoordinates(placement, trigger, tooltip, offset);

      setPositionStyle({
        top: `${clamp(coordinates.top, padding, window.innerHeight - tooltip.height - padding)}px`,
        left: `${clamp(coordinates.left, padding, window.innerWidth - tooltip.width - padding)}px`,
      });
    });
  }, [offset, placement]);

  const show = useCallback((): void => {
    if (disabled) {
      return;
    }

    setVisible(true);
  }, [disabled]);

  const hide = useCallback((): void => {
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return;
    updatePosition();

    const handleViewport = (): void => {
      updatePosition();
    };

    window.addEventListener('scroll', handleViewport, true);
    window.addEventListener('resize', handleViewport);

    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      window.removeEventListener('scroll', handleViewport, true);
      window.removeEventListener('resize', handleViewport);
    };
  }, [updatePosition, visible]);

  const arrowClass = tooltipArrowClasses[placement];

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        onPointerEnter={show}
        onPointerLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>

      {visible && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              className="pointer-events-none fixed z-[9999] max-w-60 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs leading-snug text-zinc-50 shadow-lg"
              style={positionStyle}
            >
              {content ?? text}

              <div className={['absolute h-2 w-2 rotate-45 bg-zinc-900', arrowClass].join(' ')} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

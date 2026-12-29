import React, { useEffect } from 'react';

const INTERACTIVE_SEL = 'a, button, [role="button"], [role="tab"], summary, label[for]';
const NATIVE_TEXT_SEL =
  'input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="search"], input[type="password"], input:not([type]), textarea, select, iframe';

export const SmoothCursor: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const wideDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || !wideDesktop || reducedMotion) return;

    const cursor = document.createElement('div');
    cursor.className = 'fc-smooth-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('fill', 'none');
    const path = document.createElementNS(svgNs, 'path');
    path.setAttribute('d', 'M16 3.5 L26.5 26.5 L16 21.2 L5.5 26.5 Z');
    svg.appendChild(path);
    cursor.appendChild(svg);
    document.body.appendChild(cursor);

    let activeRoot = false;
    let hasPos = false;
    let hiddenByContext = false;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let lastMoveX = 0;
    let lastMoveY = 0;
    let currentAngle = -30;
    let targetAngle = -30;
    let rafId: number | null = null;

    const render = () => {
      curX += (targetX - curX) * 0.42;
      curY += (targetY - curY) * 0.42;
      const diff = ((targetAngle - currentAngle + 540) % 360) - 180;
      currentAngle += diff * 0.2;

      cursor.style.transform = `translate3d(${(curX - 13).toFixed(2)}px, ${(curY - 13).toFixed(
        2,
      )}px, 0) rotate(${currentAngle.toFixed(2)}deg)`;

      if (
        Math.abs(targetX - curX) > 0.1 ||
        Math.abs(targetY - curY) > 0.1 ||
        Math.abs(diff) > 0.1
      ) {
        rafId = window.requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const onMouseMove = (ev: MouseEvent) => {
      if (!activeRoot) {
        document.documentElement.classList.add('fc-custom-cursor-active');
        activeRoot = true;
      }
      targetX = ev.clientX;
      targetY = ev.clientY;

      if (!hasPos) {
        curX = targetX;
        curY = targetY;
        lastMoveX = targetX;
        lastMoveY = targetY;
        hasPos = true;
      } else {
        const dx = targetX - lastMoveX;
        const dy = targetY - lastMoveY;
        if (Math.hypot(dx, dy) > 2.5) {
          targetAngle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
          lastMoveX = targetX;
          lastMoveY = targetY;
        }
      }

      const tgt = ev.target instanceof Element ? ev.target : null;
      hiddenByContext = Boolean(tgt && tgt.closest(NATIVE_TEXT_SEL));
      if (hiddenByContext) {
        cursor.classList.remove('is-visible', 'is-pointer');
        document.documentElement.classList.remove('fc-custom-cursor-active');
        activeRoot = false;
      } else {
        cursor.classList.add('is-visible');
        cursor.classList.toggle('is-pointer', Boolean(tgt && tgt.closest(INTERACTIVE_SEL)));
      }
      schedule();
    };

    const onMouseDown = () => {
      if (!hiddenByContext) cursor.classList.add('is-pressed');
    };
    const onMouseUp = () => cursor.classList.remove('is-pressed');
    const onHide = () => cursor.classList.remove('is-visible', 'is-pressed');

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mousedown', onMouseDown, { passive: true });
    document.addEventListener('mouseup', onMouseUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onHide);
    window.addEventListener('blur', onHide);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.documentElement.removeEventListener('mouseleave', onHide);
      window.removeEventListener('blur', onHide);
      document.documentElement.classList.remove('fc-custom-cursor-active');
      cursor.remove();
    };
  }, []);

  return null;
};

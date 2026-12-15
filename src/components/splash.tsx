"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 初次打开时的启动动画（每个页面加载只播一次，站内跳转不会重播）：
 * 1. 图标在屏幕中央从下往上出现；
 * 2. 图标向上、向左移动一些并变小；
 * 3. 同时「TEEN PLAN」从图标右侧向右滑出，组成居中的品牌标识；
 * 4. 最后整层淡出，露出页面。
 * 动画用 Web Animations API 驱动，尺寸按窗口自适应；系统开启「减少动画」时直接跳过。
 */
export function Splash() {
  const [done, setDone] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    const icon = iconRef.current;
    const text = textRef.current;
    if (!overlay || !icon || !text) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const reducedTimer = window.setTimeout(() => setDone(true), 0);
      return () => window.clearTimeout(reducedTimer);
    }

    let cancelled = false;
    const finish = () => {
      if (cancelled || finishedRef.current) return;
      finishedRef.current = true;
      setDone(true);
    };

    const play = () => {
      if (cancelled) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 640;

      const startSize = mobile ? 84 : 96;
      const endSize = mobile ? 58 : 72;
      const fontPx = mobile ? 24 : 32;
      const gap = mobile ? 10 : 14;

      icon.style.width = `${startSize}px`;
      icon.style.height = `${startSize}px`;
      icon.style.borderRadius = `${Math.round(startSize * 0.22)}px`;
      icon.style.fontSize = `${Math.round(startSize * 0.36)}px`;

      text.style.fontSize = `${fontPx}px`;
      const textW = text.offsetWidth;
      const textH = text.offsetHeight;
      const totalW = endSize + gap + textW;
      const offsetY = mobile ? 8 : 14;
      const endIconCx = vw / 2 - totalW / 2 + endSize / 2;
      const endIconCy = vh / 2 - offsetY;
      const endTextLeft = vw / 2 - totalW / 2 + endSize + gap;
      const endTextTop = vh / 2 - offsetY - textH / 2;

      text.style.left = `${endTextLeft}px`;
      text.style.top = `${endTextTop}px`;
      text.style.transform = "none";

      const dx = endIconCx - vw / 2;
      const dy = endIconCy - vh / 2;
      const endScale = endSize / startSize;
      const textShift = Math.min(28, Math.round(textW * 0.18));

      const iconAnim = icon.animate(
        [
          {
            transform: "translate(-50%, calc(-50% + 44px)) scale(0.78)",
            opacity: 0,
            offset: 0,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1, offset: 0.28, easing: "linear" },
          {
            transform: "translate(-50%, -50%) scale(1)",
            opacity: 1,
            offset: 0.36,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${endScale})`,
            opacity: 1,
            offset: 0.8,
            easing: "linear",
          },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${endScale})`,
            opacity: 1,
            offset: 1,
          },
        ],
        { duration: 1800, easing: "linear", fill: "both" },
      );

      const textAnim = text.animate(
        [
          { opacity: 0, transform: `translateX(-${textShift}px)`, offset: 0 },
          {
            opacity: 0,
            transform: `translateX(-${textShift}px)`,
            offset: 0.56,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
          { opacity: 1, transform: "translateX(0)", offset: 0.86, easing: "linear" },
          { opacity: 1, transform: "translateX(0)", offset: 1 },
        ],
        { duration: 1800, easing: "linear", fill: "both" },
      );

      const fade = overlay.animate(
        [
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 0.88 },
          { opacity: 0, offset: 1 },
        ],
        { duration: 2200, easing: "ease-in-out", fill: "forwards" },
      );

      Promise.all([
        iconAnim.finished.catch(() => {}),
        textAnim.finished.catch(() => {}),
        fade.finished.catch(() => {}),
      ]).then(finish);
      // 兜底：动画被系统暂停时也能结束
      window.setTimeout(finish, 2800);
    };

    // 等字体就绪再量文字宽度，避免宽度测量偏小导致组合不居中
    let timeout = 0;
    if (document.fonts && document.fonts.status !== "loaded") {
      timeout = window.setTimeout(play, 300);
      document.fonts.ready
        .then(() => {
          window.clearTimeout(timeout);
          play();
        })
        .catch(() => {
          window.clearTimeout(timeout);
          play();
        });
    } else {
      play();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  if (done) return null;

  return (
    <div ref={overlayRef} data-splash="1" aria-hidden="true" className="splash-overlay">
      <div ref={iconRef} className="splash-icon">
        ◆
      </div>
      <span ref={textRef} className="splash-text">
        TEEN PLAN
      </span>
    </div>
  );
}

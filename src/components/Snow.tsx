"use client";
import { useEffect, useRef } from "react";

// Project a moving volume of snow onto the banner, with a pointer-controlled camera.
export default function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      parent = canvas.parentElement!,
      ctx = canvas.getContext("2d")!;
    const flakes = Array.from({ length: 220 }, () => ({
      x: Math.random() * 3 - 1.5,
      y: Math.random() * 2 - 1,
      z: Math.random() * 1.8 + 0.18,
      s: Math.random() * 0.04 + 0.025,
    }));
    let frame = 0,
      last = performance.now(),
      camera = 0,
      target = 0,
      elapsed = 0;
    function aim(e: PointerEvent) {
      target = (e.clientX / innerWidth - 0.5) * 0.075;
    }
    function resize() {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }
    function draw(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;
      camera += (target - camera) * dt * 4;
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      for (const p of flakes) {
        p.z -= dt * (elapsed < 1.4 ? 0.29 : 0.028);
        if (p.z < 0.18) p.z += 1.8;
        p.y += dt * p.s;
        if (p.y > 1) p.y -= 2;
        const x =
            w *
            (0.5 + (p.x - camera + 0.025 * Math.sin(elapsed + p.y * 20)) / p.z),
          y = h * (0.5 + p.y / p.z);
        if (x < 0 || x > w || y < 0 || y > h) continue;
        ctx.fillStyle = "rgba(231,246,255," + Math.min(0.7, p.z * 0.65) + ")";
        ctx.beginPath();
        ctx.arc(x, y, 1.28 / p.z, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(parent);
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    observer.observe(parent);
    parent.addEventListener("pointermove", aim);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      parent.removeEventListener("pointermove", aim);
    };
  }, []);
  return <canvas ref={ref} aria-hidden />;
}

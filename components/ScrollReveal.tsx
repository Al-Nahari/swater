'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * كشف تدريجي خفيف عند التمرير — بديل IntersectionObserver لمكتبة حركة كاملة.
 * المحتوى يبقى ظاهرًا في HTML (لا يعتمد على JavaScript للقراءة أو الفهرسة)،
 * ولا يُخفى إلا العنصر الذي يبدأ أسفل الشاشة فعلًا، فلا يتأثر LCP.
 */
export default function ScrollReveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // العناصر الظاهرة في الشاشة الأولى أو القريبة منها تُترك كما هي.
    if (element.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    element.classList.add('reveal-pending');

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.style.transitionDelay = `${delay}s`;
        element.classList.remove('reveal-pending');
        element.classList.add('reveal-visible');
        observer.disconnect();
      },
      { rootMargin: '0px 0px -80px 0px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

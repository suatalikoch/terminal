import React, { useEffect, useRef, useState } from 'react';

interface AnimateInViewProps {
  children: React.ReactNode;
  className?: string;
  minHeightClass?: string;
}

/**
 * Defers mounting children until the container enters the viewport so
 * below-the-fold charts and progress bars play their entrance animations on scroll.
 */
export const AnimateInView: React.FC<AnimateInViewProps> = ({
  children,
  className = '',
  minHeightClass = 'min-h-[160px]'
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -20px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} className={`${!visible ? minHeightClass : ''} ${className}`.trim()}>
      {visible ? children : null}
    </div>
  );
};

import React from 'react';
import { Rectangle } from 'recharts';

interface RoundedBarCursorProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  isDark?: boolean;
}

export const RoundedBarCursor: React.FC<RoundedBarCursorProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  isDark = false
}) => {
  if (width <= 0 || height <= 0) return null;
  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      radius={[10, 10, 0, 0]}
      fill={isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.045)'}
      stroke="none"
    />
  );
};

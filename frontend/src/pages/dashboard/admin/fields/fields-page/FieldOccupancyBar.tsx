import React from 'react';
import { getFieldCapacityInfo, getOccupancyPalette } from './helpers';

interface FieldOccupancyBarProps {
  animalCount: number;
  capacity: string;
  area?: string;
}

export const FieldOccupancyBar: React.FC<FieldOccupancyBarProps> = ({
  animalCount,
  capacity,
  area,
}) => {
  const { effectiveCapacity, isEstimated, pct, barWidth } =
    getFieldCapacityInfo(animalCount, capacity, area);

  const displayPct = effectiveCapacity
    ? `${pct}%${isEstimated ? ' (Est.)' : ''}`
    : animalCount > 0
      ? 'N/A'
      : '0%';
  const palette = getOccupancyPalette(
    pct,
    effectiveCapacity !== null && effectiveCapacity > 0,
    animalCount,
  );

  return (
    <div className="w-full space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-medium">
          {animalCount} / {effectiveCapacity || '∞'}
        </span>
        <span className={`font-semibold ${palette.text}`}>{displayPct}</span>
      </div>
      <div
        className={`w-full ${palette.track} rounded-full h-2 overflow-hidden ring-1 ring-black/5`}
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r ${palette.bar} transition-all duration-500`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
    </div>
  );
};

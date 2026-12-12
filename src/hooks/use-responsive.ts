import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isNarrow: boolean;
  isCompact: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  cardPadding: number;
  sectionGap: number;
  maxContentWidth: number;
}

export function useResponsive(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isNarrow = width < 350;
    const isCompact = width < 380;
    const isTablet = width >= 640;

    return {
      width,
      height,
      isNarrow,
      isCompact,
      isTablet,
      horizontalPadding: isCompact ? 12 : isTablet ? 20 : 14,
      cardPadding: isCompact ? 14 : isTablet ? 20 : 16,
      sectionGap: isCompact ? 12 : 16,
      maxContentWidth: width,
    };
  }, [width, height]);
}

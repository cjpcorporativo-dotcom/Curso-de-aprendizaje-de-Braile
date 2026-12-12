import { useWindowDimensions } from 'react-native';

import { BREAKPOINT_WIDE } from '@/theme/theme';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return { width, height, isWide: width >= BREAKPOINT_WIDE, isXL: width >= 1200 };
}

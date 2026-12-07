import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export const AmbientBackground = memo(function AmbientBackground() {
  const theme = useTheme();

  return (
    <View
      pointerEvents="none"
      collapsable={false}
      style={[StyleSheet.absoluteFill, styles.backdrop]}>
      <View style={[styles.orbTopRight, { backgroundColor: theme.ambientTop }]} />
      <View style={[styles.orbMidLeft, { backgroundColor: theme.ambientBottom }]} />
      <View style={[styles.orbBottomRight, { backgroundColor: theme.ambientAccent }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    zIndex: 0,
    overflow: 'hidden',
  },
  orbTopRight: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  orbMidLeft: {
    position: 'absolute',
    top: 260,
    left: -130,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  orbBottomRight: {
    position: 'absolute',
    bottom: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
});

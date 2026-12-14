import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

export default function StatusBadge({ label, variant = 'primary' }) {
  const palette = {
    primary: { bg: COLORS.primaryLight, text: COLORS.primary },
    accent: { bg: COLORS.accentLight, text: COLORS.accent },
    success: { bg: COLORS.successLight, text: COLORS.success },
    warning: { bg: COLORS.warningLight, text: COLORS.warning },
    danger: { bg: COLORS.dangerLight, text: COLORS.danger },
    dark: { bg: COLORS.darkLight, text: COLORS.dark },
  }[variant] || { bg: COLORS.primaryLight, text: COLORS.primary };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});

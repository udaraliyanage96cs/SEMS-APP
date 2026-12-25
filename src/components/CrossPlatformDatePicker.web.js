import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';

function toYmd(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return '';
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CrossPlatformDatePicker({ value, onChange, onDone }) {
  const ymd = toYmd(value);

  return (
    <View style={styles.pickerWrap}>
      <Text style={styles.pickerHint}>Select Date</Text>
      <View style={styles.row}>
        <input
          type="date"
          value={ymd}
          onChange={(e) => {
            const val = e.target.value;
            if (val) {
              const parsed = new Date(`${val}T00:00:00`);
              if (!Number.isNaN(parsed.getTime())) {
                onChange?.({ type: 'set' }, parsed);
              }
            }
          }}
          style={{
            flex: 1,
            padding: '10px 12px',
            borderRadius: 10,
            border: `1px solid ${COLORS.border}`,
            backgroundColor: COLORS.white,
            color: COLORS.text,
            fontSize: 14,
            minHeight: 40,
            boxSizing: 'border-box',
          }}
        />
        <TouchableOpacity style={styles.pickerDoneBtn} onPress={onDone}>
          <Text style={styles.pickerDoneText}>Done</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pickerWrap: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pickerHint: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickerDoneBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
  },
  pickerDoneText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
});

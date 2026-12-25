import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS } from '../theme/colors';

export default function CrossPlatformDatePicker({ value, onChange, onDone }) {
  return (
    <View style={styles.pickerWrap}>
      <DateTimePicker
        value={value}
        mode="date"
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        onChange={onChange}
      />
      {Platform.OS === 'ios' && (
        <TouchableOpacity style={styles.pickerDoneBtn} onPress={onDone}>
          <Text style={styles.pickerDoneText}>Done</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pickerWrap: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 8,
    marginBottom: 14,
  },
  pickerDoneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  pickerDoneText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
});

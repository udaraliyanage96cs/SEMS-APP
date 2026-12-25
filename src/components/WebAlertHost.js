import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../theme/colors';

let showWebAlertFn = null;

if (Platform.OS === 'web') {
  Alert.alert = (title, message, buttons) => {
    const resolvedButtons =
      Array.isArray(buttons) && buttons.length > 0
        ? buttons
        : [{ text: 'OK' }];

    if (showWebAlertFn) {
      showWebAlertFn({
        title: title ? String(title) : '',
        message: message ? String(message) : '',
        buttons: resolvedButtons,
      });
      return;
    }

    // Fallback before host mounts
    if (typeof window !== 'undefined') {
      const text = [title, message].filter(Boolean).join('\n\n');
      if (resolvedButtons.length > 1) {
        const confirmed = window.confirm(text);
        const match = resolvedButtons.find((b) =>
          confirmed ? b.style !== 'cancel' : b.style === 'cancel'
        );
        match?.onPress?.();
      } else {
        window.alert(text);
        resolvedButtons[0]?.onPress?.();
      }
    }
  };
}

export default function WebAlertHost() {
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    showWebAlertFn = (item) => {
      setQueue((prev) => [...prev, item]);
    };
    return () => {
      showWebAlertFn = null;
    };
  }, []);

  if (Platform.OS !== 'web' || queue.length === 0) {
    return null;
  }

  const current = queue[0];
  const handlePress = (btn) => {
    setQueue((prev) => prev.slice(1));
    if (typeof btn?.onPress === 'function') {
      btn.onPress();
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setQueue((prev) => prev.slice(1))}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {!!current.title && <Text style={styles.title}>{current.title}</Text>}
          {!!current.message && <Text style={styles.message}>{current.message}</Text>}
          <View style={styles.actions}>
            {current.buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              return (
                <TouchableOpacity
                  key={`${btn.text || idx}-${idx}`}
                  style={[
                    styles.btn,
                    isCancel && styles.cancelBtn,
                    isDestructive && styles.destructiveBtn,
                    !isCancel && !isDestructive && styles.primaryBtn,
                  ]}
                  onPress={() => handlePress(btn)}
                >
                  <Text
                    style={[
                      styles.btnText,
                      isCancel && styles.cancelText,
                      !isCancel && styles.whiteText,
                    ]}
                  >
                    {btn.text || 'OK'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: 18,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  btn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 76,
    alignItems: 'center',
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
  },
  destructiveBtn: {
    backgroundColor: COLORS.danger,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelText: {
    color: COLORS.textSecondary,
  },
  whiteText: {
    color: COLORS.white,
  },
});

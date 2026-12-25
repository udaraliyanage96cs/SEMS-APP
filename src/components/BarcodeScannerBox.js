import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

export default function BarcodeScannerBox({ scanned, onBarcodeScanned, onRescan }) {
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission) {
    return <ActivityIndicator color={COLORS.primary} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.permBox}>
        <Text style={styles.permText}>Camera permission is required to scan barcodes.</Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Grant Camera Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.cameraWrap}>
      <CameraView
        style={styles.camera}
        facing="back"
        onBarcodeScanned={scanned ? undefined : onBarcodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: ['code128', 'code39', 'ean13', 'ean8', 'qr'],
        }}
      />
      {scanned && (
        <TouchableOpacity style={styles.rescanBtn} onPress={onRescan}>
          <Ionicons name="refresh" size={18} color={COLORS.white} />
          <Text style={styles.rescanText}>Scan Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  permBox: { alignItems: 'center', paddingVertical: 20 },
  permText: { color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12 },
  permBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  permBtnText: { color: COLORS.white, fontWeight: '700' },
  cameraWrap: {
    height: 240,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: { flex: 1 },
  rescanBtn: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  rescanText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
});

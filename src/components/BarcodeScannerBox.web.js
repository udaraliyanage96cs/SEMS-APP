import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.QR_CODE,
];

export default function BarcodeScannerBox({ scanned, onBarcodeScanned, onRescan }) {
  const reactId = useId();
  const containerId = `smes-barcode-scanner-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef(null);
  const scannedRef = useRef(scanned);
  const onScannedRef = useRef(onBarcodeScanned);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    scannedRef.current = scanned;
  }, [scanned]);

  useEffect(() => {
    onScannedRef.current = onBarcodeScanned;
  }, [onBarcodeScanned]);

  const stopScanner = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop errors if already stopped
      }
      try {
        await instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    setCameraActive(false);
  };

  const startScanner = async () => {
    setErrorMsg('');
    if (
      typeof window === 'undefined' ||
      !navigator?.mediaDevices?.getUserMedia
    ) {
      setErrorMsg(
        'Camera access requires HTTPS in Safari. You can still enter the Employee ID manually below.'
      );
      return;
    }

    setStarting(true);
    try {
      await stopScanner();
      const html5QrCode = new Html5Qrcode(containerId, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 140 },
          aspectRatio: 1.333,
        },
        (decodedText) => {
          if (scannedRef.current) return;
          scannedRef.current = true;
          onScannedRef.current?.({ data: decodedText });
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      await stopScanner();
      setErrorMsg(
        err?.message ||
          'Unable to start camera. Please allow camera permission in Safari settings or enter the code manually.'
      );
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    startScanner();
    return () => {
      stopScanner();
    };
  }, []);

  return (
    <View style={styles.cameraWrap}>
      <div
        id={containerId}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#000',
          overflow: 'hidden',
        }}
      />

      {starting && (
        <View style={styles.overlayCenter}>
          <ActivityIndicator color={COLORS.white} />
          <Text style={styles.overlayText}>Starting camera...</Text>
        </View>
      )}

      {!starting && !!errorMsg && (
        <View style={styles.overlayCenter}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity style={styles.permBtn} onPress={startScanner}>
            <Text style={styles.permBtnText}>Retry Camera</Text>
          </TouchableOpacity>
        </View>
      )}

      {cameraActive && scanned && (
        <TouchableOpacity style={styles.rescanBtn} onPress={onRescan}>
          <Ionicons name="refresh" size={18} color={COLORS.white} />
          <Text style={styles.rescanText}>Scan Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cameraWrap: {
    height: 240,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  overlayCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  overlayText: {
    color: COLORS.white,
    fontSize: 13,
    marginTop: 8,
  },
  errorText: {
    color: COLORS.white,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 19,
  },
  permBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  permBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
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
    zIndex: 10,
  },
  rescanText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
});

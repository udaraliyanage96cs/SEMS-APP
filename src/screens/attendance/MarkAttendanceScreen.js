import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import hrApiClient from '../../services/hrApiClient';
import { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import { COLORS } from '../../theme/colors';

export default function MarkAttendanceScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [employee, setEmployee] = useState(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const lookupEmployee = async (rawCode) => {
    const code = String(rawCode || '').trim();
    if (!code) return;

    setCodeInput(code);
    setLookingUp(true);
    try {
      const res = await hrApiClient.get(`/attendance/employee/${encodeURIComponent(code)}`);
      setEmployee(res.data?.data || null);
    } catch (err) {
      setEmployee(null);
      Alert.alert('Not Found', extractApiError(err, 'Employee not found.'));
    } finally {
      setLookingUp(false);
    }
  };

  const handleBarcodeScanned = ({ data }) => {
    if (scanned) return;
    setScanned(true);
    lookupEmployee(data);
  };

  const handleMark = async (type) => {
    if (!employee) {
      Alert.alert('Validation', 'Please scan or look up an employee first.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await hrApiClient.post('/attendance', {
        employee_id: String(employee.id),
        type,
      });
      Alert.alert('Success', res.data?.message || 'Attendance recorded successfully.', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to record attendance.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Scan Employee Barcode</Text>

        {!permission ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : !permission.granted ? (
          <View style={styles.permBox}>
            <Text style={styles.permText}>Camera permission is required to scan barcodes.</Text>
            <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
              <Text style={styles.permBtnText}>Grant Camera Permission</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={styles.camera}
              facing="back"
              onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
              barcodeScannerSettings={{
                barcodeTypes: ['code128', 'code39', 'ean13', 'ean8', 'qr'],
              }}
            />
            {scanned && (
              <TouchableOpacity
                style={styles.rescanBtn}
                onPress={() => {
                  setScanned(false);
                  setEmployee(null);
                  setCodeInput('');
                }}
              >
                <Ionicons name="refresh" size={18} color={COLORS.white} />
                <Text style={styles.rescanText}>Scan Again</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <Text style={styles.label}>Or Enter Employee ID / Code Manually</Text>
        <View style={styles.manualRow}>
          <TextInput
            style={styles.input}
            placeholder="Employee ID or Code"
            placeholderTextColor={COLORS.textMuted}
            value={codeInput}
            onChangeText={setCodeInput}
          />
          <TouchableOpacity
            style={styles.lookupBtn}
            onPress={() => lookupEmployee(codeInput)}
            disabled={lookingUp}
          >
            <Text style={styles.lookupText}>{lookingUp ? '...' : 'Find'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {employee && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.empName}>{employee.full_name}</Text>
            <StatusBadge
              label={String(employee.employee_status || '').toUpperCase()}
              variant={employee.employee_status === 'active' ? 'success' : 'danger'}
            />
          </View>
          <Text style={styles.meta}>Employee Code: {employee.employee_id_no || employee.id}</Text>
          <Text style={styles.meta}>
            Clocked IN Today: {employee.clocked_in_today ? 'Yes' : 'No'}
          </Text>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.markBtn, { backgroundColor: COLORS.success }, submitting && { opacity: 0.7 }]}
              onPress={() => handleMark('in')}
              disabled={submitting}
            >
              <Ionicons name="log-in-outline" size={20} color={COLORS.white} />
              <Text style={styles.markBtnText}>Clock IN</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.markBtn, { backgroundColor: COLORS.danger }, submitting && { opacity: 0.7 }]}
              onPress={() => handleMark('out')}
              disabled={submitting}
            >
              <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
              <Text style={styles.markBtnText}>Clock OUT</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginBottom: 12 },
  permBox: { alignItems: 'center', paddingVertical: 20 },
  permText: { color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12 },
  permBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  permBtnText: { color: COLORS.white, fontWeight: '700' },
  cameraWrap: { height: 240, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000', position: 'relative' },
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
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginTop: 14, marginBottom: 6 },
  manualRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
  lookupBtn: {
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  lookupText: { color: COLORS.white, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  empName: { fontSize: 17, fontWeight: '700', color: COLORS.primary, flex: 1 },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  markBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
  },
  markBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },
});

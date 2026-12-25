import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import { useAuth } from '../../context/AuthContext';
import apiClient, { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney, getWorkDoneStatusMeta, stripHtml } from '../../utils/formatters';

export default function WorkDoneDetailScreen({ route, navigation }) {
  const { workDoneId } = route.params;
  const { user, hasPermission } = useAuth();
  const [wd, setWd] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/work-dones/${workDoneId}`);
      setWd(res.data?.data);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load work done details.'));
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [workDoneId, navigation]);

  useFocusEffect(
    useCallback(() => {
      fetchDetail();
    }, [fetchDetail])
  );

  const handleUploadSignedPdf = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (picked.canceled || !picked.assets?.length) return;
      const file = picked.assets[0];

      const formData = new FormData();
      if (Platform.OS === 'web') {
        if (file.file) {
          formData.append('signedpdf', file.file, file.name || 'signed.pdf');
        } else {
          const response = await fetch(file.uri);
          const blob = await response.blob();
          formData.append('signedpdf', blob, file.name || 'signed.pdf');
        }
      } else {
        formData.append('signedpdf', {
          uri: file.uri,
          name: file.name || 'signed.pdf',
          type: file.mimeType || 'application/pdf',
        });
      }

      setUploading(true);
      await apiClient.post(
        `/work-dones/${wd.id}/upload-pdf`,
        formData,
        Platform.OS === 'web'
          ? { headers: { 'Content-Type': undefined } }
          : { headers: { 'Content-Type': 'multipart/form-data' } }
      );
      Alert.alert('Success', 'Signed PDF uploaded successfully.');
      await fetchDetail();
    } catch (err) {
      Alert.alert('Upload Failed', extractApiError(err, 'Failed to upload signed PDF.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Work Done', `Delete ${wd.workDoneNo}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/work-dones/${wd.id}`);
            navigation.goBack();
          } catch (err) {
            Alert.alert('Error', extractApiError(err, 'Failed to delete work done.'));
          }
        },
      },
    ]);
  };

  if (loading || !wd) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const statusMeta = getWorkDoneStatusMeta(wd.status);
  const canEdit =
    (hasPermission('update_work_done_management') || wd.created_by === user?.id) &&
    Number(wd.status) === 0;
  const canDelete = hasPermission('delete_work_done_management') || wd.created_by === user?.id;
  const canUpload = hasPermission('upload_work_done_management') || wd.created_by === user?.id;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.docNo}>{wd.workDoneNo}</Text>
          <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
        </View>
        <Text style={styles.meta}>Quotation: {wd.quotation?.quotationNo || 'N/A'}</Text>
        <Text style={styles.meta}>Job: {wd.quotation?.job?.jobNo || 'N/A'}</Text>
        <Text style={styles.meta}>Client: {wd.quotation?.job?.client?.name || 'N/A'}</Text>
        <Text style={styles.meta}>Currency: {wd.currancy}</Text>
        <Text style={styles.meta}>Date: {formatDate(wd.created_at)}</Text>

        <View style={styles.actions}>
          {!!wd.pdf_url && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.primary }]}
              onPress={() => Linking.openURL(wd.pdf_url)}
            >
              <Text style={styles.btnText}>View PDF</Text>
            </TouchableOpacity>
          )}
          {!!wd.signed_pdf_url && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.success }]}
              onPress={() => Linking.openURL(wd.signed_pdf_url)}
            >
              <Text style={styles.btnText}>Signed PDF</Text>
            </TouchableOpacity>
          )}
          {canUpload && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.dark }]}
              onPress={handleUploadSignedPdf}
              disabled={uploading}
            >
              <Text style={styles.btnText}>{uploading ? 'Uploading...' : 'Upload Signed PDF'}</Text>
            </TouchableOpacity>
          )}
          {canEdit && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.accent }]}
              onPress={() => navigation.navigate('WorkDoneForm', { mode: 'edit', workDone: wd })}
            >
              <Text style={styles.btnText}>Edit</Text>
            </TouchableOpacity>
          )}
          {canDelete && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.danger }]}
              onPress={handleDelete}
            >
              <Text style={styles.btnText}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Work Done Items ({wd.items?.length || 0})</Text>
        {(wd.items || []).map((item, idx) => (
          <View key={item.id || idx} style={styles.itemBox}>
            <Text style={styles.itemTitle}>Item #{idx + 1}</Text>
            <Text style={styles.itemDesc}>{stripHtml(item.description)}</Text>
            <Text style={styles.amount}>
              {formatMoney(
                wd.currancy === 'USD' ? item.amountUSD : item.amountLKR,
                wd.currancy || 'LKR'
              )}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  docNo: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  btn: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 8 },
  btnText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginBottom: 10 },
  itemBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: COLORS.background,
  },
  itemTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  itemDesc: { fontSize: 13, color: COLORS.text, marginTop: 4 },
  amount: { fontSize: 13, fontWeight: '700', color: COLORS.success, marginTop: 8 },
});

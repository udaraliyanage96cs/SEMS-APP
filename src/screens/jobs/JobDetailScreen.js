import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import apiClient, { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney, getJobStatusMeta, stripHtml } from '../../utils/formatters';

export default function JobDetailScreen({ route, navigation }) {
  const { jobId } = route.params;
  const { user, hasPermission } = useAuth();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);

  const [voidModal, setVoidModal] = useState(false);
  const [voidType, setVoidType] = useState('client');
  const [voidRemark, setVoidRemark] = useState('');

  const [unvoidModal, setUnvoidModal] = useState(false);
  const [unvoidRemark, setUnvoidRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchJob = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/jobs/${jobId}`);
      setJob(res.data?.data);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load job details.'));
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [jobId, navigation]);

  useFocusEffect(
    useCallback(() => {
      fetchJob();
    }, [fetchJob])
  );

  const canEdit =
    job &&
    (hasPermission('update_job_management') || job.created_by === user?.id) &&
    (Number(job.status) === 0 || Number(job.status) === 4);

  const canDelete = job && (hasPermission('delete_job_management') || job.created_by === user?.id);

  const handleDelete = () => {
    Alert.alert('Delete Job', `Delete ${job.jobNo}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/jobs/${job.id}`);
            navigation.goBack();
          } catch (err) {
            Alert.alert('Error', extractApiError(err, 'Failed to delete job.'));
          }
        },
      },
    ]);
  };

  const handleVoid = async () => {
    if (!voidRemark.trim()) {
      Alert.alert('Validation', 'Void remark is required.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(`/jobs/${job.id}/void`, {
        void_type: voidType,
        void_remark: voidRemark.trim(),
      });
      setVoidModal(false);
      setVoidRemark('');
      await fetchJob();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to void job.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnvoid = async () => {
    if (!unvoidRemark.trim()) {
      Alert.alert('Validation', 'Unvoid remark is required.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(`/jobs/${job.id}/unvoid`, {
        unvoid_remark: unvoidRemark.trim(),
      });
      setUnvoidModal(false);
      setUnvoidRemark('');
      await fetchJob();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to unvoid job.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !job) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const statusMeta = getJobStatusMeta(job.status);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.jobNo}>{job.jobNo}</Text>
          <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
        </View>
        {Number(job.status) === 4 && job.void_type && (
          <Text style={styles.voidType}>
            {job.void_type === 'client' ? 'Void by Client' : 'Void by Sandadiya'}
          </Text>
        )}
        <Text style={styles.meta}>Date: {formatDate(job.date || job.created_at)}</Text>
        <Text style={styles.meta}>Client: {job.client?.name || 'N/A'}</Text>
        <Text style={styles.meta}>Vessel: {job.vessel?.vessel_name || 'N/A'}</Text>

        <View style={styles.actions}>
          {canEdit && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.accent }]}
              onPress={() => navigation.navigate('JobForm', { mode: 'edit', job })}
            >
              <Text style={styles.btnText}>Edit</Text>
            </TouchableOpacity>
          )}
          {canEdit && Number(job.status) === 0 && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.dark }]}
              onPress={() => setVoidModal(true)}
            >
              <Text style={styles.btnText}>Mark Void</Text>
            </TouchableOpacity>
          )}
          {canEdit && Number(job.status) === 4 && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.warning }]}
              onPress={() => setUnvoidModal(true)}
            >
              <Text style={styles.btnText}>Unvoid</Text>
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
        <Text style={styles.sectionTitle}>Job Items ({job.items?.length || 0})</Text>
        {(job.items || []).map((item, idx) => (
          <View key={item.id || idx} style={styles.itemBox}>
            <Text style={styles.itemTitle}>#{idx + 1} {item.title}</Text>
            {!!item.description && (
              <Text style={styles.itemDesc}>{stripHtml(item.description)}</Text>
            )}
            <View style={styles.amountRow}>
              <Text style={styles.amountText}>LKR: {formatMoney(item.amountLKR, 'LKR')}</Text>
              <Text style={styles.amountText}>USD: {formatMoney(item.amountUSD, 'USD')}</Text>
            </View>
          </View>
        ))}
      </View>

      {(job.void_histories || []).length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Void / Unvoid History</Text>
          {job.void_histories.map((h) => (
            <View key={h.id} style={styles.historyRow}>
              <View style={styles.rowBetween}>
                <StatusBadge
                  label={h.action === 'void' ? 'VOID' : 'UNVOID'}
                  variant={h.action === 'void' ? 'dark' : 'warning'}
                />
                <Text style={styles.dateSmall}>{formatDate(h.created_at)}</Text>
              </View>
              {!!h.void_type && (
                <Text style={styles.metaSmall}>
                  {h.void_type === 'client' ? 'Void by Client' : 'Void by Sandadiya'}
                </Text>
              )}
              <Text style={styles.remarkText}>{h.remark}</Text>
              <Text style={styles.dateSmall}>By: {h.user?.name || 'N/A'}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Void Modal */}
      <Modal visible={voidModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Mark Job as Void</Text>
            <Text style={styles.label}>Void By</Text>
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[styles.pill, voidType === 'client' && styles.pillActive]}
                onPress={() => setVoidType('client')}
              >
                <Text style={[styles.pillText, voidType === 'client' && styles.pillTextActive]}>
                  Void by Client
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, voidType === 'sandadiya' && styles.pillActive]}
                onPress={() => setVoidType('sandadiya')}
              >
                <Text style={[styles.pillText, voidType === 'sandadiya' && styles.pillTextActive]}>
                  Void by Sandadiya
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.label}>Remark *</Text>
            <TextInput
              style={styles.textarea}
              multiline
              numberOfLines={3}
              value={voidRemark}
              onChangeText={setVoidRemark}
              placeholder="Enter void remark..."
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setVoidModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleVoid} disabled={submitting}>
                <Text style={styles.btnText}>{submitting ? 'Saving...' : 'Confirm Void'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unvoid Modal */}
      <Modal visible={unvoidModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Unvoid Job</Text>
            <Text style={styles.label}>Unvoid Remark *</Text>
            <TextInput
              style={styles.textarea}
              multiline
              numberOfLines={3}
              value={unvoidRemark}
              onChangeText={setUnvoidRemark}
              placeholder="Enter unvoid remark..."
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setUnvoidModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: COLORS.warning }]}
                onPress={handleUnvoid}
                disabled={submitting}
              >
                <Text style={styles.btnText}>{submitting ? 'Saving...' : 'Confirm Unvoid'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  jobNo: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  voidType: { fontSize: 13, fontWeight: '700', color: COLORS.danger, marginTop: 4 },
  meta: { fontSize: 14, color: COLORS.textSecondary, marginTop: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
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
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  itemDesc: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  amountText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  historyRow: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
    paddingVertical: 10,
  },
  dateSmall: { fontSize: 12, color: COLORS.textMuted },
  metaSmall: { fontSize: 12, color: COLORS.danger, fontWeight: '600', marginTop: 4 },
  remarkText: { fontSize: 13, color: COLORS.text, marginTop: 4 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.primary, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  pillRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  pill: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  pillTextActive: { color: COLORS.white },
  textarea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    minHeight: 80,
    textAlignVertical: 'top',
    backgroundColor: COLORS.background,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.background },
  cancelText: { color: COLORS.textSecondary, fontWeight: '600' },
  confirmBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.primary },
});

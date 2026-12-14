import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import { formatDate, formatMoney, getPoPaymentMeta, getPoStatusMeta, stripHtml } from '../../utils/formatters';

export default function PurchaseOrderDetailScreen({ route, navigation }) {
  const { poId } = route.params;
  const { user, hasPermission } = useAuth();
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);

  const [statusModal, setStatusModal] = useState(false);
  const [approvalStatus, setApprovalStatus] = useState(1);
  const [approvedDate, setApprovedDate] = useState(new Date().toISOString().slice(0, 10));

  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState(1);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/purchase-orders/${poId}`);
      setPo(res.data?.data);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load purchase order.'));
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [poId, navigation]);

  useFocusEffect(
    useCallback(() => {
      fetchDetail();
    }, [fetchDetail])
  );

  const handleUpdateStatus = async () => {
    setSubmitting(true);
    try {
      await apiClient.post(`/purchase-orders/${po.id}/status`, {
        approval_status: approvalStatus,
        approved_date: approvedDate.trim(),
      });
      setStatusModal(false);
      await fetchDetail();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to update approval status.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePayment = async () => {
    setSubmitting(true);
    try {
      await apiClient.post(`/purchase-orders/${po.id}/payment`, {
        payment_status: paymentStatus,
        payment_updated_date: paymentDate.trim(),
      });
      setPaymentModal(false);
      await fetchDetail();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to update payment status.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Purchase Order', `Delete ${po.purchaseOrderNo}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/purchase-orders/${po.id}`);
            navigation.goBack();
          } catch (err) {
            Alert.alert('Error', extractApiError(err, 'Failed to delete purchase order.'));
          }
        },
      },
    ]);
  };

  if (loading || !po) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const statusMeta = getPoStatusMeta(po.status);
  const payMeta = getPoPaymentMeta(po.payment_status);
  const canEdit = hasPermission('update_purchase_order_management') || po.created_by === user?.id;
  const canDelete = hasPermission('delete_purchase_order_management') || po.created_by === user?.id;
  const canPayment = hasPermission('payment_purchase_order_management') || po.created_by === user?.id;
  const total = (po.items || []).reduce(
    (sum, it) => sum + Number(it.unitPriceLKR || 0) * Number(it.unit || 0),
    0
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.docNo}>{po.purchaseOrderNo}</Text>
          <View style={styles.badges}>
            <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
            <StatusBadge label={payMeta.label} variant={payMeta.variant} />
          </View>
        </View>
        <Text style={styles.meta}>Date: {formatDate(po.date || po.created_at)}</Text>
        <Text style={styles.meta}>Site: {po.site?.name || 'N/A'}</Text>
        <Text style={styles.meta}>Job: {po.job?.jobNo || 'N/A'}</Text>
        <Text style={styles.total}>Total: {formatMoney(total, po.currancy || 'LKR')}</Text>

        <View style={styles.actions}>
          {!!po.pdf_url && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.primary }]}
              onPress={() => Linking.openURL(po.pdf_url)}
            >
              <Text style={styles.btnText}>View PDF</Text>
            </TouchableOpacity>
          )}
          {canEdit && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.accent }]}
              onPress={() => navigation.navigate('PurchaseOrderForm', { mode: 'edit', po })}
            >
              <Text style={styles.btnText}>Edit</Text>
            </TouchableOpacity>
          )}
          {canEdit && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.success }]}
              onPress={() => {
                setApprovalStatus(Number(po.status) === 1 ? 0 : 1);
                setStatusModal(true);
              }}
            >
              <Text style={styles.btnText}>Approval Status</Text>
            </TouchableOpacity>
          )}
          {canPayment && (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: COLORS.warning }]}
              onPress={() => {
                setPaymentStatus(Number(po.payment_status) === 1 ? 0 : 1);
                setPaymentModal(true);
              }}
            >
              <Text style={styles.btnText}>Payment Status</Text>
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
        <Text style={styles.sectionTitle}>Items ({po.items?.length || 0})</Text>
        {(po.items || []).map((item, idx) => (
          <View key={item.id || idx} style={styles.itemBox}>
            <Text style={styles.itemDesc}>#{idx + 1} {stripHtml(item.description)}</Text>
            <Text style={styles.meta}>
              Qty: {item.unit} {item.unit_type || ''} | Unit Price: {formatMoney(item.unitPriceLKR, 'LKR')}
            </Text>
            <Text style={styles.amount}>
              Subtotal: {formatMoney(Number(item.unit || 0) * Number(item.unitPriceLKR || 0), 'LKR')}
            </Text>
          </View>
        ))}
      </View>

      {/* Approval Modal */}
      <Modal visible={statusModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Approval Status</Text>
            <View style={styles.pillRow}>
              {[
                { label: 'Pending', value: 0 },
                { label: 'Approve', value: 1 },
                { label: 'Cancel', value: 2 },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.pill, approvalStatus === opt.value && styles.pillActive]}
                  onPress={() => setApprovalStatus(opt.value)}
                >
                  <Text style={[styles.pillText, approvalStatus === opt.value && styles.pillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={approvedDate} onChangeText={setApprovedDate} />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setStatusModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleUpdateStatus} disabled={submitting}>
                <Text style={styles.btnText}>{submitting ? 'Saving...' : 'Update'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={paymentModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Payment Status</Text>
            <View style={styles.pillRow}>
              {[
                { label: 'Pending', value: 0 },
                { label: 'Paid', value: 1 },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.pill, paymentStatus === opt.value && styles.pillActive]}
                  onPress={() => setPaymentStatus(opt.value)}
                >
                  <Text style={[styles.pillText, paymentStatus === opt.value && styles.pillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Payment Date (YYYY-MM-DD)</Text>
            <TextInput style={styles.input} value={paymentDate} onChangeText={setPaymentDate} />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPaymentModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleUpdatePayment} disabled={submitting}>
                <Text style={styles.btnText}>{submitting ? 'Saving...' : 'Update'}</Text>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  badges: { flexDirection: 'row', gap: 6 },
  docNo: { fontSize: 16, fontWeight: '700', color: COLORS.primary, flex: 1 },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6 },
  total: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  btn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8 },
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
  itemDesc: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  amount: { fontSize: 13, fontWeight: '700', color: COLORS.success, marginTop: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.primary, marginBottom: 12 },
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
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  pillTextActive: { color: COLORS.white },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.background },
  cancelText: { color: COLORS.textSecondary, fontWeight: '600' },
  confirmBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.primary },
});

import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import apiClient, { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney } from '../../utils/formatters';

export default function BankBalanceScreen() {
  const { hasPermission } = useAuth();
  const [balance, setBalance] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchBalance = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiClient.get('/bank-balances');
      setBalance(res.data?.bank_balance || null);
      setItems(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load bank balance.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchBalance(false);
    }, [fetchBalance])
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setAmount('');
    setTransactionDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setAmount(String(item.amount));
    setTransactionDate(formatDate(item.transaction_date));
    setDescription(item.description || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!amount || Number(amount) <= 0 || !transactionDate.trim() || (!editingItem && !description.trim())) {
      Alert.alert('Validation', 'Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        await apiClient.put(`/bank-balances/${editingItem.id}`, {
          amount: Number(amount),
          transaction_date: transactionDate.trim(),
          description: description.trim(),
        });
      } else {
        await apiClient.post('/bank-balances', {
          amount: Number(amount),
          transaction_date: transactionDate.trim(),
          description: description.trim(),
        });
      }
      setModalVisible(false);
      await fetchBalance(false);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to save transaction.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (item) => {
    Alert.alert('Delete Transaction', `Delete ${formatMoney(item.amount, item.currency)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/bank-balances/${item.id}`);
            await fetchBalance(false);
          } catch (err) {
            Alert.alert('Error', extractApiError(err, 'Failed to delete transaction.'));
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }) => {
    const isCredit = item.type === 'credit';
    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <StatusBadge label={isCredit ? 'CREDIT' : 'DEBIT'} variant={isCredit ? 'success' : 'danger'} />
          <Text style={[styles.txAmount, { color: isCredit ? COLORS.success : COLORS.danger }]}>
            {isCredit ? '+' : '-'} {formatMoney(item.amount, item.currency || 'LKR')}
          </Text>
        </View>
        <Text style={styles.txDesc}>{item.description}</Text>
        <View style={styles.bottomRow}>
          <Text style={styles.date}>{formatDate(item.transaction_date)}</Text>
          {isCredit && (
            <View style={styles.txActions}>
              {hasPermission('update_bank_balance_management') && (
                <TouchableOpacity onPress={() => openEditModal(item)}>
                  <Ionicons name="pencil" size={18} color={COLORS.accent} />
                </TouchableOpacity>
              )}
              {hasPermission('delete_bank_balance_management') && (
                <TouchableOpacity onPress={() => handleDelete(item)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.balanceBanner}>
        <Text style={styles.bannerLabel}>Current Bank Balance</Text>
        <Text style={styles.bannerAmount}>
          {formatMoney(balance?.balance || 0, balance?.currency || 'LKR')}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchBalance(true)} />}
          ListEmptyComponent={<Text style={styles.empty}>No transactions found.</Text>}
        />
      )}

      {hasPermission('create_bank_balance_management') && (
        <TouchableOpacity style={styles.fab} onPress={openCreateModal}>
          <Ionicons name="add" size={28} color={COLORS.white} />
        </TouchableOpacity>
      )}

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingItem ? 'Edit Credit Transaction' : 'Add Credit Transaction'}
            </Text>

            <Text style={styles.label}>Amount (LKR) *</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
            />

            <Text style={styles.label}>Transaction Date (YYYY-MM-DD) *</Text>
            <TextInput
              style={styles.input}
              value={transactionDate}
              onChangeText={setTransactionDate}
              placeholder="YYYY-MM-DD"
            />

            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder="Enter description"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSave} disabled={submitting}>
                <Text style={styles.btnText}>{submitting ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  balanceBanner: {
    backgroundColor: COLORS.primary,
    padding: 20,
    alignItems: 'center',
  },
  bannerLabel: { color: COLORS.primaryLight, fontSize: 13, fontWeight: '600' },
  bannerAmount: { color: COLORS.white, fontSize: 28, fontWeight: '800', marginTop: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 12, paddingBottom: 90 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  txAmount: { fontSize: 15, fontWeight: '700' },
  txDesc: { fontSize: 14, color: COLORS.text, marginTop: 8 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  date: { fontSize: 12, color: COLORS.textMuted },
  txActions: { flexDirection: 'row', gap: 14 },
  empty: { textAlign: 'center', marginTop: 40, color: COLORS.textMuted },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 14, padding: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: COLORS.primary, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.background },
  cancelText: { color: COLORS.textSecondary, fontWeight: '600' },
  confirmBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: COLORS.primary },
  btnText: { color: COLORS.white, fontWeight: '700' },
});

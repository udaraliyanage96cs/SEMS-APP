import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import { formatDate, formatMoney, getPoPaymentMeta, getPoStatusMeta } from '../../utils/formatters';

export default function PurchaseOrdersListScreen({ navigation }) {
  const { hasPermission } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchPoNo, setSearchPoNo] = useState('');

  const fetchList = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (searchPoNo.trim()) params.purchaseOrderNo = searchPoNo.trim();
      const res = await apiClient.get('/purchase-orders', { params });
      setList(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load purchase orders.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchPoNo]);

  useFocusEffect(
    useCallback(() => {
      fetchList(false);
    }, [fetchList])
  );

  const renderItem = ({ item }) => {
    const statusMeta = getPoStatusMeta(item.status);
    const payMeta = getPoPaymentMeta(item.payment_status);
    const total = (item.items || []).reduce(
      (sum, it) => sum + Number(it.unitPriceLKR || 0) * Number(it.unit || 0),
      0
    );

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('PurchaseOrderDetail', { poId: item.id })}
      >
        <View style={styles.rowBetween}>
          <Text style={styles.docNo}>{item.purchaseOrderNo}</Text>
          <View style={styles.badges}>
            <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
            <StatusBadge label={payMeta.label} variant={payMeta.variant} />
          </View>
        </View>
        <Text style={styles.meta}>Site: {item.site?.name || 'N/A'}</Text>
        <Text style={styles.meta}>Job: {item.job?.jobNo || 'N/A'}</Text>
        <View style={styles.bottomRow}>
          <Text style={styles.date}>{formatDate(item.date || item.created_at)}</Text>
          <Text style={styles.amount}>{formatMoney(total, item.currancy || 'LKR')}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.searchBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search PO No..."
            placeholderTextColor={COLORS.textMuted}
            value={searchPoNo}
            onChangeText={setSearchPoNo}
            onSubmitEditing={() => fetchList(false)}
          />
        </View>
        <TouchableOpacity style={styles.goBtn} onPress={() => fetchList(false)}>
          <Text style={styles.goText}>Go</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchList(true)} />}
          ListEmptyComponent={<Text style={styles.empty}>No purchase orders found.</Text>}
        />
      )}

      {hasPermission('create_purchase_order_management') && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('PurchaseOrderForm', { mode: 'create' })}
        >
          <Ionicons name="add" size={28} color={COLORS.white} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  searchBar: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, paddingVertical: 8, paddingLeft: 6, color: COLORS.text },
  goBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  goText: { color: COLORS.white, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 12, paddingBottom: 90 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  badges: { flexDirection: 'row', gap: 6 },
  docNo: { fontSize: 14, fontWeight: '700', color: COLORS.primary, flex: 1 },
  meta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  date: { fontSize: 12, color: COLORS.textMuted },
  amount: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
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
});

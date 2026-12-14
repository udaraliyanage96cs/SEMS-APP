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
import { formatDate, formatMoney, getWorkDoneStatusMeta } from '../../utils/formatters';

export default function WorkDonesListScreen({ navigation }) {
  const { hasPermission } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchNo, setSearchNo] = useState('');

  const fetchList = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (searchNo.trim()) params.workDoneNo = searchNo.trim();
      const res = await apiClient.get('/work-dones', { params });
      setList(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load work done records.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchNo]);

  useFocusEffect(
    useCallback(() => {
      fetchList(false);
    }, [fetchList])
  );

  const renderItem = ({ item }) => {
    const statusMeta = getWorkDoneStatusMeta(item.status);
    const total = (item.items || []).reduce(
      (sum, it) => sum + Number(item.currancy === 'USD' ? it.amountUSD || 0 : it.amountLKR || 0),
      0
    );

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('WorkDoneDetail', { workDoneId: item.id })}
      >
        <View style={styles.rowBetween}>
          <Text style={styles.docNo}>{item.workDoneNo}</Text>
          <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
        </View>
        <Text style={styles.meta}>Job: {item.quotation?.job?.jobNo || 'N/A'}</Text>
        <Text style={styles.meta}>Client: {item.quotation?.job?.client?.name || 'N/A'}</Text>
        <View style={styles.bottomRow}>
          <Text style={styles.date}>{formatDate(item.created_at)}</Text>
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
            placeholder="Search Work Done No..."
            placeholderTextColor={COLORS.textMuted}
            value={searchNo}
            onChangeText={setSearchNo}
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
          ListEmptyComponent={<Text style={styles.empty}>No work done records found.</Text>}
        />
      )}

      {hasPermission('create_work_done_management') && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('WorkDoneForm', { mode: 'create' })}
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
    borderLeftColor: COLORS.accent,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  docNo: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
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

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
import SelectModal from '../../components/SelectModal';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney, getJobStatusMeta } from '../../utils/formatters';

const VOID_FILTER_OPTIONS = [
  { label: 'All Jobs', value: '' },
  { label: 'Not Void', value: 'not_void' },
  { label: 'Void Only', value: 'void' },
];

export default function JobsListScreen({ navigation }) {
  const { hasPermission } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [totals, setTotals] = useState({ total_usd: 0, total_lkr: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchJobNo, setSearchJobNo] = useState('');
  const [voidFilter, setVoidFilter] = useState('');
  const [voidModalOpen, setVoidModalOpen] = useState(false);

  const fetchJobs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {};
      if (searchJobNo.trim()) params.jobNo = searchJobNo.trim();
      if (voidFilter) params.void_filter = voidFilter;
      const res = await apiClient.get('/jobs', { params });
      setJobs(res.data?.data || []);
      setTotals(res.data?.totals || { total_usd: 0, total_lkr: 0 });
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load jobs.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchJobNo, voidFilter]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs(false);
    }, [fetchJobs])
  );

  const renderItem = ({ item }) => {
    const statusMeta = getJobStatusMeta(item.status);
    const lkrSum = (item.items || []).reduce((acc, it) => acc + Number(it.amountLKR || 0), 0);
    const usdSum = (item.items || []).reduce((acc, it) => acc + Number(it.amountUSD || 0), 0);
    const titles = (item.items || []).map((i) => i.title).filter(Boolean).join(', ');

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('JobDetail', { jobId: item.id })}
      >
        <View style={styles.cardTop}>
          <Text style={styles.jobNo}>{item.jobNo || `#${item.id}`}</Text>
          <StatusBadge label={statusMeta.label} variant={statusMeta.variant} />
        </View>
        {!!titles && <Text style={styles.titleText} numberOfLines={1}>{titles}</Text>}
        <Text style={styles.clientText}>{item.client?.name || 'N/A'}</Text>
        {item.vessel?.vessel_name && (
          <Text style={styles.vesselText}>Vessel: {item.vessel.vessel_name}</Text>
        )}
        <View style={styles.cardBottom}>
          <Text style={styles.dateText}>{formatDate(item.date || item.created_at)}</Text>
          <View style={styles.amountRow}>
            {usdSum > 0 && <Text style={styles.amountUsd}>{formatMoney(usdSum, 'USD')}</Text>}
            {lkrSum > 0 && <Text style={styles.amountLkr}>{formatMoney(lkrSum, 'LKR')}</Text>}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Job No..."
            placeholderTextColor={COLORS.textMuted}
            value={searchJobNo}
            onChangeText={setSearchJobNo}
            onSubmitEditing={() => fetchJobs(false)}
          />
        </View>
        <TouchableOpacity style={styles.filterBtn} onPress={() => setVoidModalOpen(true)}>
          <Ionicons name="filter" size={18} color={COLORS.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.searchGoBtn} onPress={() => fetchJobs(false)}>
          <Text style={styles.searchGoText}>Go</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.totalsBar}>
        <Text style={styles.totalChip}>USD: {formatMoney(totals.total_usd, 'USD')}</Text>
        <Text style={styles.totalChip}>LKR: {formatMoney(totals.total_lkr, 'LKR')}</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchJobs(true)} />}
          ListEmptyComponent={<Text style={styles.empty}>No jobs found.</Text>}
        />
      )}

      {hasPermission('create_job_management') && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('JobForm', { mode: 'create' })}
        >
          <Ionicons name="add" size={28} color={COLORS.white} />
        </TouchableOpacity>
      )}

      <SelectModal
        visible={voidModalOpen}
        title="Filter by Void Status"
        options={VOID_FILTER_OPTIONS}
        selectedValue={voidFilter}
        searchable={false}
        onSelect={(opt) => setVoidFilter(opt.value)}
        onClose={() => setVoidModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  filterBar: {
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
  filterBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.primaryLight,
  },
  searchGoBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  searchGoText: { color: COLORS.white, fontWeight: '700' },
  totalsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.primaryLight,
  },
  totalChip: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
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
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  jobNo: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  titleText: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 6 },
  clientText: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  vesselText: { fontSize: 12, color: COLORS.accent, marginTop: 2, fontWeight: '600' },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  dateText: { fontSize: 12, color: COLORS.textMuted },
  amountRow: { flexDirection: 'row', gap: 8 },
  amountUsd: { fontSize: 12, fontWeight: '700', color: COLORS.success },
  amountLkr: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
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
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
});

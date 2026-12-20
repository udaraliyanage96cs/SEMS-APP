import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import apiClient, { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import SelectModal from '../../components/SelectModal';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney, getWorkDoneStatusMeta } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Pending', value: '0' },
  { label: 'Invoiced', value: '1' },
];

const EMPTY_FILTERS = {
  workDoneNo: '',
  client_id: '',
  status: '',
};

export default function WorkDonesListScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { hasPermission } = useAuth();
  const [list, setList] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  useEffect(() => {
    apiClient
      .get('/lookups/clients')
      .then((res) => setClients(res.data?.data || []))
      .catch(() => {});
  }, []);

  const clientOptions = useMemo(
    () => [{ label: 'All Clients', value: '' }, ...clients.map((c) => ({ label: c.name, value: String(c.id) }))],
    [clients]
  );

  const selectedClientLabel = useMemo(() => {
    if (!draftFilters.client_id) return 'All Clients';
    const found = clients.find((c) => String(c.id) === String(draftFilters.client_id));
    return found?.name || 'All Clients';
  }, [clients, draftFilters.client_id]);

  const selectedStatusLabel = useMemo(() => {
    const found = STATUS_OPTIONS.find((s) => s.value === String(draftFilters.status));
    return found?.label || 'All Statuses';
  }, [draftFilters.status]);

  const activeFilterCount = useMemo(() => {
    return Object.entries(filters).filter(([, v]) => String(v || '').trim() !== '').length;
  }, [filters]);

  const fetchList = useCallback(async (isRefresh = false, activeFilters = filters) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (activeFilters.workDoneNo.trim()) params.workDoneNo = activeFilters.workDoneNo.trim();
      if (activeFilters.client_id) params.client_id = activeFilters.client_id;
      if (activeFilters.status !== '') params.status = activeFilters.status;

      const res = await apiClient.get('/work-dones', { params });
      setList(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load work done records.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters]);

  useFocusEffect(
    useCallback(() => {
      fetchList(false, filters);
    }, [fetchList, filters])
  );

  const openFilterModal = () => {
    setDraftFilters(filters);
    setFilterModalOpen(true);
  };

  const applyFilters = () => {
    const next = { ...draftFilters };
    setFilters(next);
    setFilterModalOpen(false);
    fetchList(false, next);
  };

  const resetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setFilterModalOpen(false);
    fetchList(false, EMPTY_FILTERS);
  };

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
            value={filters.workDoneNo}
            onChangeText={(v) => setFilters((prev) => ({ ...prev, workDoneNo: v }))}
            onSubmitEditing={() => fetchList(false, filters)}
          />
          {!!filters.workDoneNo && (
            <TouchableOpacity
              onPress={() => {
                const next = { ...filters, workDoneNo: '' };
                setFilters(next);
                fetchList(false, next);
              }}
            >
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.filterBtn} onPress={openFilterModal}>
          <Ionicons name="filter" size={18} color={COLORS.primary} />
          {activeFilterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.goBtn} onPress={() => fetchList(false, filters)}>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchList(true, filters)} />}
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

      <Modal
        visible={filterModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="filter" size={19} color={COLORS.primary} />
                <Text style={styles.modalTitle}>Filter Work Done</Text>
              </View>
              <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Work Done Number</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Work Done No"
                placeholderTextColor={COLORS.textMuted}
                value={draftFilters.workDoneNo}
                onChangeText={(v) => setDraftFilters((prev) => ({ ...prev, workDoneNo: v }))}
              />

              <Text style={styles.fieldLabel}>Client</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setClientModalOpen(true)}>
                <Text style={styles.selectText} numberOfLines={1}>{selectedClientLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Status</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setStatusModalOpen(true)}>
                <Text style={styles.selectText}>{selectedStatusLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </ScrollView>

            <View style={[styles.modalFooter, { paddingBottom: 16 + insets.bottom }]}>
              <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}>
                <Text style={styles.resetBtnText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={applyFilters}>
                <Text style={styles.applyBtnText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <SelectModal
        visible={clientModalOpen}
        title="Filter by Client"
        options={clientOptions}
        selectedValue={draftFilters.client_id}
        searchable
        onSelect={(opt) => setDraftFilters((prev) => ({ ...prev, client_id: opt.value }))}
        onClose={() => setClientModalOpen(false)}
      />

      <SelectModal
        visible={statusModalOpen}
        title="Filter by Status"
        options={STATUS_OPTIONS}
        selectedValue={draftFilters.status}
        searchable={false}
        onSelect={(opt) => setDraftFilters((prev) => ({ ...prev, status: opt.value }))}
        onClose={() => setStatusModalOpen(false)}
      />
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
  filterBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.primaryLight,
  },
  filterBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: COLORS.accent,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: '700' },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '62%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.primary },
  modalBody: { flex: 1, paddingHorizontal: 18, paddingTop: 8 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 6,
  },
  fieldInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: COLORS.background,
  },
  selectText: { fontSize: 14, color: COLORS.text, flex: 1, marginRight: 8 },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  resetBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  resetBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary },
  applyBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  applyBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.white },
});

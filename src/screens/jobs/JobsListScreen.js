import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import apiClient, { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import SelectModal from '../../components/SelectModal';
import { COLORS } from '../../theme/colors';
import { formatDate, formatMoney, getJobStatusMeta } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Pending', value: '0' },
  { label: 'Quotation', value: '1' },
  { label: 'Work Done', value: '2' },
  { label: 'Invoiced', value: '3' },
  { label: 'Void', value: '4' },
];

const VOID_FILTER_OPTIONS = [
  { label: 'All Jobs', value: '' },
  { label: 'Not Void', value: 'not_void' },
  { label: 'Void Only', value: 'void' },
];

const EMPTY_FILTERS = {
  jobNo: '',
  title: '',
  client_id: '',
  status: '',
  void_filter: '',
  date_from: '',
  date_to: '',
};

function toYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function JobsListScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { hasPermission } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [totals, setTotals] = useState({ total_usd: 0, total_lkr: 0 });
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState(null); // 'date_from' | 'date_to' | null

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

  const fetchJobs = useCallback(async (isRefresh = false, activeFilters = filters) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {};
      if (activeFilters.jobNo.trim()) params.jobNo = activeFilters.jobNo.trim();
      if (activeFilters.title.trim()) params.title = activeFilters.title.trim();
      if (activeFilters.client_id) params.client_id = activeFilters.client_id;
      if (activeFilters.status !== '') params.status = activeFilters.status;
      if (activeFilters.void_filter) params.void_filter = activeFilters.void_filter;
      if (activeFilters.date_from) params.date_from = activeFilters.date_from;
      if (activeFilters.date_to) params.date_to = activeFilters.date_to;

      const res = await apiClient.get('/jobs', { params });
      setJobs(res.data?.data || []);
      setTotals(res.data?.totals || { total_usd: 0, total_lkr: 0 });
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load jobs.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs(false, filters);
    }, [fetchJobs, filters])
  );

  const openFilterModal = () => {
    setDraftFilters(filters);
    setFilterModalOpen(true);
  };

  const applyFilters = () => {
    const next = { ...draftFilters };
    setFilters(next);
    setFilterModalOpen(false);
    fetchJobs(false, next);
  };

  const resetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setFilterModalOpen(false);
    fetchJobs(false, EMPTY_FILTERS);
  };

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      const target = datePickerTarget;
      setDatePickerTarget(null);
      if (event.type === 'set' && selectedDate && target) {
        setDraftFilters((prev) => ({ ...prev, [target]: toYmd(selectedDate) }));
      }
      return;
    }
    if (selectedDate && datePickerTarget) {
      setDraftFilters((prev) => ({ ...prev, [datePickerTarget]: toYmd(selectedDate) }));
    }
  };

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
            value={filters.jobNo}
            onChangeText={(v) => setFilters((prev) => ({ ...prev, jobNo: v }))}
            onSubmitEditing={() => fetchJobs(false, filters)}
          />
          {!!filters.jobNo && (
            <TouchableOpacity
              onPress={() => {
                const next = { ...filters, jobNo: '' };
                setFilters(next);
                fetchJobs(false, next);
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
        <TouchableOpacity style={styles.searchGoBtn} onPress={() => fetchJobs(false, filters)}>
          <Text style={styles.searchGoText}>Go</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.totalsBar}>
        <Text style={styles.totalChip}>{formatMoney(totals.total_usd, 'USD')}</Text>
        <Text style={styles.totalChip}>{formatMoney(totals.total_lkr, 'LKR')}</Text>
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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchJobs(true, filters)} />}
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

      {/* Full Web-Parity Filter Bottom Sheet */}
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
                <Text style={styles.modalTitle}>Filter Jobs</Text>
              </View>
              <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Job Number</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Job No"
                placeholderTextColor={COLORS.textMuted}
                value={draftFilters.jobNo}
                onChangeText={(v) => setDraftFilters((prev) => ({ ...prev, jobNo: v }))}
              />

              <Text style={styles.fieldLabel}>Title</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Search by Title"
                placeholderTextColor={COLORS.textMuted}
                value={draftFilters.title}
                onChangeText={(v) => setDraftFilters((prev) => ({ ...prev, title: v }))}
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

              <Text style={styles.fieldLabel}>Void Filter</Text>
              <View style={styles.voidRow}>
                {VOID_FILTER_OPTIONS.map((opt) => {
                  const active = draftFilters.void_filter === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[styles.voidPill, active && styles.voidPillActive]}
                      onPress={() => setDraftFilters((prev) => ({ ...prev, void_filter: opt.value }))}
                    >
                      <Text style={[styles.voidPillText, active && styles.voidPillTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.dateRow}>
                <View style={styles.dateCol}>
                  <Text style={styles.fieldLabel}>Date From</Text>
                  <TouchableOpacity
                    style={styles.dateBox}
                    onPress={() => setDatePickerTarget('date_from')}
                  >
                    <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
                    <Text style={[styles.dateBoxText, !draftFilters.date_from && styles.placeholderText]}>
                      {draftFilters.date_from || 'YYYY-MM-DD'}
                    </Text>
                    {!!draftFilters.date_from && (
                      <TouchableOpacity
                        onPress={() => setDraftFilters((prev) => ({ ...prev, date_from: '' }))}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                </View>

                <View style={styles.dateCol}>
                  <Text style={styles.fieldLabel}>Date To</Text>
                  <TouchableOpacity
                    style={styles.dateBox}
                    onPress={() => setDatePickerTarget('date_to')}
                  >
                    <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
                    <Text style={[styles.dateBoxText, !draftFilters.date_to && styles.placeholderText]}>
                      {draftFilters.date_to || 'YYYY-MM-DD'}
                    </Text>
                    {!!draftFilters.date_to && (
                      <TouchableOpacity
                        onPress={() => setDraftFilters((prev) => ({ ...prev, date_to: '' }))}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {datePickerTarget && (
                <View style={styles.pickerWrap}>
                  <DateTimePicker
                    value={
                      draftFilters[datePickerTarget]
                        ? new Date(`${draftFilters[datePickerTarget]}T00:00:00`)
                        : new Date()
                    }
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={handleDateChange}
                  />
                  {Platform.OS === 'ios' && (
                    <TouchableOpacity
                      style={styles.pickerDoneBtn}
                      onPress={() => setDatePickerTarget(null)}
                    >
                      <Text style={styles.pickerDoneText}>Done</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '82%',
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
  voidRow: { flexDirection: 'row', gap: 8 },
  voidPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  voidPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  voidPillText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  voidPillTextActive: { color: COLORS.white },
  dateRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  dateCol: { flex: 1 },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 11,
    backgroundColor: COLORS.background,
  },
  dateBoxText: { flex: 1, fontSize: 13, color: COLORS.text },
  placeholderText: { color: COLORS.textMuted },
  pickerWrap: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 8,
    marginBottom: 14,
  },
  pickerDoneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  pickerDoneText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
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

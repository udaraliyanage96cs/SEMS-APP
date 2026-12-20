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
import { formatDate, formatMoney, getPoPaymentMeta, getPoStatusMeta } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { label: 'All Status', value: '' },
  { label: 'Pending', value: '0' },
  { label: 'Approved', value: '1' },
  { label: 'Cancelled', value: '2' },
];

const PAYMENT_STATUS_OPTIONS = [
  { label: 'All Payment Status', value: '' },
  { label: 'Unpaid', value: '0' },
  { label: 'Paid', value: '1' },
];

const EMPTY_FILTERS = {
  purchaseOrderNo: '',
  site_id: '',
  jobNo: '',
  status: '',
  payment_status: '',
  date_from: '',
  date_to: '',
};

function toYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function PurchaseOrdersListScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { hasPermission } = useAuth();
  const [list, setList] = useState([]);
  const [sites, setSites] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState(null); // 'date_from' | 'date_to' | null

  useEffect(() => {
    Promise.allSettled([
      apiClient.get('/lookups/sites'),
      apiClient.get('/lookups/jobs'),
    ]).then(([sitesRes, jobsRes]) => {
      if (sitesRes.status === 'fulfilled') {
        setSites(sitesRes.value.data?.data || []);
      }
      if (jobsRes.status === 'fulfilled') {
        setJobs(jobsRes.value.data?.data || []);
      }
    });
  }, []);

  const siteOptions = useMemo(
    () => [{ label: 'All Sites', value: '' }, ...sites.map((s) => ({ label: s.name, value: String(s.id) }))],
    [sites]
  );

  const jobOptions = useMemo(
    () => [{ label: 'All Jobs', value: '' }, ...jobs.map((j) => ({ label: j.jobNo || `#${j.id}`, value: j.jobNo || '' })).filter((o) => o.value !== '' || o.label === 'All Jobs')],
    [jobs]
  );

  const selectedSiteLabel = useMemo(() => {
    if (!draftFilters.site_id) return 'All Sites';
    const found = sites.find((s) => String(s.id) === String(draftFilters.site_id));
    return found?.name || 'All Sites';
  }, [sites, draftFilters.site_id]);

  const selectedJobLabel = useMemo(() => {
    return draftFilters.jobNo || 'All Jobs';
  }, [draftFilters.jobNo]);

  const selectedStatusLabel = useMemo(() => {
    const found = STATUS_OPTIONS.find((s) => s.value === String(draftFilters.status));
    return found?.label || 'All Status';
  }, [draftFilters.status]);

  const selectedPaymentLabel = useMemo(() => {
    const found = PAYMENT_STATUS_OPTIONS.find((p) => p.value === String(draftFilters.payment_status));
    return found?.label || 'All Payment Status';
  }, [draftFilters.payment_status]);

  const activeFilterCount = useMemo(() => {
    return Object.entries(filters).filter(([, v]) => String(v || '').trim() !== '').length;
  }, [filters]);

  const fetchList = useCallback(async (isRefresh = false, activeFilters = filters) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (activeFilters.purchaseOrderNo.trim()) params.purchaseOrderNo = activeFilters.purchaseOrderNo.trim();
      if (activeFilters.site_id) params.site_id = activeFilters.site_id;
      if (activeFilters.jobNo) params.jobNo = activeFilters.jobNo;
      if (activeFilters.status !== '') params.status = activeFilters.status;
      if (activeFilters.payment_status !== '') params.payment_status = activeFilters.payment_status;
      if (activeFilters.date_from) params.date_from = activeFilters.date_from;
      if (activeFilters.date_to) params.date_to = activeFilters.date_to;

      const res = await apiClient.get('/purchase-orders', { params });
      setList(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load purchase orders.'));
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
            value={filters.purchaseOrderNo}
            onChangeText={(v) => setFilters((prev) => ({ ...prev, purchaseOrderNo: v }))}
            onSubmitEditing={() => fetchList(false, filters)}
          />
          {!!filters.purchaseOrderNo && (
            <TouchableOpacity
              onPress={() => {
                const next = { ...filters, purchaseOrderNo: '' };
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
                <Text style={styles.modalTitle}>Filter Purchase Orders</Text>
              </View>
              <TouchableOpacity onPress={() => setFilterModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Search</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Purchase Order No..."
                placeholderTextColor={COLORS.textMuted}
                value={draftFilters.purchaseOrderNo}
                onChangeText={(v) => setDraftFilters((prev) => ({ ...prev, purchaseOrderNo: v }))}
              />

              <Text style={styles.fieldLabel}>Site</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setSiteModalOpen(true)}>
                <Text style={styles.selectText} numberOfLines={1}>{selectedSiteLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Job No</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setJobModalOpen(true)}>
                <Text style={styles.selectText} numberOfLines={1}>{selectedJobLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Status</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setStatusModalOpen(true)}>
                <Text style={styles.selectText}>{selectedStatusLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Payment Status</Text>
              <TouchableOpacity style={styles.selectBox} onPress={() => setPaymentModalOpen(true)}>
                <Text style={styles.selectText}>{selectedPaymentLabel}</Text>
                <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>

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
        visible={siteModalOpen}
        title="Filter by Site"
        options={siteOptions}
        selectedValue={draftFilters.site_id}
        searchable
        onSelect={(opt) => setDraftFilters((prev) => ({ ...prev, site_id: opt.value }))}
        onClose={() => setSiteModalOpen(false)}
      />

      <SelectModal
        visible={jobModalOpen}
        title="Filter by Job No"
        options={jobOptions}
        selectedValue={draftFilters.jobNo}
        searchable
        onSelect={(opt) => setDraftFilters((prev) => ({ ...prev, jobNo: opt.value }))}
        onClose={() => setJobModalOpen(false)}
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

      <SelectModal
        visible={paymentModalOpen}
        title="Filter by Payment Status"
        options={PAYMENT_STATUS_OPTIONS}
        selectedValue={draftFilters.payment_status}
        searchable={false}
        onSelect={(opt) => setDraftFilters((prev) => ({ ...prev, payment_status: opt.value }))}
        onClose={() => setPaymentModalOpen(false)}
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
  badges: { flexDirection: 'row', gap: 6 },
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

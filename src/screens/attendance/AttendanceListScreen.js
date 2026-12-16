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
import hrApiClient from '../../services/hrApiClient';
import { extractApiError } from '../../services/apiClient';
import StatusBadge from '../../components/StatusBadge';
import SelectModal from '../../components/SelectModal';
import { COLORS } from '../../theme/colors';

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Clocked IN', value: 'in' },
  { label: 'Clocked OUT', value: 'out' },
];

export default function AttendanceListScreen({ navigation }) {
  const { hasHrPermission } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchEmp, setSearchEmp] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [filterModal, setFilterModal] = useState(false);

  const fetchAttendance = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {};
      if (searchEmp.trim()) params.employee_id_no = searchEmp.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await hrApiClient.get('/attendance', { params });
      setRecords(res.data?.data || []);
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load attendance records.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchEmp, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      fetchAttendance(false);
    }, [fetchAttendance])
  );

  const formatDateTime = (val) => {
    if (!val) return '-';
    return String(val).replace('T', ' ').slice(0, 16);
  };

  const renderItem = ({ item }) => {
    const isOut = Boolean(item.out_at);
    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.empName}>{item.employee?.full_name || 'N/A'}</Text>
          <StatusBadge label={isOut ? 'OUT' : 'IN'} variant={isOut ? 'success' : 'warning'} />
        </View>
        <Text style={styles.empCode}>
          Code: {item.employee?.employee_id_no || item.employee_id || 'N/A'}
        </Text>
        {item.site?.name && <Text style={styles.meta}>Site: {item.site.name}</Text>}
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>IN: {formatDateTime(item.in_at)}</Text>
          <Text style={styles.timeText}>OUT: {formatDateTime(item.out_at)}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Employee Code / Name..."
            placeholderTextColor={COLORS.textMuted}
            value={searchEmp}
            onChangeText={setSearchEmp}
            onSubmitEditing={() => fetchAttendance(false)}
          />
        </View>
        <TouchableOpacity style={styles.filterBtn} onPress={() => setFilterModal(true)}>
          <Ionicons name="filter" size={18} color={COLORS.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.goBtn} onPress={() => fetchAttendance(false)}>
          <Text style={styles.goText}>Go</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={records}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAttendance(true)} />}
          ListEmptyComponent={<Text style={styles.empty}>No attendance records found.</Text>}
        />
      )}

      {hasHrPermission('create_attendance_management') && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('MarkAttendance')}
        >
          <Ionicons name="barcode-outline" size={26} color={COLORS.white} />
        </TouchableOpacity>
      )}

      <SelectModal
        visible={filterModal}
        title="Filter Attendance"
        options={STATUS_OPTIONS}
        selectedValue={statusFilter}
        searchable={false}
        onSelect={(opt) => setStatusFilter(opt.value)}
        onClose={() => setFilterModal(false)}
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
  empName: { fontSize: 15, fontWeight: '700', color: COLORS.primary, flex: 1 },
  empCode: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  meta: { fontSize: 12, color: COLORS.accent, marginTop: 2, fontWeight: '600' },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  timeText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  empty: { textAlign: 'center', marginTop: 40, color: COLORS.textMuted },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
});

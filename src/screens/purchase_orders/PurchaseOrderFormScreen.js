import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractApiError } from '../../services/apiClient';
import SelectModal from '../../components/SelectModal';
import { COLORS } from '../../theme/colors';

const emptyItem = () => ({ description: '', unit: '1', unit_type: '', unitPriceLKR: '' });

export default function PurchaseOrderFormScreen({ route, navigation }) {
  const mode = route.params?.mode || 'create';
  const existing = route.params?.po || null;
  const isEdit = mode === 'edit' && existing;

  const [sites, setSites] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [siteId, setSiteId] = useState(existing?.site_id || '');
  const [jobId, setJobId] = useState(existing?.job_id || '');
  const [date, setDate] = useState(
    existing?.date ? String(existing.date).slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [items, setItems] = useState(
    isEdit && (existing.items || []).length > 0
      ? existing.items.map((it) => ({
          id: it.id,
          description: it.description || '',
          unit: it.unit != null ? String(it.unit) : '1',
          unit_type: it.unit_type || '',
          unitPriceLKR: it.unitPriceLKR != null ? String(it.unitPriceLKR) : '',
        }))
      : [emptyItem()]
  );

  const [siteModal, setSiteModal] = useState(false);
  const [jobModal, setJobModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? `Edit ${existing.purchaseOrderNo}` : 'Create Purchase Order' });
    Promise.all([apiClient.get('/lookups/sites'), apiClient.get('/lookups/jobs')])
      .then(([sRes, jRes]) => {
        setSites(sRes.data?.data || []);
        setJobs(jRes.data?.data || []);
      })
      .catch((err) => Alert.alert('Error', extractApiError(err, 'Failed to load form options.')));
  }, [isEdit, existing, navigation]);

  const siteOptions = useMemo(() => sites.map((s) => ({ label: s.name, value: s.id })), [sites]);
  const jobOptions = useMemo(
    () => [{ label: 'None', value: '' }, ...jobs.map((j) => ({ label: `${j.jobNo} - ${j.client?.name || ''}`, value: j.id }))],
    [jobs]
  );

  const selectedSite = sites.find((s) => String(s.id) === String(siteId));
  const selectedJob = jobs.find((j) => String(j.id) === String(jobId));

  const updateItemField = (index, field, value) => {
    setItems((prev) => prev.map((it, idx) => (idx === index ? { ...it, [field]: value } : it)));
  };

  const handleSubmit = async () => {
    if (!siteId) {
      Alert.alert('Validation', 'Please select a site.');
      return;
    }
    if (!date.trim()) {
      Alert.alert('Validation', 'Please enter date (YYYY-MM-DD).');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].description.trim() || !items[i].unit || Number(items[i].unit) <= 0 || items[i].unitPriceLKR === '') {
        Alert.alert('Validation', `Item #${i + 1} requires description, qty > 0, and unit price.`);
        return;
      }
    }

    const payload = {
      date: date.trim(),
      site_id: Number(siteId),
      job_id: jobId ? Number(jobId) : null,
      items: items.map((it) => ({
        ...(it.id ? { id: it.id } : {}),
        description: it.description.trim(),
        unit: Number(it.unit),
        unit_type: it.unit_type.trim() || null,
        unitPriceLKR: Number(it.unitPriceLKR),
      })),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/purchase-orders/${existing.id}`, payload);
        Alert.alert('Success', 'Purchase order updated successfully.');
      } else {
        await apiClient.post('/purchase-orders', payload);
        Alert.alert('Success', 'Purchase order created successfully.');
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to save purchase order.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.label}>Site *</Text>
        <TouchableOpacity style={styles.selectBox} onPress={() => setSiteModal(true)}>
          <Text style={styles.selectText}>{selectedSite?.name || 'Select Site'}</Text>
          <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.label}>Job (Optional)</Text>
        <TouchableOpacity style={styles.selectBox} onPress={() => setJobModal(true)}>
          <Text style={styles.selectText}>{selectedJob ? selectedJob.jobNo : 'Select Job (Optional)'}</Text>
          <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.label}>Date (YYYY-MM-DD) *</Text>
        <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Items</Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setItems((prev) => [...prev, emptyItem()])}
          >
            <Ionicons name="add" size={16} color={COLORS.white} />
            <Text style={styles.addText}>Add Item</Text>
          </TouchableOpacity>
        </View>

        {items.map((item, idx) => (
          <View key={idx} style={styles.itemBox}>
            <View style={styles.rowBetween}>
              <Text style={styles.itemHeader}>Item #{idx + 1}</Text>
              {items.length > 1 && (
                <TouchableOpacity onPress={() => setItems((prev) => prev.filter((_, i) => i !== idx))}>
                  <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={styles.input}
              value={item.description}
              onChangeText={(v) => updateItemField(idx, 'description', v)}
              placeholder="Item description"
            />

            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Qty *</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={item.unit}
                  onChangeText={(v) => updateItemField(idx, 'unit', v)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Unit Type</Text>
                <TextInput
                  style={styles.input}
                  value={item.unit_type}
                  onChangeText={(v) => updateItemField(idx, 'unit_type', v)}
                  placeholder="pcs / kg"
                />
              </View>
            </View>

            <Text style={styles.label}>Unit Price (LKR) *</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={item.unitPriceLKR}
              onChangeText={(v) => updateItemField(idx, 'unitPriceLKR', v)}
              placeholder="0.00"
            />
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={styles.submitText}>
          {submitting ? 'Saving...' : isEdit ? 'Update Purchase Order' : 'Create Purchase Order'}
        </Text>
      </TouchableOpacity>

      <SelectModal
        visible={siteModal}
        title="Select Site"
        options={siteOptions}
        selectedValue={siteId}
        onSelect={(opt) => setSiteId(opt.value)}
        onClose={() => setSiteModal(false)}
      />

      <SelectModal
        visible={jobModal}
        title="Select Job"
        options={jobOptions}
        selectedValue={jobId}
        onSelect={(opt) => setJobId(opt.value)}
        onClose={() => setJobModal(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginTop: 10, marginBottom: 4 },
  selectBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: COLORS.background,
  },
  selectText: { fontSize: 14, color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  addText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  itemBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  itemHeader: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  rowGap: { flexDirection: 'row', gap: 10 },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
  },
  submitText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});

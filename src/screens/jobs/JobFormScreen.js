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

const emptyItem = () => ({ title: '', description: '', amountLKR: '', amountUSD: '' });

export default function JobFormScreen({ route, navigation }) {
  const mode = route.params?.mode || 'create';
  const existingJob = route.params?.job || null;
  const isEdit = mode === 'edit' && existingJob;

  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState(existingJob?.client_id || '');
  const [vesselId, setVesselId] = useState(existingJob?.vessel_id || '');
  const [date, setDate] = useState(
    existingJob?.date ? String(existingJob.date).slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState('0');
  const [voidType, setVoidType] = useState('client');
  const [voidRemark, setVoidRemark] = useState('');
  const [items, setItems] = useState(
    isEdit && (existingJob.items || []).length > 0
      ? existingJob.items.map((it) => ({
          id: it.id,
          title: it.title || '',
          description: it.description || '',
          amountLKR: it.amountLKR != null ? String(it.amountLKR) : '',
          amountUSD: it.amountUSD != null ? String(it.amountUSD) : '',
        }))
      : [emptyItem()]
  );

  const [clientModal, setClientModal] = useState(false);
  const [vesselModal, setVesselModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? `Edit ${existingJob.jobNo}` : 'Create Job' });
    apiClient
      .get('/lookups/clients')
      .then((res) => setClients(res.data?.data || []))
      .catch((err) => Alert.alert('Error', extractApiError(err, 'Failed to load clients.')));
  }, [isEdit, existingJob, navigation]);

  const selectedClient = useMemo(
    () => clients.find((c) => String(c.id) === String(clientId)),
    [clients, clientId]
  );

  const clientOptions = useMemo(
    () => clients.map((c) => ({ label: c.name, value: c.id })),
    [clients]
  );

  const vesselOptions = useMemo(() => {
    const vessels = selectedClient?.vessels || [];
    return [{ label: 'None', value: '' }, ...vessels.map((v) => ({ label: v.vessel_name, value: v.id }))];
  }, [selectedClient]);

  const selectedVesselLabel = useMemo(() => {
    if (!vesselId) return 'Select Vessel (Optional)';
    const v = (selectedClient?.vessels || []).find((x) => String(x.id) === String(vesselId));
    return v?.vessel_name || 'Select Vessel (Optional)';
  }, [selectedClient, vesselId]);

  const updateItemField = (index, field, value) => {
    setItems((prev) => prev.map((it, idx) => (idx === index ? { ...it, [field]: value } : it)));
  };

  const handleSubmit = async () => {
    if (!clientId) {
      Alert.alert('Validation', 'Please select a client.');
      return;
    }
    if (!date.trim()) {
      Alert.alert('Validation', 'Please enter job date (YYYY-MM-DD).');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].title.trim() || !items[i].description.trim()) {
        Alert.alert('Validation', `Item #${i + 1} requires both Title and Description.`);
        return;
      }
    }
    if (!isEdit && status === '4' && !voidRemark.trim()) {
      Alert.alert('Validation', 'Void remark is required when creating a Void job.');
      return;
    }

    const payload = {
      client_id: Number(clientId),
      vessel_id: vesselId ? Number(vesselId) : null,
      date: date.trim(),
      items: items.map((it) => ({
        ...(it.id ? { id: it.id } : {}),
        title: it.title.trim(),
        description: it.description,
        amountLKR: it.amountLKR !== '' ? Number(it.amountLKR) : null,
        amountUSD: it.amountUSD !== '' ? Number(it.amountUSD) : null,
      })),
    };

    if (!isEdit) {
      payload.status = Number(status);
      if (status === '4') {
        payload.void_type = voidType;
        payload.void_remark = voidRemark.trim();
      }
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/jobs/${existingJob.id}`, payload);
        Alert.alert('Success', 'Job updated successfully.');
      } else {
        await apiClient.post('/jobs', payload);
        Alert.alert('Success', 'Job created successfully.');
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to save job.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.label}>Client *</Text>
        <TouchableOpacity style={styles.selectBox} onPress={() => setClientModal(true)}>
          <Text style={styles.selectText}>{selectedClient?.name || 'Select Client'}</Text>
          <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.label}>Vessel</Text>
        <TouchableOpacity style={styles.selectBox} onPress={() => setVesselModal(true)}>
          <Text style={styles.selectText}>{selectedVesselLabel}</Text>
          <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>

        <Text style={styles.label}>Job Date (YYYY-MM-DD) *</Text>
        <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />

        {!isEdit && (
          <>
            <Text style={styles.label}>Status</Text>
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[styles.pill, status === '0' && styles.pillActive]}
                onPress={() => setStatus('0')}
              >
                <Text style={[styles.pillText, status === '0' && styles.pillTextActive]}>Pending</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, status === '4' && styles.pillActive]}
                onPress={() => setStatus('4')}
              >
                <Text style={[styles.pillText, status === '4' && styles.pillTextActive]}>Void</Text>
              </TouchableOpacity>
            </View>

            {status === '4' && (
              <>
                <Text style={styles.label}>Void By *</Text>
                <View style={styles.pillRow}>
                  <TouchableOpacity
                    style={[styles.pill, voidType === 'client' && styles.pillActive]}
                    onPress={() => setVoidType('client')}
                  >
                    <Text style={[styles.pillText, voidType === 'client' && styles.pillTextActive]}>
                      Void by Client
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pill, voidType === 'sandadiya' && styles.pillActive]}
                    onPress={() => setVoidType('sandadiya')}
                  >
                    <Text style={[styles.pillText, voidType === 'sandadiya' && styles.pillTextActive]}>
                      Void by Sandadiya
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Void Remark *</Text>
                <TextInput
                  style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
                  multiline
                  value={voidRemark}
                  onChangeText={setVoidRemark}
                  placeholder="Enter void remark..."
                />
              </>
            )}
          </>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Job Items</Text>
          <TouchableOpacity
            style={styles.addItemBtn}
            onPress={() => setItems((prev) => [...prev, emptyItem()])}
          >
            <Ionicons name="add" size={16} color={COLORS.white} />
            <Text style={styles.addItemText}>Add Item</Text>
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

            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              value={item.title}
              onChangeText={(v) => updateItemField(idx, 'title', v)}
              placeholder="Item title"
            />

            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
              multiline
              value={item.description}
              onChangeText={(v) => updateItemField(idx, 'description', v)}
              placeholder="Item description"
            />

            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (LKR)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={item.amountLKR}
                  onChangeText={(v) => updateItemField(idx, 'amountLKR', v)}
                  placeholder="0.00"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Amount (USD)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={item.amountUSD}
                  onChangeText={(v) => updateItemField(idx, 'amountUSD', v)}
                  placeholder="0.00"
                />
              </View>
            </View>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={styles.submitText}>
          {submitting ? 'Saving...' : isEdit ? 'Update Job' : 'Create Job'}
        </Text>
      </TouchableOpacity>

      <SelectModal
        visible={clientModal}
        title="Select Client"
        options={clientOptions}
        selectedValue={clientId}
        onSelect={(opt) => {
          setClientId(opt.value);
          setVesselId('');
        }}
        onClose={() => setClientModal(false)}
      />

      <SelectModal
        visible={vesselModal}
        title="Select Vessel"
        options={vesselOptions}
        selectedValue={vesselId}
        onSelect={(opt) => setVesselId(opt.value)}
        onClose={() => setVesselModal(false)}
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
  pillRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  addItemText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  itemBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    backgroundColor: COLORS.white,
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

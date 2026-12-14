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
import { stripHtml } from '../../utils/formatters';

const emptyItem = () => ({ description: '', amountLKR: '', amountUSD: '' });

export default function WorkDoneFormScreen({ route, navigation }) {
  const mode = route.params?.mode || 'create';
  const existing = route.params?.workDone || null;
  const isEdit = mode === 'edit' && existing;

  const [quotations, setQuotations] = useState([]);
  const [quotationId, setQuotationId] = useState(existing?.quotation_id || '');
  const [currancy, setCurrancy] = useState(existing?.currancy || 'LKR');
  const [items, setItems] = useState(
    isEdit && (existing.items || []).length > 0
      ? existing.items.map((it) => ({
          description: stripHtml(it.description),
          amountLKR: it.amountLKR != null ? String(it.amountLKR) : '',
          amountUSD: it.amountUSD != null ? String(it.amountUSD) : '',
        }))
      : [emptyItem()]
  );

  const [qtModal, setQtModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? `Edit ${existing.workDoneNo}` : 'Create Work Done' });
    if (!isEdit) {
      apiClient
        .get('/lookups/quotations')
        .then((res) => setQuotations(res.data?.data || []))
        .catch((err) => Alert.alert('Error', extractApiError(err, 'Failed to load quotations.')));
    }
  }, [isEdit, existing, navigation]);

  const quotationOptions = useMemo(
    () =>
      quotations.map((q) => ({
        label: `${q.quotationNo} (${q.job?.jobNo || ''})`,
        value: q.id,
      })),
    [quotations]
  );

  const selectedQuotation = useMemo(
    () => quotations.find((q) => String(q.id) === String(quotationId)),
    [quotations, quotationId]
  );

  const handleSelectQuotation = async (opt) => {
    setQuotationId(opt.value);
    try {
      const res = await apiClient.get(`/lookups/quotations/${opt.value}`);
      const q = res.data?.data;
      if (q) {
        setCurrancy(q.currancy || 'LKR');
        if (q.items && q.items.length > 0) {
          setItems(
            q.items.map((it) => ({
              description: stripHtml(it.description),
              amountLKR: it.amountLKR != null ? String(it.amountLKR) : '',
              amountUSD: it.amountUSD != null ? String(it.amountUSD) : '',
            }))
          );
        }
      }
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to load quotation items.'));
    }
  };

  const updateItemField = (index, field, value) => {
    setItems((prev) => prev.map((it, idx) => (idx === index ? { ...it, [field]: value } : it)));
  };

  const handleSubmit = async () => {
    if (!isEdit && !quotationId) {
      Alert.alert('Validation', 'Please select a quotation.');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].description.trim()) {
        Alert.alert('Validation', `Item #${i + 1} requires a description.`);
        return;
      }
    }

    const payload = {
      ...(isEdit ? {} : { quotation_id: Number(quotationId) }),
      currancy,
      items: items.map((it) => ({
        description: it.description,
        amountLKR: currancy === 'LKR' && it.amountLKR !== '' ? Number(it.amountLKR) : null,
        amountUSD: currancy === 'USD' && it.amountUSD !== '' ? Number(it.amountUSD) : null,
      })),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await apiClient.put(`/work-dones/${existing.id}`, payload);
        Alert.alert('Success', 'Work done updated successfully.');
      } else {
        await apiClient.post('/work-dones', payload);
        Alert.alert('Success', 'Work done created successfully.');
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to save work done.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        {!isEdit ? (
          <>
            <Text style={styles.label}>Quotation *</Text>
            <TouchableOpacity style={styles.selectBox} onPress={() => setQtModal(true)}>
              <Text style={styles.selectText}>
                {selectedQuotation ? `${selectedQuotation.quotationNo}` : 'Select Quotation'}
              </Text>
              <Ionicons name="chevron-down" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.meta}>Quotation: {existing.quotation?.quotationNo}</Text>
        )}

        <Text style={styles.label}>Currency *</Text>
        <View style={styles.pillRow}>
          <TouchableOpacity
            style={[styles.pill, currancy === 'LKR' && styles.pillActive]}
            onPress={() => setCurrancy('LKR')}
          >
            <Text style={[styles.pillText, currancy === 'LKR' && styles.pillTextActive]}>LKR</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, currancy === 'USD' && styles.pillActive]}
            onPress={() => setCurrancy('USD')}
          >
            <Text style={[styles.pillText, currancy === 'USD' && styles.pillTextActive]}>USD</Text>
          </TouchableOpacity>
        </View>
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
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
              multiline
              value={item.description}
              onChangeText={(v) => updateItemField(idx, 'description', v)}
              placeholder="Enter description"
            />

            {currancy === 'LKR' ? (
              <>
                <Text style={styles.label}>Amount (LKR)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={item.amountLKR}
                  onChangeText={(v) => updateItemField(idx, 'amountLKR', v)}
                  placeholder="0.00"
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>Amount (USD)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={item.amountUSD}
                  onChangeText={(v) => updateItemField(idx, 'amountUSD', v)}
                  placeholder="0.00"
                />
              </>
            )}
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={styles.submitText}>
          {submitting ? 'Saving...' : isEdit ? 'Update Work Done' : 'Create Work Done'}
        </Text>
      </TouchableOpacity>

      <SelectModal
        visible={qtModal}
        title="Select Quotation"
        options={quotationOptions}
        selectedValue={quotationId}
        onSelect={handleSelectQuotation}
        onClose={() => setQtModal(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 12 },
  meta: { fontSize: 14, fontWeight: '700', color: COLORS.primary, marginBottom: 8 },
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
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
  },
  submitText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});

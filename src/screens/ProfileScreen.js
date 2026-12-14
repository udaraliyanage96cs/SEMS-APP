import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_API_BASE_URL, getApiBaseUrl, setApiBaseUrl } from '../config/api';
import { COLORS } from '../theme/colors';

export default function ProfileScreen() {
  const { user, logout, refreshProfile } = useAuth();
  const [baseUrl, setBaseUrl] = useState(getApiBaseUrl());
  const [savingUrl, setSavingUrl] = useState(false);

  const handleSaveUrl = async () => {
    if (!baseUrl.trim()) {
      Alert.alert('Validation', 'API URL cannot be empty.');
      return;
    }
    setSavingUrl(true);
    try {
      await setApiBaseUrl(baseUrl.trim());
      Alert.alert('Saved', 'API base URL updated.');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleRefresh = async () => {
    try {
      await refreshProfile();
      Alert.alert('Updated', 'Profile & permissions refreshed.');
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.name}>{user?.name || 'User'}</Text>
        <Text style={styles.email}>{user?.email || '-'}</Text>
        <View style={styles.roleWrap}>
          {(user?.roles || []).map((role) => (
            <View key={role} style={styles.roleBadge}>
              <Text style={styles.roleText}>{role}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Backend Server</Text>
        <Text style={styles.hint}>Default: {DEFAULT_API_BASE_URL}</Text>
        <TextInput
          style={styles.input}
          value={baseUrl}
          onChangeText={setBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.btn, styles.btnOutline]}
            onPress={() => setBaseUrl(DEFAULT_API_BASE_URL)}
          >
            <Text style={styles.btnOutlineText}>Reset Default</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.btnPrimary]}
            onPress={handleSaveUrl}
            disabled={savingUrl}
          >
            <Text style={styles.btnPrimaryText}>{savingUrl ? 'Saving...' : 'Save URL'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Active Permissions ({user?.permissions?.length || 0})</Text>
          <TouchableOpacity onPress={handleRefresh} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={18} color={COLORS.accent} />
            <Text style={styles.refreshText}>Sync</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.permGrid}>
          {(user?.permissions || []).map((perm) => (
            <View key={perm} style={styles.permChip}>
              <Text style={styles.permText}>{perm}</Text>
            </View>
          ))}
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  headerCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
  },
  logo: { width: 84, height: 84, marginBottom: 10 },
  name: { fontSize: 20, fontWeight: '700', color: COLORS.primary },
  email: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  roleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  roleBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.primary, marginBottom: 8 },
  hint: { fontSize: 12, color: COLORS.textMuted, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnPrimaryText: { color: COLORS.white, fontWeight: '700' },
  btnOutline: { borderWidth: 1, borderColor: COLORS.border },
  btnOutlineText: { color: COLORS.textSecondary, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  refreshText: { color: COLORS.accent, fontWeight: '600', fontSize: 13 },
  permGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  permChip: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  permText: { fontSize: 11, color: COLORS.accent, fontWeight: '600' },
  logoutBtn: {
    flexDirection: 'row',
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  logoutText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});

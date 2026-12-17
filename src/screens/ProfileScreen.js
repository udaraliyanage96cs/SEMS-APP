import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import appConfig from '../../app.json';

const APP_VERSION = appConfig?.expo?.version || '1.0.0';

export default function ProfileScreen() {
  const { user, isAdmin, apiEnvironment, switchEnvironment, logout } = useAuth();
  const [switching, setSwitching] = useState(false);

  const handleSwitchEnvironment = (targetEnv) => {
    if (targetEnv === apiEnvironment || switching) return;
    const label = targetEnv === 'sandbox' ? 'Sandbox' : 'Live (Production)';
    Alert.alert(
      `Switch to ${label}?`,
      `Switching to ${label} will sign you out so you can log in to the ${label} server.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Switch',
          onPress: async () => {
            setSwitching(true);
            try {
              await switchEnvironment(targetEnv);
            } finally {
              setSwitching(false);
            }
          },
        },
      ]
    );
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
          {apiEnvironment === 'sandbox' && (
            <View style={styles.sandboxBadge}>
              <Text style={styles.sandboxBadgeText}>SANDBOX</Text>
            </View>
          )}
        </View>
      </View>

      {isAdmin && (
        <View style={styles.envCard}>
          <View style={styles.envHeader}>
            <View style={styles.envTitleRow}>
              <Ionicons name="git-branch-outline" size={18} color={COLORS.primary} />
              <Text style={styles.envTitle}>App Environment</Text>
            </View>
            {switching && <ActivityIndicator size="small" color={COLORS.primary} />}
          </View>
          <Text style={styles.envSubtitle}>
            Admin setting to switch between Live and Sandbox servers.
          </Text>
          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                apiEnvironment === 'live' && styles.segmentBtnActiveLive,
              ]}
              onPress={() => handleSwitchEnvironment('live')}
              disabled={switching}
              activeOpacity={0.8}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={apiEnvironment === 'live' ? COLORS.white : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  apiEnvironment === 'live' && styles.segmentTextActive,
                ]}
              >
                Live
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                apiEnvironment === 'sandbox' && styles.segmentBtnActiveSandbox,
              ]}
              onPress={() => handleSwitchEnvironment('sandbox')}
              disabled={switching}
              activeOpacity={0.8}
            >
              <Ionicons
                name="flask-outline"
                size={16}
                color={apiEnvironment === 'sandbox' ? COLORS.white : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.segmentText,
                  apiEnvironment === 'sandbox' && styles.segmentTextActive,
                ]}
              >
                Sandbox
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>

      <Text style={styles.versionText}>Version {APP_VERSION}</Text>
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
  sandboxBadge: {
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sandboxBadgeText: { color: COLORS.warning, fontWeight: '700', fontSize: 12 },
  envCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  envHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  envTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  envTitle: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  envSubtitle: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 4,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  segmentBtnActiveLive: {
    backgroundColor: COLORS.primary,
  },
  segmentBtnActiveSandbox: {
    backgroundColor: COLORS.warning,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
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
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 18,
    fontWeight: '500',
  },
});

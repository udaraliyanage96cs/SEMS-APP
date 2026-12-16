import React from 'react';
import { TouchableOpacity } from 'react-native';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/LoadingScreen';
import LoginScreen from '../screens/LoginScreen';
import ProfileScreen from '../screens/ProfileScreen';
import JobsListScreen from '../screens/jobs/JobsListScreen';
import JobDetailScreen from '../screens/jobs/JobDetailScreen';
import JobFormScreen from '../screens/jobs/JobFormScreen';
import WorkDonesListScreen from '../screens/work_dones/WorkDonesListScreen';
import WorkDoneDetailScreen from '../screens/work_dones/WorkDoneDetailScreen';
import WorkDoneFormScreen from '../screens/work_dones/WorkDoneFormScreen';
import PurchaseOrdersListScreen from '../screens/purchase_orders/PurchaseOrdersListScreen';
import PurchaseOrderDetailScreen from '../screens/purchase_orders/PurchaseOrderDetailScreen';
import PurchaseOrderFormScreen from '../screens/purchase_orders/PurchaseOrderFormScreen';
import BankBalanceScreen from '../screens/bank_balances/BankBalanceScreen';
import AttendanceListScreen from '../screens/attendance/AttendanceListScreen';
import MarkAttendanceScreen from '../screens/attendance/MarkAttendanceScreen';
import CurvedTabBar from '../components/CurvedTabBar';
import { COLORS } from '../theme/colors';

const Stack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const defaultHeaderOptions = {
  headerStyle: { backgroundColor: COLORS.primary },
  headerTintColor: COLORS.white,
  headerTitleStyle: { fontWeight: '700' },
};

function HeaderAccountButton() {
  const navigation = useNavigation();
  return (
    <TouchableOpacity
      onPress={() => navigation.navigate('Account')}
      style={{ paddingHorizontal: 4, paddingVertical: 2 }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityLabel="Account"
    >
      <Ionicons name="person-circle-outline" size={26} color={COLORS.white} />
    </TouchableOpacity>
  );
}

const tabRootHeaderOptions = {
  headerRight: () => <HeaderAccountButton />,
};

function JobsStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="JobsList" component={JobsListScreen} options={{ title: 'Jobs', ...tabRootHeaderOptions }} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job Details' }} />
      <Stack.Screen name="JobForm" component={JobFormScreen} options={{ title: 'Job' }} />
    </Stack.Navigator>
  );
}

function WorkDoneStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="WorkDonesList" component={WorkDonesListScreen} options={{ title: 'Work Done', ...tabRootHeaderOptions }} />
      <Stack.Screen name="WorkDoneDetail" component={WorkDoneDetailScreen} options={{ title: 'Work Done Details' }} />
      <Stack.Screen name="WorkDoneForm" component={WorkDoneFormScreen} options={{ title: 'Work Done' }} />
    </Stack.Navigator>
  );
}

function PurchaseOrderStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="PurchaseOrdersList" component={PurchaseOrdersListScreen} options={{ title: 'Purchase Orders', ...tabRootHeaderOptions }} />
      <Stack.Screen name="PurchaseOrderDetail" component={PurchaseOrderDetailScreen} options={{ title: 'PO Details' }} />
      <Stack.Screen name="PurchaseOrderForm" component={PurchaseOrderFormScreen} options={{ title: 'Purchase Order' }} />
    </Stack.Navigator>
  );
}

function BankBalanceStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="BankBalanceHome" component={BankBalanceScreen} options={{ title: 'Bank Balance', ...tabRootHeaderOptions }} />
    </Stack.Navigator>
  );
}

function AttendanceStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="AttendanceList" component={AttendanceListScreen} options={{ title: 'Attendance', ...tabRootHeaderOptions }} />
      <Stack.Screen name="MarkAttendance" component={MarkAttendanceScreen} options={{ title: 'Scan Attendance' }} />
    </Stack.Navigator>
  );
}

function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} options={{ title: 'Account' }} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  const { hasPermission, hasHrPermission } = useAuth();

  const canJobs = hasPermission('job_management') && hasPermission('view_job_management');
  const canWorkDone = hasPermission('work_done_management') && hasPermission('view_work_done_management');
  const canPO = hasPermission('purchase_order_management') && hasPermission('view_purchase_order_management');
  const canBank = hasPermission('bank_balance_management') && hasPermission('view_bank_balance_management');
  const canAttendance = hasHrPermission('attendance_management') && hasHrPermission('view_attendance_management');
  const hasAnyModuleTab = canJobs || canWorkDone || canPO || canBank || canAttendance;

  return (
    <Tab.Navigator
      tabBar={(props) => <CurvedTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      {canJobs && (
        <Tab.Screen name="JobsTab" component={JobsStack} options={{ title: 'Jobs' }} />
      )}
      {canWorkDone && (
        <Tab.Screen name="WorkDoneTab" component={WorkDoneStack} options={{ title: 'Work Done' }} />
      )}
      {canPO && (
        <Tab.Screen name="PurchaseOrdersTab" component={PurchaseOrderStack} options={{ title: 'POs' }} />
      )}
      {canBank && (
        <Tab.Screen name="BankBalanceTab" component={BankBalanceStack} options={{ title: 'Bank' }} />
      )}
      {canAttendance && (
        <Tab.Screen name="AttendanceTab" component={AttendanceStack} options={{ title: 'Attendance' }} />
      )}
      {!hasAnyModuleTab && (
        <Tab.Screen name="ProfileTab" component={ProfileStack} options={{ title: 'Account' }} />
      )}
    </Tab.Navigator>
  );
}

function AuthenticatedNavigator() {
  return (
    <RootStack.Navigator screenOptions={defaultHeaderOptions}>
      <RootStack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <RootStack.Screen name="Account" component={ProfileScreen} options={{ title: 'Account' }} />
    </RootStack.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen message="Starting SMES..." />;
  }

  return (
    <NavigationContainer>
      {user ? (
        <AuthenticatedNavigator />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}

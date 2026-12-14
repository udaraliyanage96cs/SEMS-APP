import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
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
import { COLORS } from '../theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const defaultHeaderOptions = {
  headerStyle: { backgroundColor: COLORS.primary },
  headerTintColor: COLORS.white,
  headerTitleStyle: { fontWeight: '700' },
};

function JobsStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="JobsList" component={JobsListScreen} options={{ title: 'Jobs' }} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job Details' }} />
      <Stack.Screen name="JobForm" component={JobFormScreen} options={{ title: 'Job' }} />
    </Stack.Navigator>
  );
}

function WorkDoneStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="WorkDonesList" component={WorkDonesListScreen} options={{ title: 'Work Done' }} />
      <Stack.Screen name="WorkDoneDetail" component={WorkDoneDetailScreen} options={{ title: 'Work Done Details' }} />
      <Stack.Screen name="WorkDoneForm" component={WorkDoneFormScreen} options={{ title: 'Work Done' }} />
    </Stack.Navigator>
  );
}

function PurchaseOrderStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="PurchaseOrdersList" component={PurchaseOrdersListScreen} options={{ title: 'Purchase Orders' }} />
      <Stack.Screen name="PurchaseOrderDetail" component={PurchaseOrderDetailScreen} options={{ title: 'PO Details' }} />
      <Stack.Screen name="PurchaseOrderForm" component={PurchaseOrderFormScreen} options={{ title: 'Purchase Order' }} />
    </Stack.Navigator>
  );
}

function BankBalanceStack() {
  return (
    <Stack.Navigator screenOptions={defaultHeaderOptions}>
      <Stack.Screen name="BankBalanceHome" component={BankBalanceScreen} options={{ title: 'Bank Balance' }} />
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
  const { hasPermission } = useAuth();

  const canJobs = hasPermission('job_management') && hasPermission('view_job_management');
  const canWorkDone = hasPermission('work_done_management') && hasPermission('view_work_done_management');
  const canPO = hasPermission('purchase_order_management') && hasPermission('view_purchase_order_management');
  const canBank = hasPermission('bank_balance_management') && hasPermission('view_bank_balance_management');

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName = 'ellipse';
          if (route.name === 'JobsTab') iconName = focused ? 'briefcase' : 'briefcase-outline';
          else if (route.name === 'WorkDoneTab') iconName = focused ? 'checkmark-done-circle' : 'checkmark-done-circle-outline';
          else if (route.name === 'PurchaseOrdersTab') iconName = focused ? 'cart' : 'cart-outline';
          else if (route.name === 'BankBalanceTab') iconName = focused ? 'wallet' : 'wallet-outline';
          else if (route.name === 'ProfileTab') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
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
      <Tab.Screen name="ProfileTab" component={ProfileStack} options={{ title: 'Account' }} />
    </Tab.Navigator>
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
        <MainTabs />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}

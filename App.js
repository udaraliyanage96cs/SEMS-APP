import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import WebAlertHost from './src/components/WebAlertHost';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" backgroundColor="#1F286F" />
        <NavigationBar style="dark" />
        <AppNavigator />
        <WebAlertHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

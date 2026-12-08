import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { ConnectionsModal } from '@/components/menu/ConnectionsModal';
import { EditProfileModal } from '@/components/menu/EditProfileModal';
import { EmailVerificationModal } from '@/components/menu/EmailVerificationModal';
import { MenuDrawerModal } from '@/components/menu/MenuDrawerModal';
import { NotificationsModal } from '@/components/menu/NotificationsModal';
import { SettingsModal } from '@/components/menu/SettingsModal';
import { StartupSplashAnimation } from '@/components/StartupSplashAnimation';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ChecklistProvider } from '@/context/ChecklistContext';
import { AppThemeProvider, useAppTheme } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootShell() {
  const { colorScheme } = useAppTheme();
  const theme = useTheme();
  const { isAuthLoaded, isAuthenticated, user, backendStatus } = useAuth();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        {isAuthLoaded ? (
          !isAuthenticated || !user ? (
            <AuthScreen />
          ) : (
            <ChecklistProvider key={user.id}>
              <AppTabs />
              <MenuDrawerModal />
              <NotificationsModal />
              <EditProfileModal />
              <EmailVerificationModal />
              <SettingsModal />
              <ConnectionsModal />
            </ChecklistProvider>
          )
        ) : null}

        <StartupSplashAnimation ready={isAuthLoaded} backendStatus={backendStatus} />
      </View>
    </ThemeProvider>
  );
}

export default function TabLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  const ready = fontsLoaded || Boolean(fontError) || timedOut;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <AppThemeProvider>
      <AuthProvider>
        <RootShell />
      </AuthProvider>
    </AppThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

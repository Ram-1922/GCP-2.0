import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountryCodeModal, getCountryFlag } from '@/components/menu/CountryCodeModal';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { FontFamily, IosShadow, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
import {
  loginWithPassword,
  requestForgotPasswordOtp,
  requestRegisterOtp,
  resetPasswordWithOtp,
  verifyOtpAndRegister,
} from '@/services/api';

const APP_LOGO = require('@/assets/images/app-logo.png');
const AUTH_BG = require('@/assets/images/auth-bg.png');

type AuthMode = 'signin' | 'register';

export function AuthScreen() {
  const theme = useTheme();
  const { colorScheme, toggleTheme } = useAppTheme();
  const { completeAuth, backendStatus, retryBackendConnection } = useAuth();
  const safeAreaInsets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardInset();

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [forgotPasswordFlow, setForgotPasswordFlow] = useState(false);

  // Sign-In fields (Password only unless Forgot Password is tapped)
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Forgot-Password Email OTP fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetOtpCode, setResetOtpCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetDevOtp, setResetDevOtp] = useState<string | null>(null);
  const [resetPreviewUrl, setResetPreviewUrl] = useState<string | null>(null);

  // Register fields (Compulsory Email OTP)
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [regCountryCode, setRegCountryCode] = useState('+91');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regDevOtp, setRegDevOtp] = useState<string | null>(null);
  const [regPreviewUrl, setRegPreviewUrl] = useState<string | null>(null);

  const [showRegCountryPicker, setShowRegCountryPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setInfoMessage(null);
  };

  const handlePasswordSignIn = async () => {
    resetMessages();
    if (!identifier.trim() || !loginPassword) {
      setError('Please enter your email, User ID, or phone and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithPassword({
        identifier: identifier.trim(),
        password: loginPassword,
      });
      await completeAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendForgotPasswordOtp = async () => {
    resetMessages();
    if (!resetEmail.trim() || !resetEmail.includes('@')) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await requestForgotPasswordOtp({ email: resetEmail.trim() });
      setResetOtpSent(true);
      setResetDevOtp(res.devOtp ?? null);
      setResetPreviewUrl(res.previewUrl ?? null);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send password reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    resetMessages();
    if (!resetOtpCode.trim()) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPasswordWithOtp({
        email: resetEmail.trim(),
        otp: resetOtpCode.trim(),
        newPassword: resetNewPassword,
      });
      setIdentifier(resetEmail.trim());
      setLoginPassword('');
      setForgotPasswordFlow(false);
      setResetOtpSent(false);
      setResetOtpCode('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setResetDevOtp(null);
      setResetPreviewUrl(null);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRegisterOtp = async () => {
    resetMessages();
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 6) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await requestRegisterOtp({
        name: name.trim(),
        shopName: shopName.trim(),
        email: email.trim(),
        countryCode: regCountryCode,
        phoneNumber: regPhone.trim(),
        password: regPassword,
      });
      setRegOtpSent(true);
      setRegDevOtp(res.devOtp ?? null);
      setRegPreviewUrl(res.previewUrl ?? null);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegisterOtp = async () => {
    resetMessages();
    if (!regOtpCode.trim()) {
      setError('Please enter the 6-digit email verification OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyOtpAndRegister({
        name: name.trim(),
        shopName: shopName.trim(),
        email: email.trim(),
        countryCode: regCountryCode,
        phoneNumber: regPhone.trim(),
        password: regPassword,
        otp: regOtpCode.trim(),
      });
      await completeAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground source={AUTH_BG} style={styles.screen} resizeMode="cover">
      <View
        style={[
          styles.bgOverlay,
          {
            backgroundColor:
              colorScheme === 'dark' ? 'rgba(9, 17, 36, 0.84)' : 'rgba(255, 255, 255, 0.04)',
          },
        ]}
      />
      <View style={{ height: safeAreaInsets.top }} />
      <KeyboardAvoidingView
        style={[
          styles.flexContainer,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { marginBottom: keyboardHeight }
            : null,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={[
            styles.content,
            {
              justifyContent: keyboardHeight > 0 ? 'flex-start' : 'center',
              paddingTop: Spacing.two,
              paddingBottom:
                keyboardHeight > 0 ? Spacing.four : safeAreaInsets.bottom + Spacing.five,
            },
          ]}>
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.logoFrame}>
                <Image source={APP_LOGO} style={styles.logoImage} contentFit="contain" />
              </View>
              <View style={styles.heroTextCol}>
                <View style={styles.heroEyebrowPill}>
                  <View style={styles.heroEyebrowDot} />
                  <Text style={styles.heroEyebrow}>CLOUD SYNC & COLLABORATION</Text>
                </View>
                <Text style={styles.heroTitle}>GCP-2.0</Text>
              </View>
              <Pressable
                onPress={toggleTheme}
                style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.8 }]}>
                <Text style={styles.themeBtnText}>
                  {colorScheme === 'dark' ? '☀️ Light' : '🌙 Dark'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.heroDescBox}>
              <Text style={styles.heroSub}>
                Sign in with your password, or create a verified account via Email OTP to sync
                checklists and collaborate with connected partners.
              </Text>
            </View>
            {backendStatus === 'connecting' ? (
              <View style={styles.serverStatusBanner}>
                <ActivityIndicator size="small" color="#67E8F9" />
                <Text style={styles.serverStatusText}>Connecting to server...</Text>
              </View>
            ) : backendStatus === 'offline' ? (
              <Pressable
                onPress={retryBackendConnection}
                style={({ pressed }) => [
                  styles.serverStatusBanner,
                  styles.serverStatusOffline,
                  pressed && { opacity: 0.8 },
                ]}>
                <View style={styles.serverOfflineDot} />
                <Text style={styles.serverStatusText}>
                  Server is waking up or unreachable — Tap to retry
                </Text>
              </Pressable>
            ) : null}
          </View>

        <View
          style={[
            styles.card,
            IosShadow,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}>
          <View
            style={[
              styles.modeTabs,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}>
            <Pressable
              onPress={() => {
                setAuthMode('signin');
                setForgotPasswordFlow(false);
                resetMessages();
              }}
              style={[
                styles.modeTabBtn,
                authMode === 'signin' && {
                  backgroundColor: theme.cardSolid,
                  borderColor: theme.primary,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.modeTabText,
                  {
                    color: authMode === 'signin' ? theme.primary : theme.textSecondary,
                    fontFamily: authMode === 'signin' ? FontFamily.bold : FontFamily.medium,
                  },
                ]}>
                Sign In
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setAuthMode('register');
                setForgotPasswordFlow(false);
                resetMessages();
              }}
              style={[
                styles.modeTabBtn,
                authMode === 'register' && {
                  backgroundColor: theme.cardSolid,
                  borderColor: theme.secondary,
                  borderWidth: 1,
                },
              ]}>
              <Text
                style={[
                  styles.modeTabText,
                  {
                    color: authMode === 'register' ? theme.secondary : theme.textSecondary,
                    fontFamily: authMode === 'register' ? FontFamily.bold : FontFamily.medium,
                  },
                ]}>
                Create Account
              </Text>
            </Pressable>
          </View>

          {authMode === 'signin' ? (
            !forgotPasswordFlow ? (
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Email, User ID (SK-...), or Phone
                  </Text>
                  <TextInput
                    value={identifier}
                    onChangeText={(v) => {
                      setIdentifier(v);
                      resetMessages();
                    }}
                    placeholder="you@shop.com or SK-XXXXXX"
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize="none"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                  />
                </View>

                <View style={styles.field}>
                  <View style={styles.passwordLabelRow}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>Password</Text>
                    <Pressable
                      onPress={() => {
                        setForgotPasswordFlow(true);
                        setResetEmail(identifier.includes('@') ? identifier.trim() : '');
                        setResetOtpSent(false);
                        setResetOtpCode('');
                        resetMessages();
                      }}
                      hitSlop={6}>
                      <Text style={[styles.forgotLinkText, { color: theme.secondary }]}>
                        Forgot Password?
                      </Text>
                    </Pressable>
                  </View>
                  <PasswordInput
                    value={loginPassword}
                    onChangeText={(v) => {
                      setLoginPassword(v);
                      resetMessages();
                    }}
                    placeholder="Enter your password"
                    onSubmitEditing={handlePasswordSignIn}
                  />
                </View>

                {infoMessage ? (
                  <Text style={[styles.infoText, { color: theme.success }]}>{infoMessage}</Text>
                ) : null}
                {error ? (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                ) : null}

                <BlueGradientButton
                  disabled={loading}
                  onPress={handlePasswordSignIn}
                  height={48}
                  borderRadius={Radii.button}
                  style={styles.submitBtnMargin}>
                  {loading ? (
                    <ActivityIndicator color={theme.primaryText} />
                  ) : (
                    <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                      Sign In
                    </Text>
                  )}
                </BlueGradientButton>
              </View>
            ) : (
              <View style={styles.form}>
                <View
                  style={[
                    styles.verifyHeaderBox,
                    { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                  ]}>
                  <Text style={[styles.verifyTitle, { color: theme.secondary }]}>
                    Forgot Password — Email OTP Recovery
                  </Text>
                  <Text style={[styles.verifySub, { color: theme.textSecondary }]}>
                    Verify your registered email with a 6-digit Email OTP to set a new password.
                  </Text>
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Registered Email Address
                  </Text>
                  <TextInput
                    value={resetEmail}
                    onChangeText={(v) => {
                      setResetEmail(v);
                      setResetOtpSent(false);
                      resetMessages();
                    }}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                  />
                </View>

                {resetOtpSent ? (
                  <>
                    <View style={styles.field}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        6-Digit Email OTP
                      </Text>
                      <TextInput
                        value={resetOtpCode}
                        onChangeText={(v) => {
                          setResetOtpCode(v);
                          resetMessages();
                        }}
                        placeholder="Enter 6-digit OTP from email"
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="number-pad"
                        maxLength={6}
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.inputBg,
                            color: theme.text,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                      {resetDevOtp ? (
                        <Pressable
                          onPress={() => setResetOtpCode(resetDevOtp)}
                          style={[
                            styles.otpBanner,
                            { backgroundColor: theme.primaryBg, borderColor: theme.primary },
                          ]}>
                          <Text style={[styles.otpBannerText, { color: theme.primary }]}>
                            Test Fallback OTP: {resetDevOtp} (Tap to fill)
                          </Text>
                        </Pressable>
                      ) : null}
                      {resetPreviewUrl ? (
                        <Pressable
                          onPress={() => Linking.openURL(resetPreviewUrl).catch(() => {})}
                          style={styles.resendLink}>
                          <Text style={[styles.resendLinkText, { color: theme.secondary }]}>
                            Open Test Email Preview ↗
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        New Password (min 6 chars)
                      </Text>
                      <PasswordInput
                        value={resetNewPassword}
                        onChangeText={(v) => {
                          setResetNewPassword(v);
                          resetMessages();
                        }}
                        placeholder="Enter new password"
                      />
                    </View>

                    <View style={styles.field}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Confirm New Password
                      </Text>
                      <PasswordInput
                        value={resetConfirmPassword}
                        onChangeText={(v) => {
                          setResetConfirmPassword(v);
                          resetMessages();
                        }}
                        placeholder="Re-enter new password"
                      />
                    </View>
                  </>
                ) : null}

                {infoMessage ? (
                  <Text style={[styles.infoText, { color: theme.success }]}>{infoMessage}</Text>
                ) : null}
                {error ? (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                ) : null}

                {!resetOtpSent ? (
                  <View style={styles.twoBtnRow}>
                    <Pressable
                      disabled={loading}
                      onPress={() => {
                        setForgotPasswordFlow(false);
                        resetMessages();
                      }}
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Back</Text>
                    </Pressable>

                    <BlueGradientButton
                      disabled={loading}
                      onPress={handleSendForgotPasswordOtp}
                      height={48}
                      borderRadius={Radii.button}
                      style={styles.primaryBtnFlex}>
                      {loading ? (
                        <ActivityIndicator color={theme.primaryText} />
                      ) : (
                        <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                          Send Email OTP
                        </Text>
                      )}
                    </BlueGradientButton>
                  </View>
                ) : (
                  <>
                    <View style={styles.twoBtnRow}>
                      <Pressable
                        disabled={loading}
                        onPress={() => {
                          setForgotPasswordFlow(false);
                          resetMessages();
                        }}
                        style={[
                          styles.secondaryBtn,
                          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                        ]}>
                        <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                          Cancel
                        </Text>
                      </Pressable>

                      <BlueGradientButton
                        disabled={loading}
                        onPress={handleResetPassword}
                        height={48}
                        borderRadius={Radii.button}
                        style={styles.primaryBtnFlex}>
                        {loading ? (
                          <ActivityIndicator color={theme.primaryText} />
                        ) : (
                          <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                            Verify & Reset Password
                          </Text>
                        )}
                      </BlueGradientButton>
                    </View>

                    <Pressable
                      disabled={loading}
                      onPress={handleSendForgotPasswordOtp}
                      style={styles.resendLink}>
                      <Text style={[styles.resendLinkText, { color: theme.secondary }]}>
                        Resend Email OTP
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            )
          ) : (
            <View style={styles.form}>
              {!regOtpSent ? (
                <>
                  <View
                    style={[
                      styles.compulsoryBadge,
                      { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                    ]}>
                    <Text style={[styles.compulsoryText, { color: theme.secondary }]}>
                      Email OTP verification is required to create your account
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>Full Name *</Text>
                    <TextInput
                      value={name}
                      onChangeText={(v) => {
                        setName(v);
                        resetMessages();
                      }}
                      placeholder="Enter your full name"
                      placeholderTextColor={theme.textSecondary}
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          borderColor: theme.border,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      Shop Name (Optional)
                    </Text>
                    <TextInput
                      value={shopName}
                      onChangeText={setShopName}
                      placeholder="e.g., City Mart Groceries"
                      placeholderTextColor={theme.textSecondary}
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          borderColor: theme.border,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      Email Address (Compulsory OTP Verification) *
                    </Text>
                    <TextInput
                      value={email}
                      onChangeText={(v) => {
                        setEmail(v);
                        resetMessages();
                      }}
                      placeholder="you@example.com"
                      placeholderTextColor={theme.textSecondary}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          borderColor: theme.border,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      Phone Number with Country Code *
                    </Text>
                    <View style={styles.phoneRow}>
                      <Pressable
                        onPress={() => setShowRegCountryPicker(true)}
                        style={[
                          styles.ccBtn,
                          { backgroundColor: theme.inputBg, borderColor: theme.border },
                        ]}>
                        <Text style={styles.ccFlag}>{getCountryFlag(regCountryCode)}</Text>
                        <Text style={[styles.ccText, { color: theme.text }]}>
                          {regCountryCode} ▾
                        </Text>
                      </Pressable>
                      <TextInput
                        value={regPhone}
                        onChangeText={(v) => {
                          setRegPhone(v);
                          resetMessages();
                        }}
                        placeholder="9876543210"
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="phone-pad"
                        style={[
                          styles.input,
                          styles.phoneInput,
                          {
                            backgroundColor: theme.inputBg,
                            color: theme.text,
                            borderColor: theme.border,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      Password (min 6 chars) *
                    </Text>
                    <PasswordInput
                      value={regPassword}
                      onChangeText={(v) => {
                        setRegPassword(v);
                        resetMessages();
                      }}
                      placeholder="Create a password"
                    />
                  </View>

                  {error ? (
                    <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                  ) : null}

                  <BlueGradientButton
                    disabled={loading}
                    onPress={handleSendRegisterOtp}
                    height={48}
                    borderRadius={Radii.button}
                    style={styles.submitBtnMargin}>
                    {loading ? (
                      <ActivityIndicator color={theme.primaryText} />
                    ) : (
                      <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                        Send Email OTP & Continue
                      </Text>
                    )}
                  </BlueGradientButton>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.verifyHeaderBox,
                      { backgroundColor: theme.secondaryBg, borderColor: theme.secondaryBorder },
                    ]}>
                    <Text style={[styles.verifyTitle, { color: theme.secondary }]}>
                      Verify {email.trim().toLowerCase()}
                    </Text>
                    <Text style={[styles.verifySub, { color: theme.textSecondary }]}>
                      Enter the 6-digit verification OTP sent to your email to create your account
                      and unique User ID (SK-XXXXXX).
                    </Text>
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.textSecondary }]}>
                      6-Digit Email OTP
                    </Text>
                    <TextInput
                      value={regOtpCode}
                      onChangeText={(v) => {
                        setRegOtpCode(v);
                        resetMessages();
                      }}
                      placeholder="Enter 6-digit Email OTP"
                      placeholderTextColor={theme.textSecondary}
                      keyboardType="number-pad"
                      maxLength={6}
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          borderColor: theme.border,
                        },
                      ]}
                    />
                  </View>

                  {regDevOtp ? (
                    <Pressable
                      onPress={() => setRegOtpCode(regDevOtp)}
                      style={[
                        styles.otpBanner,
                        { backgroundColor: theme.primaryBg, borderColor: theme.primary },
                      ]}>
                      <Text style={[styles.otpBannerText, { color: theme.primary }]}>
                        Test Fallback OTP: {regDevOtp} (Tap to fill)
                      </Text>
                    </Pressable>
                  ) : null}

                  {regPreviewUrl ? (
                    <Pressable
                      onPress={() => Linking.openURL(regPreviewUrl).catch(() => {})}
                      style={styles.resendLink}>
                      <Text style={[styles.resendLinkText, { color: theme.secondary }]}>
                        Open Test Email Preview ↗
                      </Text>
                    </Pressable>
                  ) : null}

                  {infoMessage ? (
                    <Text style={[styles.infoText, { color: theme.success }]}>{infoMessage}</Text>
                  ) : null}
                  {error ? (
                    <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                  ) : null}

                  <View style={styles.twoBtnRow}>
                    <Pressable
                      disabled={loading}
                      onPress={() => {
                        setRegOtpSent(false);
                        resetMessages();
                      }}
                      style={[
                        styles.secondaryBtn,
                        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      ]}>
                      <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Edit Info</Text>
                    </Pressable>

                    <BlueGradientButton
                      disabled={loading}
                      onPress={handleVerifyRegisterOtp}
                      height={48}
                      borderRadius={Radii.button}
                      style={styles.primaryBtnFlex}>
                      {loading ? (
                        <ActivityIndicator color={theme.primaryText} />
                      ) : (
                        <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                          Verify & Create ID
                        </Text>
                      )}
                    </BlueGradientButton>
                  </View>

                  <Pressable
                    disabled={loading}
                    onPress={handleSendRegisterOtp}
                    style={styles.resendLink}>
                    <Text style={[styles.resendLinkText, { color: theme.secondary }]}>
                      Resend Email OTP
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <CountryCodeModal
        visible={showRegCountryPicker}
        selectedCode={regCountryCode}
        onSelect={setRegCountryCode}
        onClose={() => setShowRegCountryPicker(false)}
      />
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bgOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  flexContainer: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    zIndex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  heroCard: {
    paddingVertical: Spacing.one,
    paddingHorizontal: 2,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  logoFrame: {
    width: 50,
    height: 50,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    backgroundColor: '#FFFFFF',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  heroTextCol: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
  },
  heroEyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(8, 145, 178, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.45)',
  },
  heroEyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#67E8F9',
  },
  heroEyebrow: {
    fontFamily: FontFamily.bold,
    fontSize: 9.5,
    letterSpacing: 0.7,
    color: '#ECFEFF',
  },
  heroTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 24,
    letterSpacing: -0.5,
    color: '#FFFFFF',
  },
  themeBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: Radii.chip,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: '#FFFFFF',
    borderWidth: 1,
  },
  themeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: '#0F172A',
  },
  heroDescBox: {
    borderRadius: Radii.inner,
    backgroundColor: 'rgba(8, 22, 54, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.28)',
    borderLeftWidth: 3,
    borderLeftColor: '#22D3EE',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  heroSub: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(241, 245, 249, 0.94)',
  },
  serverStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.inner,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.4)',
  },
  serverStatusOffline: {
    backgroundColor: 'rgba(127, 29, 29, 0.65)',
    borderColor: 'rgba(252, 165, 165, 0.5)',
  },
  serverOfflineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FCA5A5',
  },
  serverStatusText: {
    flex: 1,
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    color: '#F8FAFC',
  },
  card: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: Spacing.three + 2,
    gap: 14,
  },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeTabBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabText: {
    fontSize: 14,
  },
  form: {
    gap: 12,
  },
  compulsoryBadge: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  compulsoryText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  field: {
    gap: 6,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  forgotLinkText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    height: 46,
    borderRadius: Radii.input,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ccBtn: {
    height: 46,
    minWidth: 94,
    paddingHorizontal: 10,
    borderRadius: Radii.input,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  ccFlag: {
    fontSize: 16,
  },
  ccText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  phoneInput: {
    flex: 1,
  },
  otpBanner: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  otpBannerText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  verifyHeaderBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  verifyTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  verifySub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  infoText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  submitBtnMargin: {
    marginTop: 4,
  },
  primaryBtnFlex: {
    flex: 1.4,
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  twoBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  resendLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  resendLinkText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
});

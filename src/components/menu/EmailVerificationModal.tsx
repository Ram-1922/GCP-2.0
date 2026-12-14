import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { KeyboardModalShell } from '@/components/ui/KeyboardModalShell';
import { OtpCodeInput } from '@/components/ui/OtpCodeInput';
import { FontFamily, Radii } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { confirmEmailVerificationOtp, sendEmailVerificationOtp } from '@/services/api';

export function EmailVerificationModal() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const { user, activeMenuModal, closeMenuModal, setUserProfile } = useAuth();

  const visible = activeMenuModal === 'email-verification' && Boolean(user);

  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && user) {
      setEmail(user.email);
      setOtpSent(false);
      setOtpCode('');
      setDevOtp(null);
      setPreviewUrl(null);
      setError(null);
      setStatusMsg(null);
    }
  }, [visible, user]);

  if (!user) return null;

  const normalizedEnteredEmail = email.trim().toLowerCase();
  const isEmailAlreadyVerified =
    Boolean(user.emailVerified) && normalizedEnteredEmail === user.email.toLowerCase();

  const handleSendOtp = async () => {
    setError(null);
    setStatusMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address first.');
      return;
    }

    setLoading(true);
    try {
      const res = await sendEmailVerificationOtp({ email: email.trim() });
      setOtpSent(true);
      setDevOtp(res.devOtp ?? null);
      setPreviewUrl(res.previewUrl ?? null);
      setStatusMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send verification email OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    setStatusMsg(null);
    const cleanedOtp = otpCode.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Please enter the 6-digit email OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await confirmEmailVerificationOtp({
        email: email.trim(),
        otp: cleanedOtp,
      });
      setUserProfile(res.user);
      setOtpSent(false);
      setOtpCode('');
      setDevOtp(null);
      setPreviewUrl(null);
      setStatusMsg(res.message || 'Email verified successfully!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardModalShell
      visible={visible}
      onClose={closeMenuModal}
      maxWidth={440}
      maxHeightRatio={0.88}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Icon3D name="email" size="sm" tone="slate" />
          <Text style={[styles.title, { color: theme.text }]}>Email Verification</Text>
        </View>
        <Pressable
          onPress={closeMenuModal}
          style={({ pressed }) => [pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Close email verification">
          <Icon3D name="close" size="sm" tone="stone" />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}>
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: isEmailAlreadyVerified ? theme.successBg : theme.warningBg,
                  borderColor: isEmailAlreadyVerified ? theme.success : theme.warning,
                },
              ]}>
              <Icon3D
                name={isEmailAlreadyVerified ? 'check' : 'clock'}
                size="sm"
                tone={isEmailAlreadyVerified ? 'sage' : 'amber'}
              />
              <View style={styles.statusTextCol}>
                <Text
                  style={[
                    styles.statusTitle,
                    { color: isEmailAlreadyVerified ? theme.success : theme.warning },
                  ]}>
                  {isEmailAlreadyVerified ? 'Email Verified' : 'Verification Pending'}
                </Text>
                <Text style={[styles.statusSub, { color: theme.textSecondary }]}>
                  {isEmailAlreadyVerified
                    ? `${user.email} is verified.`
                    : 'Verify your email address using a 6-digit verification code.'}
                </Text>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setOtpSent(false);
                  setError(null);
                }}
                placeholder="you@example.com"
                placeholderTextColor={theme.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.modalInputBg,
                    color: theme.text,
                    borderColor: theme.inputBorder,
                  },
                ]}
              />
            </View>

            {!otpSent ? (
              <BlueGradientButton
                disabled={loading}
                onPress={handleSendOtp}
                height={46}
                borderRadius={Radii.button}>
                {loading ? (
                  <ActivityIndicator color={theme.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                    {isEmailAlreadyVerified
                      ? 'Re-verify Email with OTP'
                      : 'Send Verification OTP'}
                  </Text>
                )}
              </BlueGradientButton>
            ) : (
              <View style={styles.otpVerifyCol}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Enter 6-Digit Email OTP
                </Text>
                <OtpCodeInput
                  value={otpCode}
                  onChangeText={(code) => {
                    setOtpCode(code);
                    if (error) setError(null);
                  }}
                  editable={!loading}
                  hasError={Boolean(error)}
                />
                {devOtp ? (
                  <Pressable
                    onPress={() => setOtpCode(devOtp)}
                    style={[
                      styles.devOtpPill,
                      { backgroundColor: theme.primaryBg, borderColor: theme.primary },
                    ]}>
                    <Text style={[styles.devOtpText, { color: theme.deepSlate }]}>
                      Test OTP: {devOtp} (Tap to fill)
                    </Text>
                  </Pressable>
                ) : null}
                {previewUrl ? (
                  <Pressable
                    onPress={() => Linking.openURL(previewUrl).catch(() => {})}
                    style={styles.previewLink}>
                    <Text style={[styles.previewLinkText, { color: theme.accent }]}>
                      Open Email Preview ↗
                    </Text>
                  </Pressable>
                ) : null}
                <View style={styles.twoBtnRow}>
                  <Pressable
                    disabled={loading}
                    onPress={handleSendOtp}
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: theme.lightBlue, borderColor: theme.secondaryBorder },
                    ]}>
                    <Text style={[styles.secondaryBtnText, { color: theme.deepSlate }]}>Resend</Text>
                  </Pressable>
                  <Pressable
                    disabled={loading}
                    onPress={handleVerifyOtp}
                    style={[styles.verifyConfirmBtn, { backgroundColor: theme.success }]}>
                    {loading ? (
                      <ActivityIndicator color={isDark ? '#101820' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.primaryBtnText,
                          { color: isDark ? '#101820' : '#FFFFFF' },
                        ]}>
                        Verify Email OTP
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            )}

            {statusMsg ? (
              <Text style={[styles.statusText, { color: theme.success }]}>{statusMsg}</Text>
            ) : null}
            {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}
      </ScrollView>
    </KeyboardModalShell>
  );
}

const styles = StyleSheet.create({
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 19,
  },
  body: {
    gap: 12,
    paddingBottom: 8,
  },
  statusCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusTextCol: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  statusSub: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  field: {
    gap: 6,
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
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  otpVerifyCol: {
    gap: 10,
  },
  devOtpPill: {
    borderRadius: Radii.badge,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  devOtpText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  previewLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  previewLinkText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  twoBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radii.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  verifyConfirmBtn: {
    flex: 1.5,
    height: 44,
    borderRadius: Radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.78,
  },
});

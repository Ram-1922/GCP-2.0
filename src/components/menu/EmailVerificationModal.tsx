import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
import { confirmEmailVerificationOtp, sendEmailVerificationOtp } from '@/services/api';

export function EmailVerificationModal() {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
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
    if (!otpCode.trim()) {
      setError('Please enter the 6-digit email OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await confirmEmailVerificationOtp({
        email: email.trim(),
        otp: otpCode.trim(),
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeMenuModal}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' && keyboardHeight > 0
            ? { paddingBottom: keyboardHeight + Spacing.two }
            : null,
        ]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenuModal} />
        <View
          style={[
            styles.card,
            IosShadow,
            { backgroundColor: theme.cardSolid, borderColor: theme.border },
          ]}>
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

            {!otpSent ? (
              <Pressable
                disabled={loading}
                onPress={handleSendOtp}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: theme.primary },
                  (pressed || loading) && styles.pressed,
                ]}>
                {loading ? (
                  <ActivityIndicator color={theme.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                    {isEmailAlreadyVerified
                      ? 'Re-verify Email with OTP'
                      : 'Send Verification OTP'}
                  </Text>
                )}
              </Pressable>
            ) : (
              <View style={styles.otpVerifyCol}>
                <TextInput
                  value={otpCode}
                  onChangeText={setOtpCode}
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
                {devOtp ? (
                  <Pressable
                    onPress={() => setOtpCode(devOtp)}
                    style={[
                      styles.devOtpPill,
                      { backgroundColor: theme.primaryBg, borderColor: theme.primary },
                    ]}>
                    <Text style={[styles.devOtpText, { color: theme.primary }]}>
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
                      { backgroundColor: theme.inputBg, borderColor: theme.border },
                    ]}>
                    <Text style={[styles.secondaryBtnText, { color: theme.text }]}>Resend</Text>
                  </Pressable>
                  <Pressable
                    disabled={loading}
                    onPress={handleVerifyOtp}
                    style={[styles.verifyConfirmBtn, { backgroundColor: theme.success }]}>
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 12,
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
    borderRadius: 10,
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
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  primaryBtn: {
    height: 46,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  otpVerifyCol: {
    gap: 10,
  },
  devOtpPill: {
    borderRadius: 8,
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
    borderRadius: 9,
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
    borderRadius: 9,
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

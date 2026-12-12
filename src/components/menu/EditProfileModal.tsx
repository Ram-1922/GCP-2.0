import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  CountryCodeModal,
  getCountryFlag,
  getPhoneDigitRule,
  sanitizePhoneDigits,
  validatePhoneDigits,
} from '@/components/menu/CountryCodeModal';
import { UserAvatar } from '@/components/menu/UserAvatar';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useNetwork } from '@/context/NetworkContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';

export function EditProfileModal() {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const { isOffline } = useNetwork();
  const { user, activeMenuModal, closeMenuModal, updateProfile } = useAuth();

  const visible = activeMenuModal === 'edit-profile' && Boolean(user);

  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible && user) {
      setName(user.name);
      setShopName(user.shopName || '');
      setProfilePhoto(user.profilePhoto || null);
      setEmail(user.email);
      const nextCountry = user.countryCode || '+91';
      setCountryCode(nextCountry);
      setPhoneNumber(sanitizePhoneDigits(user.phoneNumber || '', nextCountry));
      setError(null);
      setStatusMsg(null);
    } else if (!visible) {
      setName('');
      setShopName('');
      setProfilePhoto(null);
      setEmail('');
      setPhoneNumber('');
      setError(null);
      setStatusMsg(null);
    }
  }, [visible, user?.id, user]);

  if (!user) return null;

  const handlePickPhoto = async (source: 'library' | 'camera') => {
    setError(null);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setError('Camera permission is required to take a profile photo.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.45,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          const dataUri = asset.base64
            ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
            : asset.uri;
          setProfilePhoto(dataUri);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError('Photo library permission is required to choose a profile photo.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.45,
          base64: true,
        });
        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          const dataUri = asset.base64
            ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
            : asset.uri;
          setProfilePhoto(dataUri);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to select photo.');
    }
  };

  const handleSaveProfile = async () => {
    setError(null);
    setStatusMsg(null);

    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    const phoneCheck = validatePhoneDigits(phoneNumber, countryCode);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Please enter a valid phone number.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        shopName: shopName.trim(),
        profilePhoto,
        email: email.trim(),
        countryCode,
        phoneNumber: phoneCheck.digits,
      });
      setStatusMsg(
        isOffline
          ? 'Saved offline — will upload when back online.'
          : 'Profile updated successfully.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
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
              <Icon3D name="user" size="sm" tone="plum" />
              <Text style={[styles.title, { color: theme.text }]}>Edit Profile</Text>
            </View>
            <Pressable
              onPress={closeMenuModal}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close edit profile">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}>
            {/* Profile Photo Picker */}
            <View
              style={[
                styles.photoBox,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
              ]}>
              <UserAvatar name={name || user.name} photo={profilePhoto} size={64} />
              <View style={styles.photoActionsCol}>
                <Text style={[styles.photoLabel, { color: theme.text }]}>Profile Photo</Text>
                <View style={styles.photoButtonsRow}>
                  <Pressable
                    onPress={() => handlePickPhoto('library')}
                    style={({ pressed }) => [
                      styles.photoChipBtn,
                      { backgroundColor: theme.primaryBg, borderColor: theme.primary },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.photoChipText, { color: theme.primary }]}>Gallery</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handlePickPhoto('camera')}
                    style={({ pressed }) => [
                      styles.photoChipBtn,
                      { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.photoChipText, { color: theme.text }]}>Camera</Text>
                  </Pressable>
                  {profilePhoto ? (
                    <Pressable
                      onPress={() => setProfilePhoto(null)}
                      style={({ pressed }) => [
                        styles.photoChipBtn,
                        { backgroundColor: theme.dangerBg, borderColor: theme.danger },
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[styles.photoChipText, { color: theme.danger }]}>Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            <View
              style={[
                styles.idBox,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
              ]}>
              <Text style={[styles.idLabel, { color: theme.textSecondary }]}>Account ID</Text>
              <Text style={[styles.idValue, { color: theme.primary }]} selectable>
                {user.userCode}
              </Text>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Your Name *</Text>
              <TextInput
                value={name}
                onChangeText={setName}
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
              <Text style={[styles.label, { color: theme.textSecondary }]}>Shop Name</Text>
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
              <Text style={[styles.label, { color: theme.textSecondary }]}>Email Address *</Text>
              <TextInput
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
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

            <View style={styles.field}>
              {(() => {
                const phoneRule = getPhoneDigitRule(countryCode);
                const digitCount = phoneNumber.length;
                const isLengthValid =
                  digitCount >= phoneRule.minDigits && digitCount <= phoneRule.maxDigits;
                return (
                  <>
                    <View style={styles.phoneLabelRow}>
                      <Text style={[styles.label, { color: theme.textSecondary }]}>
                        Phone Number (with Country Code)
                      </Text>
                      <Text
                        style={[
                          styles.digitCountText,
                          {
                            color:
                              digitCount === 0
                                ? theme.textSecondary
                                : isLengthValid
                                  ? theme.success
                                  : theme.warning,
                          },
                        ]}>
                        {digitCount}/{phoneRule.label}
                      </Text>
                    </View>

                    <View style={styles.phoneRow}>
                      <Pressable
                        onPress={() => setShowCountryPicker(true)}
                        style={[
                          styles.ccBtn,
                          { backgroundColor: theme.inputBg, borderColor: theme.border },
                        ]}>
                        <Text style={styles.ccFlag}>{getCountryFlag(countryCode)}</Text>
                        <Text style={[styles.ccText, { color: theme.text }]}>{countryCode} ▾</Text>
                      </Pressable>
                      <TextInput
                        value={phoneNumber}
                        onChangeText={(v) => {
                          setPhoneNumber(sanitizePhoneDigits(v, countryCode));
                          setError(null);
                        }}
                        placeholder={phoneRule.placeholder}
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="number-pad"
                        maxLength={phoneRule.maxDigits}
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
                  </>
                );
              })()}
            </View>

            {statusMsg ? (
              <Text style={[styles.statusText, { color: theme.success }]}>{statusMsg}</Text>
            ) : null}
            {error ? <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text> : null}

            <BlueGradientButton
              disabled={saving}
              onPress={handleSaveProfile}
              height={48}
              borderRadius={Radii.button}
              style={styles.saveBtnSpacing}>
              {saving ? (
                <ActivityIndicator color={theme.primaryText} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: theme.primaryText }]}>
                  Save Profile Changes
                </Text>
              )}
            </BlueGradientButton>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <CountryCodeModal
        visible={showCountryPicker}
        selectedCode={countryCode}
        onSelect={(nextCode) => {
          setCountryCode(nextCode);
          setPhoneNumber((prev) => sanitizePhoneDigits(prev, nextCode));
          setError(null);
        }}
        onClose={() => setShowCountryPicker(false)}
      />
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
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: Radii.modal,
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
  photoBox: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  photoActionsCol: {
    flex: 1,
    gap: 8,
  },
  photoLabel: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  photoChipBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.chip,
    borderWidth: 1,
  },
  photoChipText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  idBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  idLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  idValue: {
    fontFamily: FontFamily.extrabold,
    fontSize: 15,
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
  phoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  phoneLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  digitCountText: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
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
  saveBtnSpacing: {
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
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

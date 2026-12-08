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

import { ConnectionPermissionCard } from '@/components/menu/ConnectionPermissionCard';
import { UserAvatar } from '@/components/menu/UserAvatar';
import { Icon3D } from '@/components/ui/Icon3D';
import { FontFamily, IosShadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useChecklistContext } from '@/context/ChecklistContext';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { useTheme } from '@/hooks/use-theme';
import { sendConnectionInvite } from '@/services/api';

export function ConnectionsModal() {
  const theme = useTheme();
  const keyboardHeight = useKeyboardInset();
  const {
    user,
    activeMenuModal,
    closeMenuModal,
    incomingConnections,
    outgoingConnections,
    refreshConnections,
    switchWorkspace,
  } = useAuth();
  const { ownChecklists } = useChecklistContext();

  const visible = activeMenuModal === 'connections' && Boolean(user);

  const [connectorCode, setConnectorCode] = useState('');
  const [connectorEmail, setConnectorEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      refreshConnections();
      setInviteError(null);
      setInviteSuccess(null);
    }
  }, [visible, refreshConnections]);

  if (!user) return null;

  const handleSendInvite = async () => {
    setInviteError(null);
    setInviteSuccess(null);
    if (!connectorCode.trim() || !connectorEmail.trim()) {
      setInviteError('Please enter both the connector User ID and Email.');
      return;
    }

    setSending(true);
    try {
      await sendConnectionInvite({
        connectorCode: connectorCode.trim(),
        connectorEmail: connectorEmail.trim(),
      });
      setConnectorCode('');
      setConnectorEmail('');
      setInviteSuccess('Connection invite sent! Waiting for the user to approve.');
      await refreshConnections();
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to send invite.');
    } finally {
      setSending(false);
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
              <Icon3D name="connections" size="sm" tone="terracotta" />
              <Text style={[styles.title, { color: theme.text }]}>Connections & Permissions</Text>
            </View>
            <Pressable
              onPress={closeMenuModal}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close connections">
              <Icon3D name="close" size="sm" tone="stone" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollBody}>
            {/* Shareable Identity Box */}
            <View
              style={[
                styles.myInfoCard,
                { backgroundColor: theme.primaryBg, borderColor: theme.primary },
              ]}>
              <Text style={[styles.myInfoEyebrow, { color: theme.primary }]}>
                SHARE YOUR ID & EMAIL TO RECEIVE INVITES
              </Text>
              <Text style={[styles.myInfoMain, { color: theme.text }]} selectable>
                ID: {user.userCode}  •  {user.email}
              </Text>
            </View>

            {/* Send Connection Invite */}
            <View
              style={[
                styles.inviteCard,
                { backgroundColor: theme.inputBg, borderColor: theme.border },
              ]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Connect with Another User
              </Text>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Connector User ID *
                </Text>
                <TextInput
                  value={connectorCode}
                  onChangeText={(v) => {
                    setConnectorCode(v);
                    setInviteError(null);
                  }}
                  placeholder="e.g., SK-ABC123"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="characters"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.card,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Connector Email *
                </Text>
                <TextInput
                  value={connectorEmail}
                  onChangeText={(v) => {
                    setConnectorEmail(v);
                    setInviteError(null);
                  }}
                  placeholder="partner@shop.com"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.card,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                />
              </View>

              {inviteError ? (
                <Text style={[styles.errorText, { color: theme.danger }]}>{inviteError}</Text>
              ) : null}
              {inviteSuccess ? (
                <Text style={[styles.successText, { color: theme.success }]}>{inviteSuccess}</Text>
              ) : null}

              <Pressable
                disabled={sending}
                onPress={handleSendInvite}
                style={({ pressed }) => [
                  styles.sendInviteBtn,
                  { backgroundColor: theme.primary },
                  (pressed || sending) && styles.pressed,
                ]}>
                {sending ? (
                  <ActivityIndicator color={theme.primaryText} />
                ) : (
                  <Text style={[styles.sendInviteText, { color: theme.primaryText }]}>
                    Send Connection Invite
                  </Text>
                )}
              </Pressable>
            </View>

            {/* Incoming Invites & People Connected to You (with Permission Dropdown) */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Incoming Invites & Access Control ({incomingConnections.length})
              </Text>
              {incomingConnections.length === 0 ? (
                <Text style={[styles.emptySmall, { color: theme.textSecondary }]}>
                  No one has requested access to your checklists yet.
                </Text>
              ) : (
                incomingConnections.map((conn) => (
                  <ConnectionPermissionCard
                    key={conn.id}
                    connection={conn}
                    ownChecklists={ownChecklists}
                    onUpdated={refreshConnections}
                    defaultExpanded={false}
                  />
                ))
              )}
            </View>

            {/* Outgoing Invites / Connected Workspaces */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Your Sent Invites & Connected Workspaces ({outgoingConnections.length})
              </Text>
              {outgoingConnections.length === 0 ? (
                <Text style={[styles.emptySmall, { color: theme.textSecondary }]}>
                  You have not sent any connection invites yet.
                </Text>
              ) : (
                outgoingConnections.map((conn) => {
                  const isApproved = conn.status === 'approved';
                  return (
                    <Pressable
                      key={conn.id}
                      disabled={!isApproved}
                      onPress={() => {
                        if (!isApproved) return;
                        switchWorkspace(conn.recipient.id);
                        closeMenuModal();
                      }}
                      style={({ pressed }) => [
                        styles.outgoingCard,
                        {
                          backgroundColor: theme.inputBg,
                          borderColor: isApproved ? theme.primary : theme.border,
                        },
                        isApproved && pressed && styles.pressed,
                      ]}>
                      <View style={styles.connTop}>
                        <UserAvatar
                          name={conn.recipient.name}
                          photo={conn.recipient.profilePhoto}
                          size={40}
                        />
                        <View style={styles.connInfo}>
                          <Text style={[styles.connName, { color: theme.text }]} numberOfLines={1}>
                            {conn.recipient.name}
                            {conn.recipient.shopName ? ` (${conn.recipient.shopName})` : ''}
                          </Text>
                          <Text
                            style={[styles.connMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            {conn.recipient.userCode} • {conn.recipient.email}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor:
                                conn.status === 'approved'
                                  ? theme.successBg
                                  : conn.status === 'rejected'
                                    ? theme.dangerBg
                                    : theme.warningBg,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.statusBadgeText,
                              {
                                color:
                                  conn.status === 'approved'
                                    ? theme.success
                                    : conn.status === 'rejected'
                                      ? theme.danger
                                      : theme.warning,
                              },
                            ]}>
                            {conn.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      {isApproved ? (
                        <Text style={[styles.openWorkspaceHint, { color: theme.primary }]}>
                          Tap card to open {conn.recipient.name}'s workspace ›
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </View>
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
    maxWidth: 500,
    maxHeight: '90%',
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
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 10,
  },
  myInfoCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 3,
  },
  myInfoEyebrow: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  myInfoMain: {
    fontFamily: FontFamily.extrabold,
    fontSize: 13,
  },
  inviteCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  field: {
    gap: 5,
  },
  label: {
    fontFamily: FontFamily.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    height: 44,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  errorText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  successText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
  sendInviteBtn: {
    height: 44,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendInviteText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  sectionBlock: {
    gap: 10,
  },
  emptySmall: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
  },
  outgoingCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  connTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  connInfo: {
    flex: 1,
    gap: 2,
  },
  connName: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  connMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  openWorkspaceHint: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    textAlign: 'right',
  },
  pressed: {
    opacity: 0.78,
  },
});

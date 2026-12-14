import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { UserAvatar } from '@/components/menu/UserAvatar';
import { BlueGradientButton } from '@/components/ui/BlueGradientButton';
import { Icon3D } from '@/components/ui/Icon3D';
import { KeyboardModalShell } from '@/components/ui/KeyboardModalShell';
import { FontFamily, Radii } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { sendConnectionInvite } from '@/services/api';
import { ConnectedMemberRecord } from '@/types/checklist';

export function ConnectionsModal() {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const {
    user,
    activeMenuModal,
    highlightedConnectionId,
    closeMenuModal,
    incomingConnections,
    outgoingConnections,
    connectedMembers,
    respondToConnection,
    removeConnection,
    refreshConnections,
  } = useAuth();

  const visible = activeMenuModal === 'connections' && Boolean(user);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [connectorCode, setConnectorCode] = useState('');
  const [sending, setSending] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      refreshConnections();
      setInviteError(null);
      setInviteSuccess(null);
      if (highlightedConnectionId) {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }
    }
  }, [visible, highlightedConnectionId, refreshConnections]);

  const pendingIncoming = useMemo(() => {
    const list = incomingConnections.filter((c) => c.status === 'pending');
    if (!highlightedConnectionId) return list;
    return [...list].sort((a, b) => {
      if (a.id === highlightedConnectionId) return -1;
      if (b.id === highlightedConnectionId) return 1;
      return 0;
    });
  }, [incomingConnections, highlightedConnectionId]);

  const pendingOutgoing = useMemo(
    () => outgoingConnections.filter((c) => c.status !== 'approved'),
    [outgoingConnections]
  );

  if (!user) return null;

  const handleSendInvite = async () => {
    setInviteError(null);
    setInviteSuccess(null);
    if (!connectorCode.trim()) {
      setInviteError('Please enter a User ID (e.g., SK-ABC123).');
      return;
    }

    setSending(true);
    try {
      const res = await sendConnectionInvite({
        connectorCode: connectorCode.trim().toUpperCase(),
      });
      setConnectorCode('');
      setInviteSuccess(
        res.autoApproved
          ? 'Connected! You can now add them inside any checklist Group.'
          : 'Connection request sent! They can approve it from their notifications or Connections.'
      );
      await refreshConnections();
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to add connection.');
    } finally {
      setSending(false);
    }
  };

  const handleApproveRequest = async (connectionId: string, name: string) => {
    setInviteError(null);
    setInviteSuccess(null);
    setApprovingId(connectionId);
    try {
      await respondToConnection(connectionId, 'approved');
      setInviteSuccess(`Approved ${name}! You can now add them inside any checklist Group.`);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to approve request.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveConnectedMember = (member: ConnectedMemberRecord) => {
    if (Platform.OS === 'web') {
      removeConnection(member.connectionId).catch(() => {});
      return;
    }
    Alert.alert(
      'Remove Connection',
      `Remove ${member.user.name} (${member.user.userCode}) from your Connections?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeConnection(member.connectionId).catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <KeyboardModalShell
      visible={visible}
      onClose={closeMenuModal}
      maxWidth={500}
      maxHeightRatio={0.9}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Icon3D name="connections" size="sm" tone="terracotta" />
          <Text style={[styles.title, { color: theme.text }]}>Connections</Text>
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
        ref={scrollViewRef}
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollBody}>
        {/* Shareable Identity Box */}
        <View
          style={[
            styles.myInfoCard,
            { backgroundColor: theme.primaryBg, borderColor: theme.secondaryBorder },
          ]}>
          <Text style={[styles.myInfoEyebrow, { color: theme.deepSlate }]}>
            YOUR USER ID (SHARE TO CONNECT)
          </Text>
          <Text style={[styles.myInfoMain, { color: theme.text }]} selectable>
            ID: {user.userCode}
          </Text>
        </View>

        {inviteSuccess ? (
          <View
            style={[
              styles.feedbackBanner,
              { backgroundColor: theme.successBg, borderColor: theme.cashGreenBorder },
            ]}>
            <Text style={[styles.successText, { color: theme.success }]}>{inviteSuccess}</Text>
          </View>
        ) : null}

        {/* Pending Incoming Requests */}
        {pendingIncoming.length > 0 ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Incoming Requests ({pendingIncoming.length})
            </Text>
            {pendingIncoming.map((conn) => {
              const isHighlighted = highlightedConnectionId === conn.id;
              const isApproving = approvingId === conn.id;
              return (
                <View
                  key={conn.id}
                  style={[
                    styles.memberCard,
                    {
                      backgroundColor: isHighlighted ? theme.primaryBg : theme.elevatedSurface,
                      borderColor: isHighlighted ? theme.primary : theme.border,
                      borderWidth: isHighlighted ? 1.5 : 1,
                    },
                  ]}>
                  <View style={styles.connTop}>
                    <UserAvatar
                      name={conn.requester.name}
                      photo={conn.requester.profilePhoto}
                      size={40}
                    />
                    <View style={styles.connInfo}>
                      <View style={styles.nameWithPillRow}>
                        <Text style={[styles.connName, { color: theme.text }]} numberOfLines={1}>
                          {conn.requester.name}
                          {conn.requester.shopName ? ` (${conn.requester.shopName})` : ''}
                        </Text>
                        {isHighlighted ? (
                          <View style={[styles.newReqPill, { backgroundColor: theme.primary }]}>
                            <Text style={[styles.newReqPillText, { color: theme.primaryText }]}>
                              NEW
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[styles.connMeta, { color: theme.textSecondary }]}
                        numberOfLines={1}>
                        ID: {conn.requester.userCode} • Request from user
                      </Text>
                    </View>
                  </View>
                  <View style={styles.requestActionsRow}>
                    <Pressable
                      disabled={isApproving}
                      onPress={() => handleApproveRequest(conn.id, conn.requester.name)}
                      style={({ pressed }) => [
                        styles.approveBtn,
                        { backgroundColor: theme.success },
                        pressed && styles.pressed,
                      ]}>
                      {isApproving ? (
                        <ActivityIndicator
                          size="small"
                          color={isDark ? '#101820' : '#FFFFFF'}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.approveBtnText,
                            { color: isDark ? '#101820' : '#FFFFFF' },
                          ]}>
                          Approve
                        </Text>
                      )}
                    </Pressable>
                    <Pressable
                      disabled={isApproving}
                      onPress={() => respondToConnection(conn.id, 'rejected')}
                      style={({ pressed }) => [
                        styles.declineBtn,
                        { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[styles.declineBtnText, { color: theme.dangerText }]}>
                        Decline
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Add Connection by User ID */}
        <View
          style={[
            styles.inviteCard,
            { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
          ]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Add Connection by User ID
          </Text>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>User ID *</Text>
            <TextInput
              value={connectorCode}
              onChangeText={(v) => {
                setConnectorCode(v);
                setInviteError(null);
              }}
              placeholder="e.g., SK-ABC123"
              placeholderTextColor={theme.placeholder}
              autoCapitalize="characters"
              returnKeyType="done"
              onSubmitEditing={handleSendInvite}
              style={[
                styles.input,
                {
                  backgroundColor: theme.cardSolid,
                  color: theme.text,
                  borderColor: theme.inputBorder,
                },
              ]}
            />
          </View>

          {inviteError ? (
            <Text style={[styles.errorText, { color: theme.dangerText }]}>{inviteError}</Text>
          ) : null}

          <BlueGradientButton
            disabled={sending}
            onPress={handleSendInvite}
            height={44}
            borderRadius={Radii.button}>
            {sending ? (
              <ActivityIndicator color={theme.primaryText} />
            ) : (
              <Text style={[styles.sendInviteText, { color: theme.primaryText }]}>
                Add Connection
              </Text>
            )}
          </BlueGradientButton>
        </View>

        {/* Connected Members List (Common Connectors: Add / Remove only) */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Connected Members ({connectedMembers.length})
          </Text>
          <Text style={[styles.sectionHint, { color: theme.textSecondary }]}>
            Connected users are shared across the app. Manage checklist access and permissions
            inside each checklist&apos;s Group settings.
          </Text>

          {connectedMembers.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
              ]}>
              <Text style={[styles.emptySmall, { color: theme.textSecondary }]}>
                No connected members yet. Enter someone&apos;s User ID above to connect.
              </Text>
            </View>
          ) : (
            connectedMembers.map((member) => (
              <View
                key={member.connectionId}
                style={[
                  styles.memberCard,
                  {
                    backgroundColor: theme.elevatedSurface,
                    borderColor: theme.border,
                  },
                ]}>
                <View style={styles.connTop}>
                  <UserAvatar
                    name={member.user.name}
                    photo={member.user.profilePhoto}
                    size={40}
                  />
                  <View style={styles.connInfo}>
                    <Text style={[styles.connName, { color: theme.text }]} numberOfLines={1}>
                      {member.user.name}
                      {member.user.shopName ? ` (${member.user.shopName})` : ''}
                    </Text>
                    <Text
                      style={[styles.connMeta, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      ID: {member.user.userCode}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => handleRemoveConnectedMember(member)}
                    style={({ pressed }) => [
                      styles.removeBtn,
                      { backgroundColor: theme.dangerBg, borderColor: theme.dangerSoft },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.removeBtnText, { color: theme.dangerText }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Sent Requests (Pending / Rejected) */}
        {pendingOutgoing.length > 0 ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Sent Requests ({pendingOutgoing.length})
            </Text>
            {pendingOutgoing.map((conn) => (
              <View
                key={conn.id}
                style={[
                  styles.memberCard,
                  { backgroundColor: theme.elevatedSurface, borderColor: theme.border },
                ]}>
                <View style={styles.connTop}>
                  <UserAvatar
                    name={conn.recipient.name}
                    photo={conn.recipient.profilePhoto}
                    size={38}
                  />
                  <View style={styles.connInfo}>
                    <Text style={[styles.connName, { color: theme.text }]} numberOfLines={1}>
                      {conn.recipient.name}
                    </Text>
                    <Text
                      style={[styles.connMeta, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {conn.recipient.userCode}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          conn.status === 'rejected' ? theme.dangerBg : theme.warningBg,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color: conn.status === 'rejected' ? theme.dangerText : theme.warning,
                        },
                      ]}>
                      {conn.status.toUpperCase()}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => removeConnection(conn.id)}
                    style={({ pressed }) => [
                      styles.cancelSmallBtn,
                      {
                        backgroundColor: theme.lightBlue,
                        borderColor: theme.secondaryBorder,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.cancelSmallText, { color: theme.deepSlate }]}>
                      Cancel
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardModalShell>
  );
}

const styles = StyleSheet.create({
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
  scrollArea: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 10,
  },
  myInfoCard: {
    borderRadius: Radii.inner,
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
    fontSize: 15,
  },
  feedbackBanner: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 10,
  },
  inviteCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
  },
  sectionHint: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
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
    borderRadius: Radii.input,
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
    fontSize: 12.5,
    lineHeight: 18,
  },
  sendInviteText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  sectionBlock: {
    gap: 8,
  },
  emptyBox: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
  },
  emptySmall: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  memberCard: {
    borderRadius: Radii.inner,
    borderWidth: 1,
    padding: 11,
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
  nameWithPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  newReqPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  newReqPillText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 9,
  },
  connName: {
    flexShrink: 1,
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  connMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  removeBtn: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: Radii.badge,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  requestActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  approveBtn: {
    flex: 1.2,
    height: 38,
    borderRadius: Radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  declineBtn: {
    flex: 0.8,
    height: 38,
    borderRadius: Radii.badge,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.badge,
  },
  statusBadgeText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 10,
  },
  cancelSmallBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radii.badge,
    borderWidth: 1,
  },
  cancelSmallText: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
  },
  pressed: {
    opacity: 0.78,
  },
});

import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import {
  getCapabilities,
  useAppIdentity,
  type IdentityId,
} from 'react-native-app-identity';
import { metaFor } from './identities';

const capabilities = getCapabilities();

const light = {
  bg: '#F5F5F7',
  card: '#FFFFFF',
  text: '#111111',
  muted: '#6B7280',
  border: '#E5E7EB',
  accent: '#2563EB',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
};
const dark: typeof light = {
  bg: '#0B0B0F',
  card: '#1C1C22',
  text: '#F3F4F6',
  muted: '#9CA3AF',
  border: '#2E2E36',
  accent: '#60A5FA',
  danger: '#F87171',
  dangerBg: '#3B1212',
};

export default function App() {
  const theme = useColorScheme() === 'dark' ? dark : light;
  const { current, available, isSupported, isLoading, error, setIdentity } =
    useAppIdentity();
  const [pendingId, setPendingId] = useState<IdentityId | null>(null);

  const select = async (id: IdentityId) => {
    if (pendingId || id === current) {
      return;
    }
    setPendingId(id);
    const ok = await setIdentity(id);
    setPendingId(null);
    // iOS confirms with its own system alert; show ours only where the OS doesn't
    if (ok && !capabilities.showsSystemAlert) {
      Alert.alert(
        'Identity changed',
        `Now using "${metaFor(id).label}". Check your home screen.`
      );
    }
  };

  const tryUnknownIdentity = () => {
    // @ts-expect-error 'Nope' is not a registered identity: demonstrates E_UNKNOWN_IDENTITY
    select('Nope');
  };

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={theme === dark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text style={[styles.title, { color: theme.text }]}>App Identity</Text>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          Pick how this app appears on the home screen.
        </Text>

        <View style={styles.chips}>
          <Chip
            label="Icon"
            enabled={capabilities.canChangeIcon}
            theme={theme}
          />
          <Chip
            label="Name"
            enabled={capabilities.canChangeName}
            theme={theme}
          />
          {capabilities.showsSystemAlert && (
            <Chip label="System alert" enabled theme={theme} />
          )}
        </View>

        {isSupported === false && (
          <View
            style={[
              styles.notice,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.noticeTitle, { color: theme.text }]}>
              No identities configured
            </Text>
            <Text style={{ color: theme.muted }}>
              Check the native setup in the README, then rebuild the app.
            </Text>
          </View>
        )}

        {available.map((id) => {
          const meta = metaFor(id);
          const isActive = id === current;
          const isPending = id === pendingId;
          return (
            <Pressable
              key={id}
              onPress={() => select(id)}
              disabled={!!pendingId}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive, busy: isPending }}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: theme.card,
                  borderColor: isActive ? theme.accent : theme.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {meta.image ? (
                <Image source={meta.image} style={styles.preview} />
              ) : (
                <View
                  style={[styles.preview, { backgroundColor: theme.border }]}
                />
              )}
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  {meta.label}
                </Text>
                <Text style={{ color: theme.muted }}>{meta.description}</Text>
              </View>
              {isPending ? (
                <ActivityIndicator color={theme.accent} />
              ) : isActive ? (
                <Text style={[styles.badge, { color: theme.accent }]}>
                  Active
                </Text>
              ) : null}
            </Pressable>
          );
        })}

        <Pressable onPress={() => select('default')} style={styles.linkButton}>
          <Text style={{ color: theme.accent }}>Reset to default</Text>
        </Pressable>
        <Pressable onPress={tryUnknownIdentity} style={styles.linkButton}>
          <Text style={{ color: theme.muted }}>
            Try an unknown identity (error demo)
          </Text>
        </Pressable>

        {error && (
          <View style={[styles.errorBox, { backgroundColor: theme.dangerBg }]}>
            <Text style={[styles.errorCode, { color: theme.danger }]}>
              {error.code}
            </Text>
            <Text style={{ color: theme.danger }}>{error.message}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Chip({
  label,
  enabled,
  theme,
}: {
  label: string;
  enabled: boolean;
  theme: typeof light;
}) {
  return (
    <View
      style={[
        styles.chip,
        { borderColor: theme.border, backgroundColor: theme.card },
      ]}
    >
      <Text style={{ color: enabled ? theme.text : theme.muted }}>
        {enabled ? '✓' : '✕'} {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingTop: 64, gap: 12 },
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { fontSize: 15, marginBottom: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  notice: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 4 },
  noticeTitle: { fontWeight: '600', fontSize: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
  },
  preview: { width: 56, height: 56, borderRadius: 14 },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 17, fontWeight: '600' },
  badge: { fontWeight: '700' },
  linkButton: { alignItems: 'center', paddingVertical: 10 },
  errorBox: { borderRadius: 12, padding: 14, gap: 4 },
  errorCode: { fontWeight: '700' },
});

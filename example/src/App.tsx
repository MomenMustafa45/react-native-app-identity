import { Alert, Button, StyleSheet, Text, View } from 'react-native';
import { getCapabilities, useAppIdentity } from 'react-native-app-identity';

const capabilities = getCapabilities();

export default function App() {
  const { current, available, isSupported, isLoading, error, setIdentity } =
    useAppIdentity();

  const select = async (id: string) => {
    const ok = await setIdentity(id);
    // iOS shows its own system alert, so only show ours where the OS doesn't
    if (ok && !capabilities.showsSystemAlert) {
      Alert.alert('Done ✅', `Identity changed to "${id}".`);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text>Loading…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text>supported: {String(isSupported)}</Text>
      <Text>can change name: {String(capabilities.canChangeName)}</Text>
      <Text>available: {available.join(', ')}</Text>
      <Text style={styles.current}>current: {current}</Text>
      {available.map((id) => (
        <Button key={id} title={`Switch to ${id}`} onPress={() => select(id)} />
      ))}
      <Button title="Unknown id (error test)" onPress={() => select('Nope')} />
      {error && (
        <Text style={styles.error}>
          {error.code}: {error.message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 8,
    backgroundColor: 'white',
  },
  current: { fontWeight: '700', marginBottom: 12 },
  error: { color: 'crimson', marginTop: 12 },
});

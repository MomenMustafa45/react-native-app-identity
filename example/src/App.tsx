import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, StyleSheet, Text, View } from 'react-native';
import AppIdentity from 'react-native-app-identity';

export default function App() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setSupported(await AppIdentity!.isSupported());
      setIds(await AppIdentity!.getAvailableIdentities());
      const availableIdentities = await AppIdentity!.getAvailableIdentities();

      console.log(
        '🚀 ~ App ~ AppIdentity!.getAvailableIdentities():',
        availableIdentities
      );
      setCurrent(await AppIdentity!.getCurrentIdentity());
    } catch (e: any) {
      setError(`${e.code}: ${e.message}`);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const select = async (id: string) => {
    setError('');
    try {
      await AppIdentity!.setIdentity(id);
      await refresh();
      Alert.alert('Done ✅', `Identity changed to "${id}".`);
    } catch (e: any) {
      setError(`${e.code}: ${e.message}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text>supported: {String(supported)}</Text>
      <Text>available: {ids.join(', ')}</Text>
      <Text style={styles.current}>current: {current}</Text>
      {ids.map((id) => (
        <Button key={id} title={`Switch to ${id}`} onPress={() => select(id)} />
      ))}
      <Button title="Unknown id (error test)" onPress={() => select('Nope')} />
      {!!error && <Text style={styles.error}>{error}</Text>}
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

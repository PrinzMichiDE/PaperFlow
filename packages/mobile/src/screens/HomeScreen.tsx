import React from 'react';
import {View, Text, StyleSheet, ScrollView} from 'react-native';
import {Button, Card} from 'react-native-paper';
import {useNavigation} from '@react-navigation/native';

export function HomeScreen() {
  const navigation = useNavigation();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>DATEI-BUTLER</Text>
        <Text style={styles.subtitle}>Automatisierte PDF-Verarbeitung</Text>
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <Text style={styles.cardTitle}>Willkommen</Text>
          <Text style={styles.cardText}>
            Verwalten Sie Ihre PDF-Dokumente automatisch mit KI-Unterstützung.
          </Text>
        </Card.Content>
      </Card>

      <View style={styles.actions}>
        <Button
          mode="contained"
          onPress={() => navigation.navigate('Profiles' as never)}
          style={styles.button}>
          Profile verwalten
        </Button>
        <Button
          mode="outlined"
          onPress={() => navigation.navigate('Settings' as never)}
          style={styles.button}>
          Einstellungen
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
  },
  card: {
    margin: 16,
    backgroundColor: '#1e293b',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  cardText: {
    fontSize: 14,
    color: '#cbd5e1',
  },
  actions: {
    padding: 16,
    gap: 12,
  },
  button: {
    marginBottom: 8,
  },
});

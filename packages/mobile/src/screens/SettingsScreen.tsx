import React from 'react';
import {View, Text, StyleSheet, ScrollView} from 'react-native';
import {Card, Switch, List} from 'react-native-paper';

export function SettingsScreen() {
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Einstellungen</Text>
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <List.Item
            title="Benachrichtigungen"
            description="Erhalte Benachrichtigungen bei verarbeiteten Dateien"
            right={() => (
              <Switch
                value={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
              />
            )}
          />
        </Card.Content>
      </Card>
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
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  card: {
    margin: 16,
    backgroundColor: '#1e293b',
  },
});

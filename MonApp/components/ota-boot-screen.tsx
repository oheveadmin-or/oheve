import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

/**
 * Écran affiché au démarrage pendant la fin du téléchargement d'une mise à
 * jour : identique au splash natif (fond ivoire + logo 220 px) pour que la
 * transition soit invisible, avec un petit indicateur discret en bas.
 */
export function OtaBootScreen({ downloading, progress }: { downloading: boolean; progress?: number }) {
  const pct = downloading && typeof progress === 'number' && progress > 0 ? Math.round(progress * 100) : null;
  return (
    <View style={styles.root}>
      <Image
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        source={require('../assets/images/splash-icon.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <View style={styles.footer}>
        <ActivityIndicator color="#747E68" />
        {downloading ? (
          <Text style={styles.label}>Mise à jour de l’app{pct !== null ? ` · ${pct} %` : '…'}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3EDE3', alignItems: 'center', justifyContent: 'center' },
  logo: { width: 220, height: 220 },
  footer: { position: 'absolute', bottom: 80, alignItems: 'center', gap: 10 },
  label: { color: '#747E68', fontSize: 14 },
});

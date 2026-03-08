import './src/i18n';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AuthProvider } from './src/context/AuthContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { ParcelsScreen } from './src/screens/ParcelsScreen';
import { VerifyScreen } from './src/screens/VerifyScreen';
import { PayTaxScreen } from './src/screens/PayTaxScreen';
import { FileDisputeScreen } from './src/screens/FileDisputeScreen';
import { WhistleblowerScreen } from './src/screens/WhistleblowerScreen';
import { theme } from './src/theme';

const Stack = createNativeStackNavigator();

function LangSwitcher() {
  const { i18n } = useTranslation();
  return (
    <View style={langStyles.row}>
      <TouchableOpacity
        style={[langStyles.btn, i18n.language === 'fr' && langStyles.btnActive]}
        onPress={() => i18n.changeLanguage('fr')}
      >
        <Text style={[langStyles.btnText, i18n.language === 'fr' && langStyles.btnTextActive]}>FR</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[langStyles.btn, i18n.language === 'en' && langStyles.btnActive]}
        onPress={() => i18n.changeLanguage('en')}
      >
        <Text style={[langStyles.btnText, i18n.language === 'en' && langStyles.btnTextActive]}>EN</Text>
      </TouchableOpacity>
    </View>
  );
}

const langStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginRight: 8 },
  btn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.5)' },
  btnActive: { backgroundColor: theme.colors.primary },
  btnText: { color: theme.colors.inkMuted, fontWeight: '600', fontSize: 14 },
  btnTextActive: { color: '#fff' },
});

function AppNavigator() {
  const { t } = useTranslation();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '600', fontSize: 17 },
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: t('nav.dashboard'), headerRight: () => <LangSwitcher /> }}
      />
      <Stack.Screen name="Parcels" component={ParcelsScreen} options={{ title: t('nav.parcels') }} />
      <Stack.Screen name="Verify" component={VerifyScreen} options={{ title: t('nav.verify') }} />
      <Stack.Screen name="PayTax" component={PayTaxScreen} options={{ title: t('nav.tax') }} />
      <Stack.Screen name="FileDispute" component={FileDisputeScreen} options={{ title: t('nav.dispute') }} />
      <Stack.Screen name="Whistleblower" component={WhistleblowerScreen} options={{ title: t('nav.whistleblower') }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <AppNavigator />
        <StatusBar style="light" />
      </NavigationContainer>
    </AuthProvider>
  );
}

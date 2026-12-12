import { usePathname, useRouter } from 'expo-router';
import { BookOpen, GraduationCap, Languages, Settings, ShieldCheck, Timer, User } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrailleCell } from '@/components/BrailleCell';
import { QuotaMeter } from '@/components/QuotaMeter';
import { AppText, Focusable } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/SettingsContext';
import { useResponsive } from '@/hooks/useResponsive';

type Href = '/learn' | '/challenge' | '/translator' | '/dictionary' | '/profile' | '/settings' | '/admin';

interface NavItem {
  href: Href;
  label: string;
  Icon: typeof BookOpen;
  mobile: boolean;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { href: '/learn', label: 'Aprender', Icon: GraduationCap, mobile: true },
  { href: '/challenge', label: 'Reto', Icon: Timer, mobile: true },
  { href: '/translator', label: 'Traductor', Icon: Languages, mobile: true },
  { href: '/dictionary', label: 'Diccionario', Icon: BookOpen, mobile: true },
  { href: '/profile', label: 'Perfil', Icon: User, mobile: true },
  { href: '/settings', label: 'Ajustes', Icon: Settings, mobile: false },
  { href: '/admin', label: 'Administración', Icon: ShieldCheck, mobile: false, adminOnly: true },
];

/**
 * Navegación adaptable: barra inferior en móvil (< 768 px) y barra lateral fija
 * en tablet, web y PC (>= 768 px).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { isWide } = useResponsive();
  const theme = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  const items = NAV.filter((n) => !n.adminOnly || profile?.role === 'admin');
  const isActive = (href: string) => pathname === href || (href === '/learn' && pathname.startsWith('/lesson'));
  const webNav = Platform.OS === 'web' ? ({ role: 'navigation' } as object) : {};

  if (isWide) {
    return (
      <View style={[styles.row, { backgroundColor: theme.bg }]}>
        <View style={[styles.sidebar, { borderColor: theme.border, backgroundColor: theme.surface }]} {...webNav} accessibilityLabel="Navegación principal">
          <View style={styles.brand}>
            <BrailleCell dots={[1, 2, 3, 4, 5, 6]} size={9} label="Logotipo" />
            <AppText variant="h3">Braille Universal</AppText>
          </View>
          {items.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Focusable
                key={href}
                testID={`nav-${href.slice(1)}`}
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                {...(Platform.OS === 'web' && active ? ({ 'aria-current': 'page' } as object) : {})}
                onPress={() => router.navigate(href)}
                style={[styles.sideItem, active && { backgroundColor: theme.primary }]}>
                <Icon color={active ? theme.onPrimary : theme.text} size={22} />
                <Text style={[styles.sideLabel, { color: active ? theme.onPrimary : theme.text }]}>{label}</Text>
              </Focusable>
            );
          })}
          <View style={styles.sideFooter}>
            <QuotaMeter actions={['lesson', 'translator']} compact />
          </View>
        </View>
        <View style={styles.flex}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.bg }]}>
      <View style={[styles.flex, { paddingTop: insets.top }]}>{children}</View>
      <View
        {...webNav}
        accessibilityLabel="Navegación principal"
        style={[styles.tabbar, { borderColor: theme.border, backgroundColor: theme.surface, paddingBottom: Math.max(insets.bottom, 6) }]}>
        {items
          .filter((i) => i.mobile)
          .map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <Focusable
                key={href}
                testID={`tab-${href.slice(1)}`}
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                {...(Platform.OS === 'web' && active ? ({ 'aria-current': 'page' } as object) : {})}
                onPress={() => router.navigate(href)}
                style={[styles.tab, active && { backgroundColor: theme.primary }]}>
                <Icon color={active ? theme.onPrimary : theme.text} size={22} />
                <Text style={[styles.tabLabel, { color: active ? theme.onPrimary : theme.text }]} numberOfLines={1}>
                  {label}
                </Text>
              </Focusable>
            );
          })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  sidebar: { width: 260, borderRightWidth: 1.5, padding: 16, gap: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50, borderRadius: 12 },
  sideLabel: { fontSize: 17, fontWeight: '700' },
  sideFooter: { marginTop: 'auto', paddingTop: 16 },
  tabbar: { flexDirection: 'row', borderTopWidth: 1.5, paddingTop: 6, paddingHorizontal: 4, gap: 2 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56, borderRadius: 12, gap: 2 },
  tabLabel: { fontSize: 12, fontWeight: '700' },
});

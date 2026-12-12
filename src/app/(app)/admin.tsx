import { Plus, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { AppText, Banner, Button, Card, Field, Screen, Segmented, ToggleRow } from '@/components/ui';
import { useAuth, type AuthorizedUser, type Role } from '@/context/AuthContext';
import { useTheme } from '@/context/SettingsContext';
import { announce } from '@/lib/feedback';
import { getSupabase } from '@/lib/supabase';

function confirmAction(message: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(typeof window !== 'undefined' && window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert('Confirmar', message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Revocar', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

/** Panel de administración: lista blanca, activación, roles y límites diarios. */
export default function Admin() {
  const theme = useTheme();
  const { profile, isDemo } = useAuth();
  const [users, setUsers] = useState<AuthorizedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('student');
  const [limit, setLimit] = useState('15');
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    const sb = getSupabase();
    const { data, error } = sb
      ? await sb.from('authorized_users').select('*').order('created_at', { ascending: false })
      : { data: [], error: null };
    if (error) setMsg({ tone: 'error', text: error.message });
    else setUsers((data ?? []) as AuthorizedUser[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  if (isDemo || profile?.role !== 'admin') {
    return (
      <Screen title="Administración">
        <AppText variant="title">Administración</AppText>
        <Banner tone="error">Solo la administración puede ver este panel.</Banner>
      </Screen>
    );
  }

  const notify = (tone: 'success' | 'error', text: string) => {
    setMsg({ tone, text });
    announce(text);
  };

  const add = async () => {
    const mail = email.trim().toLowerCase();
    const dl = Number(limit);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return notify('error', 'Correo no válido.');
    if (!Number.isInteger(dl) || dl < 0) return notify('error', 'El límite diario debe ser un número entero de 0 o más.');
    const { error } = await getSupabase()!
      .from('authorized_users')
      .upsert({ email: mail, full_name: name.trim() || null, role, daily_limit: dl, is_active: true }, { onConflict: 'email' });
    if (error) return notify('error', error.message);
    notify('success', `${mail} autorizado.`);
    setEmail('');
    setName('');
    load();
  };

  const patch = async (u: AuthorizedUser, changes: Partial<AuthorizedUser>) => {
    if (u.email === profile.email && (changes.is_active === false || (changes.role && changes.role !== 'admin'))) {
      return notify('error', 'No puedes quitarte a ti mismo el acceso de administración.');
    }
    const { error } = await getSupabase()!.from('authorized_users').update(changes).eq('id', u.id);
    if (error) return notify('error', error.message);
    setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, ...changes } : x)));
    notify('success', `Cambios guardados para ${u.email}.`);
  };

  const remove = async (u: AuthorizedUser) => {
    if (u.email === profile.email) return notify('error', 'No puedes revocar tu propio acceso.');
    if (!(await confirmAction(`¿Revocar definitivamente el acceso de ${u.email}? Ya no podrá iniciar sesión.`))) return;
    const { error } = await getSupabase()!.from('authorized_users').delete().eq('id', u.id);
    if (error) return notify('error', error.message);
    setUsers((list) => list.filter((x) => x.id !== u.id));
    notify('success', `Acceso de ${u.email} revocado.`);
  };

  const visible = users.filter((u) => !filter || u.email.includes(filter.toLowerCase()) || (u.full_name ?? '').toLowerCase().includes(filter.toLowerCase()));

  return (
    <Screen title="Administración">
      <AppText variant="title">Administración</AppText>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}

      <Card>
        <AppText variant="h2">Autorizar un correo</AppText>
        <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Field label="Nombre completo (opcional)" value={name} onChangeText={setName} />
        <Segmented<Role>
          label="Rol"
          value={role}
          onChange={setRole}
          options={[
            { value: 'student', label: 'Estudiante' },
            { value: 'teacher', label: 'Docente' },
            { value: 'admin', label: 'Administración' },
          ]}
        />
        <Field label="Límite diario (traducciones; las lecciones son 2/3)" value={limit} onChangeText={setLimit} keyboardType="number-pad" />
        <Button label="Autorizar" icon={<Plus color={theme.onPrimary} size={20} />} onPress={add} />
      </Card>

      <Card>
        <AppText variant="h2">
          Usuarios autorizados ({users.length})
        </AppText>
        <Field label="Buscar por correo o nombre" value={filter} onChangeText={setFilter} autoCapitalize="none" />
        {loading ? <AppText muted>Cargando…</AppText> : null}
        {!loading && visible.length === 0 ? <AppText muted>No hay usuarios que coincidan.</AppText> : null}
        {visible.map((u) => (
          <UserRow key={u.id} user={u} onPatch={patch} onRemove={remove} />
        ))}
      </Card>
    </Screen>
  );
}

function UserRow({
  user,
  onPatch,
  onRemove,
}: {
  user: AuthorizedUser;
  onPatch: (u: AuthorizedUser, c: Partial<AuthorizedUser>) => void;
  onRemove: (u: AuthorizedUser) => void;
}) {
  const theme = useTheme();
  const [limit, setLimit] = useState(String(user.daily_limit));
  return (
    <View style={[styles.userRow, { borderColor: theme.border }]}>
      <AppText variant="h3">{user.email}</AppText>
      {user.full_name ? <AppText muted>{user.full_name}</AppText> : null}
      <ToggleRow label="Acceso activo" value={user.is_active} onChange={(v) => onPatch(user, { is_active: v })} />
      <Segmented<Role>
        label="Rol"
        value={user.role}
        onChange={(r) => onPatch(user, { role: r })}
        options={[
          { value: 'student', label: 'Estudiante' },
          { value: 'teacher', label: 'Docente' },
          { value: 'admin', label: 'Admin' },
        ]}
      />
      <View style={styles.inline}>
        <View style={{ flex: 1 }}>
          <Field label="Límite diario" value={limit} onChangeText={setLimit} keyboardType="number-pad" />
        </View>
        <Button
          label="Guardar límite"
          variant="secondary"
          compact
          onPress={() => {
            const n = Number(limit);
            if (Number.isInteger(n) && n >= 0) onPatch(user, { daily_limit: n });
          }}
        />
      </View>
      <Button label="Revocar acceso" variant="danger" compact icon={<Trash2 color={theme.bg} size={18} />} onPress={() => onRemove(user)} accessibilityLabel={`Revocar acceso de ${user.email}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  userRow: { borderWidth: 1.5, borderRadius: 12, padding: 12, gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
});

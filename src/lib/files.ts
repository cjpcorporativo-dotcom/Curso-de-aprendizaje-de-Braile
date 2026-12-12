import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { getSupabase, STORAGE_BUCKET } from '@/lib/supabase';

/** Descarga (web/PC) o comparte (móvil) un archivo de texto, p. ej. .brf para impresoras braille. */
export async function exportTextFile(fileName: string, content: string, mime = 'text/plain'): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: `Guardar ${fileName}` });
  }
}

export function timestampedName(base: string, ext: string) {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${base}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(
    d.getSeconds(),
  )}.${ext}`;
}

/** Sube un archivo de texto a Supabase Storage (carpeta privada del usuario) y lo registra en user_files. */
export async function uploadTextFile(
  userId: string,
  fileName: string,
  content: string,
  mime = 'text/plain',
): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return 'Supabase no está configurado.';
  const bytes = new TextEncoder().encode(content);
  const path = `${userId}/${fileName}`;
  const { error } = await sb.storage.from(STORAGE_BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) return `No se pudo subir el archivo: ${error.message}`;
  const { error: dbErr } = await sb.from('user_files').insert({
    user_id: userId,
    bucket_path: path,
    file_name: fileName,
    mime_type: mime,
    size_bytes: bytes.byteLength,
    kind: 'translation',
  });
  return dbErr ? `Archivo subido, pero no se pudo registrar: ${dbErr.message}` : null;
}

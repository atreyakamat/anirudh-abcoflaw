import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ApiError, authHeader, documentAddress, renewSession } from './api';
import type { Doc, PickedFile } from './types';

const TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
];
const MAX_BYTES = 10 * 1024 * 1024;

export async function pickFile(): Promise<PickedFile | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const [asset] = picked.assets;
  const mimeType = asset.mimeType ?? '';
  if (!TYPES.includes(mimeType)) throw new ApiError('Please choose a PDF, a Word file (.docx), a JPG or a PNG', 0);
  if ((asset.size ?? 0) > MAX_BYTES) throw new ApiError('This file is larger than 10 MB', 0);
  return { uri: asset.uri, name: asset.name, mimeType, size: asset.size ?? 0, webFile: asset.file };
}

const folder = () => new Directory(Paths.cache, 'case-files');

/** Case files are kept only while they are being looked at. Called at start and at sign-out. */
export function forgetFiles(): void {
  if (Platform.OS === 'web') return;
  try {
    if (folder().exists) folder().delete();
  } catch {
    // Nothing useful can be done, and Android clears its cache itself.
  }
}

export async function openDocument(doc: Doc, demo: boolean): Promise<void> {
  if (demo) throw new ApiError('Demo files have no contents. With a real server, the file opens here.', 0);
  if (Platform.OS === 'web') {
    const response = await fetch(documentAddress(doc.id), { headers: authHeader() });
    if (!response.ok) throw new ApiError('This file could not be opened', response.status);
    globalThis.open(URL.createObjectURL(await response.blob()));
    return;
  }

  if (!folder().exists) folder().create({ intermediates: true });
  const extension = /\.[a-z0-9]{1,5}$/i.exec(doc.originalName)?.[0] ?? '';
  const target = new File(folder(), `${doc.id}${extension}`);
  const download = () => File.downloadFileAsync(documentAddress(doc.id), target, { headers: authHeader(), idempotent: true });

  try {
    await download().catch(async (error: Error) => {
      // The sign-in lasts 15 minutes; renew it once and try again.
      if (!/401/.test(error.message) || !(await renewSession())) throw error;
      return download();
    });
  } catch {
    throw new ApiError('This file could not be opened. Check your connection and try again.', 0);
  }
  // Show it in the phone's own viewer. With no app for this kind of file, let the person choose where it goes.
  if (await File.canPreview(target, { mimeType: doc.mimeType })) await File.preview(target, { mimeType: doc.mimeType, title: doc.originalName });
  else await Sharing.shareAsync(target.uri, { mimeType: doc.mimeType, dialogTitle: doc.originalName });
}

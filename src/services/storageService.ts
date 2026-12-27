import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../lib/firebase';

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB (matches storage.rules)
const ALLOWED_EXTENSIONS = new Set(['pdf', 'dwg', 'xlsx', 'xls']);

export interface UploadDrawingFileParams {
  projectId: string;
  drawingId: string;
  revisionNo: string;
  file: File;
  onProgress?: (percent: number) => void;
}

export interface UploadedDrawingFile {
  storagePath: string;
  downloadUrl: string;
  fileName: string;
  fileSizeKb: number;
}

/**
 * Upload a Shop Drawing revision file to Firebase Storage under an immutable revision path.
 */
export function uploadDrawingRevisionFile({
  projectId,
  drawingId,
  revisionNo,
  file,
  onProgress,
}: UploadDrawingFileParams): Promise<UploadedDrawingFile> {
  if (!storage) {
    return Promise.reject(new Error('Firebase Storage is not initialized'));
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return Promise.reject(
      new Error('รองรับเฉพาะไฟล์ .pdf, .dwg, .xlsx และ .xls เท่านั้น')
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    return Promise.reject(new Error('ขนาดไฟล์ต้องไม่เกิน 50 MB'));
  }

  const safeRev = revisionNo.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeName = file.name.replace(/[/\\]/g, '_');
  const storagePath = `projects/${projectId}/drawings/${drawingId}/${safeRev}/${safeName}`;
  const fileRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file);
    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => reject(error),
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            storagePath,
            downloadUrl,
            fileName: safeName,
            fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
          });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

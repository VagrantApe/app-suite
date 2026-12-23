import { requireOptionalNativeModule } from 'expo';

const ShareImage = requireOptionalNativeModule<{ shareJpeg(fileUri: string, title: string, text: string | null): void }>('ShareImage');

/**
 * Android only: opens the system share sheet for a local JPEG, with `text` as the
 * caption where the receiving app takes one. False where the module isn't built in.
 */
export function shareJpeg(fileUri: string, title: string, text?: string): boolean {
  if (!ShareImage) return false;
  ShareImage.shareJpeg(fileUri, title, text ?? null);
  return true;
}

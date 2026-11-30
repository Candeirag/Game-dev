/**
 * Entrega uma imagem ao jogador (Fase 7: o cartão do momento marcante).
 *
 * - No aplicativo: o arquivo vai para a pasta temporária e o sistema abre a folha de compartilhamento
 *   (salvar nas fotos, mandar por mensagem, postar).
 * - No navegador: `share` usa o compartilhamento do sistema quando o navegador aceita arquivos
 *   (celulares, em geral); senão, e em `save`, a imagem é baixada.
 */
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNativeApp } from './native';

export type ImageOutcome = 'downloaded' | 'shared' | 'cancelled' | 'failed';

function download(name: string, blob: Blob): ImageOutcome {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** O navegador sabe compartilhar arquivos? (No aplicativo, sempre há a folha de compartilhamento.) */
export function canShareImages(): boolean {
  if (isNativeApp()) return true;
  try {
    const probe = new File([new Blob()], 'teste.png', { type: 'image/png' });
    return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Salva (baixa) ou compartilha a imagem. `text` acompanha o compartilhamento. */
export async function deliverImage(name: string, blob: Blob, mode: 'save' | 'share', text: string): Promise<ImageOutcome> {
  try {
    if (isNativeApp()) {
      const { uri } = await Filesystem.writeFile({ path: name, directory: Directory.Cache, data: await base64(blob) });
      try {
        await Share.share({ title: text, text, files: [uri], dialogTitle: mode === 'save' ? 'Salvar imagem' : 'Compartilhar' });
        return 'shared';
      } catch {
        return 'cancelled';
      }
    }
    if (mode === 'share' && canShareImages()) {
      try {
        await navigator.share({ files: [new File([blob], name, { type: 'image/png' })], text });
        return 'shared';
      } catch {
        return 'cancelled';
      }
    }
    return download(name, blob);
  } catch {
    return 'failed';
  }
}

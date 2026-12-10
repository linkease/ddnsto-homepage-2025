/** Start the write inside the click gesture, then supply data after the scan.
 * Cancellation rejects the data; no empty placeholder is written.
 */
export function reserveClipboardWrite() {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined')
    return undefined;
  let resolve!: (value: Blob) => void;
  let reject!: (reason: Error) => void;
  const data = new Promise<Blob>((accept, decline) => {
    resolve = accept;
    reject = decline;
  });
  void data.catch(() => {});
  try {
    const result = navigator.clipboard
      .write([new ClipboardItem({ 'text/plain': data })])
      .then(
        () => true,
        () => false,
      );
    return {
      complete(text: string) {
        resolve(new Blob([text], { type: 'text/plain' }));
        return result;
      },
      cancel() {
        reject(new DOMException('Scan cancelled', 'AbortError'));
      },
    };
  } catch {
    reject(new DOMException('Clipboard unavailable', 'NotAllowedError'));
    return undefined;
  }
}

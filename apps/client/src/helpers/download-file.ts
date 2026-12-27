// the server serves images, videos and pdfs inline, so a plain link only
// opens them; fetching the bytes and saving through a blob link forces a
// real download in the browser and in the desktop app alike
export const downloadFile = async (url: string, fileName: string) => {
  try {
    const response = await fetch(url, { credentials: 'include' });

    if (!response.ok) throw new Error(`download failed: ${response.status}`);

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    // give the browser time to start reading the blob before releasing it
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};

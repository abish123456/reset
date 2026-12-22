export interface SavedFile {
  message: string;
}

/** Browser: download the file. */
export async function saveTextFile(name: string, text: string, mime: string): Promise<SavedFile> {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { message: `${name} was downloaded.` };
}

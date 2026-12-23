import { useDropzone } from 'react-dropzone';
import Icon from '@/components/icons';
import { Button } from '@/components/ui';

/** A drop area with an ordinary button, so it works without a mouse too. */
export default function FileDrop({ label, busyLabel, hint, busy, ...options }) {
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    ...options,
    disabled: busy,
    noClick: true,
    noKeyboard: true,
  });

  return (
    <div
      {...getRootProps({ role: undefined, tabIndex: undefined })}
      className={`flex flex-col items-center gap-3 rounded-md border-2 border-dashed px-4 py-7 text-center text-sm ${
        isDragActive ? 'border-cobalt-500 bg-cobalt-50' : 'border-slate-400'
      }`}
    >
      <input {...getInputProps({ 'aria-label': label })} />
      <Button variant="secondary" onClick={open} disabled={busy}>
        <Icon name="upload" />
        {busy ? busyLabel : label}
      </Button>
      <p className="text-slate-600">{hint}</p>
    </div>
  );
}

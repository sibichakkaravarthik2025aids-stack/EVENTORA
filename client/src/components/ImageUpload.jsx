import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';

export default function ImageUpload({ kind, targetId, onUploaded, label = 'Upload image' }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const upload = () => {
    const file = input.current?.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    setProgress(0);
    const form = new FormData();
    form.append('image', file);
    if (targetId) form.append('targetId', targetId);
    const request = new XMLHttpRequest();
    request.open('POST', `/api/uploads/${kind}`);
    const token = localStorage.getItem('eventora_token');
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener('load', () => {
      if (request.status >= 200 && request.status < 300) {
        const result = JSON.parse(request.responseText);
        onUploaded(result);
      } else {
        try {
          setError(JSON.parse(request.responseText).error?.message || 'Upload failed');
        } catch {
          setError('Upload failed');
        }
      }
      setBusy(false);
    });
    request.addEventListener('error', () => {
      setError('Upload failed');
      setBusy(false);
    });
    request.send(form);
  };

  return (
    <div className="image-upload">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy} />
      <button type="button" className="button button-ghost" onClick={() => input.current?.click()} disabled={busy}><Upload /> {busy ? `Uploading ${progress}%` : label}</button>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

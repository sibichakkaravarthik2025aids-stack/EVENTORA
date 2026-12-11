import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import api from '../api';

export default function ImageUpload({ kind, targetId, publicId, onUploaded, onDeleted, label = 'Upload image' }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');

  const upload = async () => {
    const file = input.current?.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are accepted');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller');
      return;
    }
    setBusy(true);
    setError('');
    setProgress(0);
    setPreview(URL.createObjectURL(file));
    const form = new FormData();
    form.append('image', file);
    if (targetId) form.append('targetId', targetId);
    try {
      const { data } = await api.post(`/uploads/${kind}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      onUploaded(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!publicId || !window.confirm('Delete this uploaded image?')) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/uploads/${kind}`, { data: { targetId } });
      setPreview('');
      onDeleted?.();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="image-upload">
      {preview && <img src={preview} alt="Upload preview" className="upload-preview" />}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy} />
      <button type="button" className="button button-ghost" onClick={() => input.current?.click()} disabled={busy}><Upload /> {busy ? `Uploading ${progress}%` : label}</button>
      {publicId && <button type="button" className="button button-ghost" onClick={remove} disabled={busy}>Delete image</button>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

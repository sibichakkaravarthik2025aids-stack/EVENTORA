import { useEffect, useState } from 'react';
import api from '../api';
import ImageUpload from '../components/ImageUpload';

const emptyProfile = {
  organizerName: '',
  organizationName: '',
  email: '',
  contactNumber: '',
  description: '',
  website: '',
  logoUrl: '',
  logoPublicId: '',
  address: '',
  city: '',
  socialLinks: {},
};

export default function OrganizerProfile() {
  const [form, setForm] = useState(emptyProfile);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [completion, setCompletion] = useState(null);

  useEffect(() => {
    api.get('/organizers/me')
      .then(({ data }) => {
        if (data.profile) {
          setProfile(data.profile);
          setForm({ ...emptyProfile, ...data.profile, socialLinks: data.profile.socialLinks || {} });
        }
        setCompletion(data.completion);
      })
      .catch((err) => setError(err.message));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const { data } = await api.put('/organizers/me', form);
      setProfile(data.profile);
      setCompletion(data.completion);
      setSaved('Organizer profile saved and submitted for verification.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const updateSocial = (field, value) => setForm({ ...form, socialLinks: { ...form.socialLinks, [field]: value } });

  return (
    <section className="section page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">ORGANIZER PROFILE</span><h1>Organization details</h1></div>{profile && <span className={`status ${profile.verificationStatus === 'verified' ? 'confirmed' : 'pending'}`}>{profile.verificationStatus}</span>}</div>
      {completion && <div className="panel"><strong>Profile completion: {completion.percentage}%</strong>{completion.missingFields.length > 0 && <p>Missing: {completion.missingFields.join(', ')}</p>}</div>}
      {error && <p className="form-error">{error}</p>}
      {saved && <p className="success-message">{saved}</p>}
      <form className="panel form-panel profile-form" onSubmit={submit}>
        <div className="form-row">
          <label>Organizer name<input required value={form.organizerName} onChange={(event) => setForm({ ...form, organizerName: event.target.value })} /></label>
          <label>Organization name<input required value={form.organizationName} onChange={(event) => setForm({ ...form, organizationName: event.target.value })} /></label>
          <label>Email<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label>Contact number<input required value={form.contactNumber} onChange={(event) => setForm({ ...form, contactNumber: event.target.value })} /></label>
          <label>City<input required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
          <label>Website<input type="url" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} /></label>
        </div>
        <label>Organization description<textarea required minLength={20} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label>Address<textarea required value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
        <label>Logo URL<input type="url" value={form.logoUrl} onChange={(event) => setForm({ ...form, logoUrl: event.target.value })} /></label>
        <ImageUpload
          kind="organizer-logo"
          publicId={form.logoPublicId}
          onUploaded={({ url, publicId }) => setForm({ ...form, logoUrl: url, logoPublicId: publicId })}
          onDeleted={() => setForm({ ...form, logoUrl: '', logoPublicId: '' })}
          label="Upload organizer logo"
        />
        <div className="form-row">
          {['facebook', 'instagram', 'linkedin', 'twitter'].map((field) => <label key={field}>{field[0].toUpperCase() + field.slice(1)}<input type="url" value={form.socialLinks[field] || ''} onChange={(event) => updateSocial(field, event.target.value)} /></label>)}
        </div>
        <button className="button button-primary" disabled={busy}>{busy ? 'Saving...' : 'Save and submit profile'}</button>
      </form>
    </section>
  );
}

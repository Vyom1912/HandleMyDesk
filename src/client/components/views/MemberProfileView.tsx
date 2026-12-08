import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ExternalLink,
  Eye,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { UserPortfolioLink } from '../../../types';
import { useApp } from '../../context/AppContext';
import { PageShell } from '../layout/PageShell';
import { Avatar, StatusBadge, StatusDot, Tag, label } from '../ui/Badges';
import { Button, Field, inputClass } from '../ui/Field';
import { Markdown } from '../ui/Markdown';
import { RichTextEditor } from '../ui/RichTextEditor';
import { CopyButton } from '../ui/Feedback';
import { AvatarCropModal } from '../modals/AvatarCropModal';

const STATUS_DOT = { active: 'bg-tone-green-fg', busy: 'bg-tone-red-fg', away: 'bg-tone-amber-fg' } as const;
const STATUS_LABEL = { active: 'Available', busy: 'Busy', away: 'Away' } as const;

export const MemberProfileView: React.FC<{ userId: string }> = ({ userId }) => {
  const {
    allEmployees,
    currentUser,
    projects,
    navigate,
    openProject,
    updateProfile,
    uploadAvatar,
    uploadGalleryPhoto,
    removeGalleryPhoto,
    showToast,
  } = useApp();

  const person = allEmployees.find((u) => u.id === userId) ?? (currentUser?.id === userId ? currentUser : undefined);
  const isMe = person?.id === currentUser?.id;

  const [previewAsOther, setPreviewAsOther] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  const [hobbyInput, setHobbyInput] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [addingLink, setAddingLink] = useState(false);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreviewAsOther(false);
    setEditingBio(false);
    setBioDraft(person?.bio ?? '');
  }, [userId, person?.bio]);

  const memberProjects = useMemo(() => {
    if (!person) return [];
    return projects
      .filter((p) => p.status !== 'archived' && (p.leadId === person.id || p.teamMemberIds.includes(person.id)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [projects, person]);

  if (!person) {
    return (
      <PageShell title="Profile not found" crumb="Team">
        <div className="py-12 text-center space-y-3">
          <p className="text-sm text-fg-muted">This person could not be found in your office.</p>
          <Button variant="secondary" onClick={() => navigate({ view: 'team' })}>
            <ArrowLeft size={14} /> Back to Team
          </Button>
        </div>
      </PageShell>
    );
  }

  const canEdit = isMe && !previewAsOther;
  const hobbies = person.hobbies ?? [];
  const portfolioLinks = person.portfolioLinks ?? [];
  const gallery = person.gallery ?? [];

  const saveBio = async () => {
    setSavingBio(true);
    try {
      await updateProfile({ bio: bioDraft });
      setEditingBio(false);
      showToast('About me updated', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSavingBio(false);
    }
  };

  const addHobby = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = hobbyInput.trim();
    if (!val) return;
    if (hobbies.some((h) => h.toLowerCase() === val.toLowerCase())) {
      setHobbyInput('');
      return;
    }
    try {
      await updateProfile({ hobbies: [...hobbies, val].slice(0, 15) });
      setHobbyInput('');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const removeHobby = async (tag: string) => {
    try {
      await updateProfile({ hobbies: hobbies.filter((h) => h !== tag) });
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const addLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const lbl = linkLabel.trim();
    const rawUrl = linkUrl.trim();
    const url = rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
    if (!lbl || !url) return;
    const next: UserPortfolioLink[] = [...portfolioLinks, { id: `lnk-${Date.now()}`, label: lbl, url }];
    try {
      await updateProfile({ portfolioLinks: next });
      setLinkLabel('');
      setLinkUrl('');
      setAddingLink(false);
      showToast('Link added', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const removeLink = async (id: string) => {
    try {
      await updateProfile({ portfolioLinks: portfolioLinks.filter((l) => l.id !== id) });
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const saveAvatar = async (cropped: File) => {
    try {
      await uploadAvatar(cropped);
      setAvatarFile(null);
      showToast('Profile photo updated', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const saveGallery = async (cropped: File) => {
    try {
      await uploadGalleryPhoto(cropped);
      setGalleryFile(null);
      showToast('Photo added', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <PageShell
      eyebrow="Team Profile"
      title={person.name}
      crumb={person.name}
      description={`${person.title} · ${person.department}`}
      width="narrow"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {isMe && (
            <Button
              variant={previewAsOther ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setPreviewAsOther((p) => !p);
                setEditingBio(false);
              }}
            >
              {previewAsOther ? (
                <>
                  <Pencil size={14} /> Back to edit mode
                </>
              ) : (
                <>
                  <Eye size={14} /> View as others see it
                </>
              )}
            </Button>
          )}
          {!isMe && person.active !== false && (
            <Button size="sm" onClick={() => navigate({ view: 'messages', userId: person.id })}>
              <MessageSquare size={14} /> Message
            </Button>
          )}
        </div>
      }
    >
      {isMe && previewAsOther && (
        <div role="status" className="mb-5 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-accent-soft border border-accent/25 text-xs text-accent-ink">
          <span className="flex items-center gap-2 font-medium">
            <Eye size={14} /> Previewing how other team members see your profile.
          </span>
          <button type="button" onClick={() => setPreviewAsOther(false)} className="underline underline-offset-2 font-semibold shrink-0">
            Exit preview
          </button>
        </div>
      )}

      {/* Profile Header Card */}
      <section className="hmd-card p-5 mb-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative shrink-0 self-start">
          <Avatar src={person.avatar} name={person.name} size={80} />
          {person.active !== false && (
            <span
              className={`absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full ring-2 ring-surface ${STATUS_DOT[person.status]}`}
              title={STATUS_LABEL[person.status]}
            />
          )}
          {canEdit && (
            <>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setAvatarFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-surface border border-line-strong shadow-xs flex items-center justify-center text-fg-muted hover:text-fg"
                title="Change profile photo"
                aria-label="Change profile photo"
              >
                <Camera size={13} />
              </button>
            </>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone={person.role === 'admin' ? 'blue' : person.role === 'pm' ? 'amber' : 'gray'}>{label(person.role)}</Tag>
            {person.active === false ? (
              <Tag tone="red">Deactivated</Tag>
            ) : (
              <Tag tone={person.status === 'active' ? 'green' : person.status === 'busy' ? 'red' : 'amber'}>
                {STATUS_LABEL[person.status]}
              </Tag>
            )}
            {isMe && <Tag>You</Tag>}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-meta text-fg-muted pt-1">
            <a href={`mailto:${person.email}`} className="inline-flex items-center gap-1.5 hover:text-accent-ink hover:underline underline-offset-2">
              <Mail size={14} className="text-fg-faint" />
              <span className="truncate">{person.email}</span>
            </a>
            {person.phone && (
              <a href={`tel:${person.phone}`} className="inline-flex items-center gap-1.5 hover:text-accent-ink">
                <Phone size={14} className="text-fg-faint" />
                <span>{person.phone}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6">
        {/* Main Column: About + Photos + Projects */}
        <div className="space-y-6 min-w-0">
          {/* About Me */}
          <section className="hmd-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-fg">About</h2>
              {canEdit && !editingBio && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setBioDraft(person.bio ?? '');
                    setEditingBio(true);
                  }}
                >
                  <Pencil size={13} /> {person.bio?.trim() ? 'Edit' : 'Add bio'}
                </Button>
              )}
            </div>

            {canEdit && editingBio ? (
              <div className="space-y-2.5">
                <RichTextEditor
                  rows={6}
                  value={bioDraft}
                  onChange={setBioDraft}
                  placeholder="Share a short intro, your background, what you're working on, or fun facts for new teammates…"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditingBio(false)} disabled={savingBio}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={saveBio} disabled={savingBio}>
                    <Check size={14} /> {savingBio ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </div>
            ) : person.bio?.trim() ? (
              <Markdown source={person.bio} className="text-sm" />
            ) : (
              <p className="text-sm text-fg-faint">
                {canEdit ? 'Write a short bio so new teammates can get to know you.' : `${person.name.split(' ')[0]} hasn't added a bio yet.`}
              </p>
            )}
          </section>

          {/* Photos / Moments (up to 3) */}
          {(gallery.length > 0 || canEdit) && (
            <section className="hmd-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-fg">Photos</h2>
                  <p className="text-xs text-fg-faint">Work setup, team moments, or snapshots (up to 3)</p>
                </div>
                {canEdit && gallery.length < 3 && (
                  <>
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setGalleryFile(f);
                        e.target.value = '';
                      }}
                    />
                    <Button size="sm" variant="secondary" onClick={() => galleryInputRef.current?.click()}>
                      <Plus size={14} /> Add photo
                    </Button>
                  </>
                )}
              </div>

              {gallery.length === 0 ? (
                <p className="text-sm text-fg-faint">No photos added yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {gallery.map((url) => (
                    <div key={url} className="relative group rounded-lg overflow-hidden border border-line bg-subtle aspect-[4/3]">
                      <button type="button" onClick={() => setLightbox(url)} className="w-full h-full block">
                        <img src={url} alt={`${person.name} photo`} className="w-full h-full object-cover hover:scale-[1.02] transition-transform" />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeGalleryPhoto(url).catch((err) => showToast(err.message, 'error'))}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                          aria-label="Remove photo"
                          title="Remove photo"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Projects */}
          <section className="hmd-card p-5">
            <h2 className="text-sm font-semibold text-fg mb-3">Projects ({memberProjects.length})</h2>
            {memberProjects.length === 0 ? (
              <p className="text-sm text-fg-faint">No shared projects yet.</p>
            ) : (
              <ul className="divide-y divide-line border border-line rounded-lg overflow-hidden">
                {memberProjects.map((p) => {
                  const isLead = p.leadId === person.id;
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => openProject(p.id, 'overview')}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-subtle transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusDot status={p.status} />
                          <span className="px-1.5 py-0.5 rounded bg-subtle border border-line font-mono text-[11px] leading-none text-fg-muted shrink-0">
                            {p.code}
                          </span>
                          <span className="text-sm font-medium text-fg truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Tag tone={isLead ? 'blue' : 'gray'}>{isLead ? 'Lead' : 'Member'}</Tag>
                          <StatusBadge status={p.status} />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Side Column: Skills/Hobbies + Portfolio Links */}
        <aside className="space-y-6 min-w-0">
          {/* Skills & Hobbies */}
          <section className="hmd-card p-5">
            <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5 mb-3">
              <Sparkles size={14} className="text-accent-ink" />
              Skills &amp; Hobbies
            </h2>
            {hobbies.length === 0 ? (
              <p className="text-sm text-fg-faint">{canEdit ? 'Add skills or hobbies below.' : 'None listed yet.'}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {hobbies.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-subtle border border-line text-xs font-medium text-fg"
                  >
                    {tag}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => removeHobby(tag)}
                        className="text-fg-faint hover:text-fg"
                        aria-label={`Remove ${tag}`}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
            {canEdit && hobbies.length < 15 && (
              <form onSubmit={addHobby} className="mt-3 flex gap-1.5">
                <input
                  className={`${inputClass} h-9 text-xs`}
                  value={hobbyInput}
                  maxLength={40}
                  onChange={(e) => setHobbyInput(e.target.value)}
                  placeholder="e.g. React, UI, Chess…"
                />
                <Button type="submit" size="sm" variant="secondary" disabled={!hobbyInput.trim()}>
                  Add
                </Button>
              </form>
            )}
          </section>

          {/* Portfolio & Links */}
          <section className="hmd-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-fg">Portfolio &amp; Links</h2>
              {canEdit && portfolioLinks.length < 8 && !addingLink && (
                <Button size="sm" variant="ghost" onClick={() => setAddingLink(true)}>
                  <Plus size={13} /> Add
                </Button>
              )}
            </div>

            {portfolioLinks.length === 0 && !addingLink ? (
              <p className="text-sm text-fg-faint">{canEdit ? 'Add your portfolio, GitHub, or LinkedIn.' : 'No links added yet.'}</p>
            ) : (
              <ul className="space-y-2">
                {portfolioLinks.map((lnk) => (
                  <li key={lnk.id} className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-line bg-subtle/50">
                    <a
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 min-w-0 text-sm font-medium text-accent-ink hover:underline underline-offset-2"
                    >
                      <ExternalLink size={13} className="shrink-0" />
                      <span className="truncate">{lnk.label}</span>
                    </a>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <CopyButton text={lnk.url} title={`Copy ${lnk.label}`} />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeLink(lnk.id)}
                          className="w-7 h-7 flex items-center justify-center rounded text-fg-faint hover:text-tone-red-fg hover:bg-hover"
                          aria-label={`Remove ${lnk.label}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {canEdit && addingLink && (
              <form onSubmit={addLink} className="mt-3 space-y-2 p-3 rounded-md border border-line bg-subtle/40">
                <Field label="Label">
                  <input
                    required
                    className={`${inputClass} h-9 text-xs`}
                    value={linkLabel}
                    maxLength={60}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    placeholder="e.g. GitHub, Portfolio, LinkedIn"
                  />
                </Field>
                <Field label="URL">
                  <input
                    required
                    className={`${inputClass} h-9 text-xs`}
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </Field>
                <div className="flex justify-end gap-1.5 pt-1">
                  <Button size="sm" variant="ghost" onClick={() => setAddingLink(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    Save link
                  </Button>
                </div>
              </form>
            )}
          </section>
        </aside>
      </div>

      <AvatarCropModal file={avatarFile} onCancel={() => setAvatarFile(null)} onSave={saveAvatar} />
      <AvatarCropModal
        file={galleryFile}
        onCancel={() => setGalleryFile(null)}
        onSave={saveGallery}
        allowShapes
        defaultShape="rectangle"
        title="Crop photo"
      />

      {lightbox && (
        <div
          className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
            aria-label="Close photo"
          >
            <X size={20} />
          </button>
          <img src={lightbox} alt="Full view" className="max-w-full max-h-[85vh] rounded-lg object-contain" />
        </div>
      )}
    </PageShell>
  );
};

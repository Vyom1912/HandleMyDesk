import React, { useMemo, useState, useEffect } from 'react';
import { Plus, Pencil, X } from 'lucide-react';
import { Client } from '../../../types';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { Modal, useDirty } from '../ui/Modal';
import { Field, inputClass, selectClass, Button, IconButton, SearchInput, toolbarSelectClass } from '../ui/Field';
import { RichTextEditor } from '../ui/RichTextEditor';
import { StatusBadge } from '../ui/Badges';
import { ListSkeleton } from '../ui/Skeleton';
import { PageShell } from '../layout/PageShell';

type ClientForm = Pick<Client, 'name' | 'company' | 'industry' | 'contactPerson' | 'email' | 'phone' | 'status' | 'website' | 'notes'> & {
  totalBilled: string;
};

const EMPTY: ClientForm = { name: '', company: '', industry: '', contactPerson: '', email: '', phone: '', status: 'active', website: '', notes: '', totalBilled: '0' };

export const ClientsView: React.FC = () => {
  const { currentUser, projects, openProject, showToast } = useApp();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [sort, setSort] = useState<'name_asc' | 'name_desc' | 'billed_desc' | 'projects_desc'>('name_asc');
  const [editing, setEditing] = useState<Client | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<ClientForm>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = useDirty(form, editorOpen);

  const canEdit = currentUser?.role === 'admin' || currentUser?.role === 'pm';
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    api
      .get<Client[]>('/api/clients')
      .then(setClients)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const openEditor = (client: Client | null) => {
    setEditing(client);
    setError(null);
    setForm(
      client
        ? {
            name: client.name,
            company: client.company,
            industry: client.industry,
            contactPerson: client.contactPerson,
            email: client.email,
            phone: client.phone,
            status: client.status,
            website: client.website,
            notes: client.notes,
            totalBilled: String(client.totalBilled),
          }
        : EMPTY
    );
    setEditorOpen(true);
  };

  const set = (patch: Partial<ClientForm>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const website = form.website.trim() && !/^https?:\/\//i.test(form.website.trim()) ? `https://${form.website.trim()}` : form.website.trim();
    const body = { ...form, website, totalBilled: isAdmin ? Number(form.totalBilled) : undefined };
    try {
      if (editing) {
        const updated = await api.put<Client>(`/api/clients/${editing.id}`, body);
        setClients((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        showToast('Client updated', 'success');
      } else {
        const created = await api.post<Client>('/api/clients', body);
        setClients((list) => [created, ...list]);
        showToast(`Added ${created.name}`, 'success');
      }
      setEditorOpen(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const industries = useMemo(
    () => [...new Set(clients.map((c) => c.industry).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [clients]
  );

  const q = search.trim().toLowerCase();
  const visible = useMemo(() => {
    return clients
      .filter((c) => status === 'all' || c.status === status)
      .filter((c) => industryFilter === 'all' || c.industry === industryFilter)
      .filter((c) => {
        if (!q) return true;
        const clientMatches = [c.name, c.company, c.contactPerson, c.industry, c.email].some((v) => (v ?? '').toLowerCase().includes(q));
        const projectMatches = projects.some((p) => p.clientId === c.id && (p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)));
        return clientMatches || projectMatches;
      })
      .sort((a, b) => {
        if (sort === 'name_desc') return b.name.localeCompare(a.name);
        if (sort === 'billed_desc') return b.totalBilled - a.totalBilled;
        if (sort === 'projects_desc') {
          const ap = projects.filter((p) => p.clientId === a.id).length;
          const bp = projects.filter((p) => p.clientId === b.id).length;
          return bp - ap;
        }
        return a.name.localeCompare(b.name);
      });
  }, [clients, projects, status, industryFilter, q, sort]);

  const hasFilters = !!search || status !== 'all' || industryFilter !== 'all';

  return (
    <PageShell
      eyebrow="Directory"
      title="Clients"
      description={`${visible.length} of ${clients.length} accounts`}
      actions={
        canEdit && (
          <Button onClick={() => openEditor(null)}>
            <Plus size={15} /> New client
          </Button>
        )
      }
    >
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search client, contact, or project name…" label="Search clients" className="w-full sm:w-80" />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${toolbarSelectClass} flex-1 sm:flex-none`}>
          <option value="all">Status: All</option>
          <option value="active">Status: Active</option>
          <option value="prospect">Status: Prospect</option>
          <option value="inactive">Status: Inactive</option>
        </select>
        {industries.length > 0 && (
          <select aria-label="Industry" value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} className={`${toolbarSelectClass} flex-1 sm:flex-none`}>
            <option value="all">Industry: All</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatus('all');
              setIndustryFilter('all');
            }}
            className="h-10 pointer-fine:h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-meta text-fg-muted hover:text-fg hover:bg-hover"
          >
            <X size={13} /> Clear
          </button>
        )}
        <select aria-label="Sort clients" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={`${toolbarSelectClass} w-full sm:w-auto sm:ml-auto`}>
          <option value="name_asc">Sort: Name (A–Z)</option>
          <option value="name_desc">Sort: Name (Z–A)</option>
          <option value="projects_desc">Sort: Most projects</option>
          <option value="billed_desc">Sort: Total billed</option>
        </select>
      </div>

      {loading ? (
        <ListSkeleton rows={6} label="Loading clients" />
      ) : visible.length === 0 ? (
        <div className="py-16 text-center text-sm text-fg-muted border border-dashed border-line-strong rounded-lg animate-page-enter">No clients found.</div>
      ) : (
        <div className="border border-line rounded-lg overflow-hidden animate-page-enter">
          <div className="hidden lg:grid grid-cols-[minmax(0,1fr)_minmax(0,200px)_100px_minmax(0,220px)_110px_32px] gap-3 px-3 h-8 items-center bg-subtle border-b border-line text-xs font-medium text-fg-faint">
            <span>Client</span>
            <span>Contact</span>
            <span>Status</span>
            <span>Projects</span>
            <span className="text-right">Billed</span>
            <span aria-hidden="true" />
          </div>
          <ul className="divide-y divide-line">
            {visible.map((client) => {
              const clientProjects = projects.filter((p) => p.clientId === client.id);
              return (
                <li key={client.id} className="group grid grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_minmax(0,200px)_100px_minmax(0,220px)_110px_32px] gap-x-3 gap-y-1 px-3 py-2.5 items-center hover:bg-subtle">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-fg truncate">{client.name}</div>
                    <div className="text-xs text-fg-faint truncate">
                      {client.industry}
                      {client.website && (
                        <>
                          {' · '}
                          <a href={client.website} target="_blank" rel="noopener noreferrer" className="hover:text-accent-ink hover:underline underline-offset-2">
                            {client.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="hidden lg:block min-w-0">
                    <div className="text-meta text-fg truncate">{client.contactPerson}</div>
                    {client.email && (
                      <a href={`mailto:${client.email}`} className="block text-xs text-fg-faint truncate hover:text-accent-ink hover:underline underline-offset-2">
                        {client.email}
                      </a>
                    )}
                  </div>
                  <span className="justify-self-end lg:justify-self-start">
                    <StatusBadge status={client.status} />
                  </span>
                  <div className="hidden lg:block min-w-0 text-meta text-fg-muted truncate">
                    {clientProjects.length === 0
                      ? <span className="text-fg-faint">None</span>
                      : clientProjects.slice(0, 2).map((p, i) => (
                          <React.Fragment key={p.id}>
                            {i > 0 && ', '}
                            <button onClick={() => openProject(p.id)} className="hover:text-fg hover:underline underline-offset-2">
                              {p.name}
                            </button>
                          </React.Fragment>
                        ))}
                    {clientProjects.length > 2 && <span className="text-fg-faint"> +{clientProjects.length - 2}</span>}
                  </div>
                  <span className="hidden lg:block text-meta text-fg tabular-nums text-right">${client.totalBilled.toLocaleString()}</span>
                  <span className="hidden lg:block">
                    {canEdit && (
                      <IconButton label={`Edit ${client.name}`} onClick={() => openEditor(client)} className="hover-reveal">
                        <Pencil size={14} />
                      </IconButton>
                    )}
                  </span>
                  {/* Compact details on smaller screens */}
                  <div className="lg:hidden col-span-2 flex items-center justify-between gap-2 text-xs text-fg-faint">
                    <span className="truncate">
                      {client.contactPerson && `${client.contactPerson} · `}
                      {clientProjects.length} project{clientProjects.length === 1 ? '' : 's'} · ${client.totalBilled.toLocaleString()}
                    </span>
                    {canEdit && (
                      <button onClick={() => openEditor(client)} className="text-fg-muted hover:text-fg shrink-0">
                        Edit
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        dirty={dirty && !saving}
        title={editing ? `Edit ${editing.name}` : 'New client'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="client-form" disabled={saving}>
              {saving ? 'Saving…' : 'Save client'}
            </Button>
          </>
        }
      >
        <form id="client-form" onSubmit={submit} className="space-y-3">
          {error && <p role="alert" className="text-sm text-tone-red-fg">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Client name" required>
              <input data-autofocus required className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Legal company name">
              <input className={inputClass} value={form.company} onChange={(e) => set({ company: e.target.value })} />
            </Field>
            <Field label="Industry">
              <input className={inputClass} value={form.industry} onChange={(e) => set({ industry: e.target.value })} placeholder="e.g. Fintech" />
            </Field>
            <Field label="Status">
              <select className={selectClass} value={form.status} onChange={(e) => set({ status: e.target.value as Client['status'] })}>
                <option value="active">Active</option>
                <option value="prospect">Prospect</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
            <Field label="Primary contact">
              <input className={inputClass} value={form.contactPerson} onChange={(e) => set({ contactPerson: e.target.value })} />
            </Field>
            <Field label="Email">
              <input type="email" className={inputClass} value={form.email} onChange={(e) => set({ email: e.target.value })} />
            </Field>
            <Field label="Phone">
              <input type="tel" className={inputClass} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
            <Field label="Website">
              <input className={inputClass} value={form.website} onChange={(e) => set({ website: e.target.value })} placeholder="example.com" />
            </Field>
            {isAdmin && (
              <Field label="Total billed ($)" hint="Only administrators can change this">
                <input type="number" min={0} className={inputClass} value={form.totalBilled} onChange={(e) => set({ totalBilled: e.target.value })} />
              </Field>
            )}
          </div>
          <Field label="Notes">
            <RichTextEditor rows={3} value={form.notes} onChange={(v) => set({ notes: v })} placeholder="Key contacts, preferences, account notes…" />
          </Field>
        </form>
      </Modal>
    </PageShell>
  );
};

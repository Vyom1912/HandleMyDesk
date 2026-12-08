import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, CheckSquare, Download, ExternalLink, FileText, MessageSquare, Paperclip, X } from 'lucide-react';
import { DirectMessage, Task, TaskPriority, User } from '../../../types';
import { api, getStoredToken } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { TopBar } from '../layout/PageShell';
import { Avatar, Tag, timeAgo } from '../ui/Badges';
import { Button, Field, SearchInput, inputClass, selectClass } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { Markdown } from '../ui/Markdown';
import { RichTextEditor } from '../ui/RichTextEditor';
import { Bone } from '../ui/Skeleton';

interface ConversationSummary {
  peerId: string;
  lastMessage: DirectMessage;
}

const STATUS_DOT: Record<User['status'], string> = {
  active: 'bg-tone-green-fg',
  busy: 'bg-tone-red-fg',
  away: 'bg-tone-amber-fg',
};

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === new Date().toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
};

async function downloadDmAttachment(url: string, filename: string) {
  const token = getStoredToken();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new Error('Could not download file');
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
}

const DmImagePreview: React.FC<{ url: string; name: string }> = ({ url, name }) => {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    const token = getStoredToken();
    fetch(`${url}?inline=1`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((blob) => {
        if (!active) return;
        objUrl = URL.createObjectURL(blob);
        setSrc(objUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [url]);

  if (!src) {
    return <div className="w-56 h-36 rounded-lg bg-hover animate-pulse mb-1" aria-label={`Loading ${name}`} />;
  }
  return (
    <button
      type="button"
      onClick={() => downloadDmAttachment(url, name).catch(() => {})}
      className="block mb-1.5 rounded-lg overflow-hidden border border-line hover:opacity-95 transition-opacity"
      title={`Download ${name}`}
    >
      <img src={src} alt={name} className="max-w-full max-h-64 object-contain bg-canvas" />
    </button>
  );
};

export const MessagesView: React.FC = () => {
  const { allEmployees, currentUser, projects, route, navigate, openProject, subscribe, showToast } = useApp();
  const initialPeerId = route.view === 'messages' ? route.userId : undefined;

  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(initialPeerId ?? null);
  const [search, setSearch] = useState('');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  // Assign To-Do modal state
  const [todoOpen, setTodoOpen] = useState(false);
  const [todoTitle, setTodoTitle] = useState('');
  const [todoProjectId, setTodoProjectId] = useState('');
  const [todoPriority, setTodoPriority] = useState<TaskPriority>('medium');
  const [todoDueDate, setTodoDueDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
  const [todoDesc, setTodoDesc] = useState('');
  const [todoSaving, setTodoSaving] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync URL param if navigated from TeamView / notification
  useEffect(() => {
    if (route.view === 'messages' && route.userId) {
      setSelectedPeerId(route.userId);
    }
  }, [route]);

  const activePeople = useMemo(
    () =>
      allEmployees
        .filter((u) => u.active !== false && u.id !== currentUser?.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allEmployees, currentUser?.id]
  );

  // Load recent conversations
  useEffect(() => {
    api
      .get<ConversationSummary[]>('/api/dm/conversations')
      .then(setConversations)
      .catch(() => {});
  }, []);

  // Load messages with selected peer
  useEffect(() => {
    if (!selectedPeerId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    api
      .get<DirectMessage[]>(`/api/dm/${selectedPeerId}`)
      .then(setMessages)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoadingMsgs(false));
  }, [selectedPeerId, showToast]);

  // Real-time incoming DMs
  useEffect(() => {
    return subscribe((event) => {
      if (event.type !== 'direct-message') return;
      const m = event.message;
      const peerId = m.senderId === currentUser?.id ? m.recipientId : m.senderId;
      setConversations((prev) => {
        const rest = prev.filter((c) => c.peerId !== peerId);
        return [{ peerId, lastMessage: m }, ...rest];
      });
      if (peerId === selectedPeerId) {
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      }
    });
  }, [subscribe, currentUser?.id, selectedPeerId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, selectedPeerId]);

  const convMap = useMemo(() => new Map(conversations.map((c) => [c.peerId, c.lastMessage])), [conversations]);

  const q = search.trim().toLowerCase();
  const peopleList = useMemo(() => {
    return activePeople
      .filter((p) => !q || [p.name, p.title, p.department, p.role].some((v) => (v ?? '').toLowerCase().includes(q)))
      .sort((a, b) => {
        const la = convMap.get(a.id)?.timestamp ?? '';
        const lb = convMap.get(b.id)?.timestamp ?? '';
        if (la !== lb) return lb.localeCompare(la);
        return a.name.localeCompare(b.name);
      });
  }, [activePeople, q, convMap]);

  const selectedPeer = activePeople.find((p) => p.id === selectedPeerId) ?? null;

  // Projects the current user can create tasks in (or any active project)
  const assignableProjects = useMemo(
    () => projects.filter((p) => p.status !== 'archived').sort((a, b) => a.name.localeCompare(b.name)),
    [projects]
  );

  const selectPeer = (userId: string) => {
    setSelectedPeerId(userId);
    navigate({ view: 'messages', userId });
  };

  const send = async () => {
    const text = draft.trim();
    if ((!text && !pendingFile) || !selectedPeerId || sending) return;
    setSending(true);
    const fileToSend = pendingFile;
    setDraft('');
    setPendingFile(null);
    try {
      let msg: DirectMessage;
      if (fileToSend) {
        const form = new FormData();
        form.append('file', fileToSend);
        if (text) form.append('text', text);
        msg = await api.upload<DirectMessage>(`/api/dm/${selectedPeerId}/upload`, form);
      } else {
        msg = await api.post<DirectMessage>(`/api/dm/${selectedPeerId}`, { text });
      }
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      setConversations((prev) => [{ peerId: selectedPeerId, lastMessage: msg }, ...prev.filter((c) => c.peerId !== selectedPeerId)]);
    } catch (err: any) {
      setDraft(text);
      if (fileToSend) setPendingFile(fileToSend);
      showToast(err.message || 'Could not send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const openTodoModal = () => {
    setTodoTitle('');
    setTodoDesc('');
    setTodoPriority('medium');
    setTodoDueDate(new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
    setTodoProjectId(assignableProjects[0]?.id ?? '');
    setTodoOpen(true);
  };

  const submitTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !todoTitle.trim() || !todoProjectId) return;
    setTodoSaving(true);
    try {
      const created = await api.post<Task>(`/api/projects/${todoProjectId}/tasks`, {
        title: todoTitle.trim(),
        description: todoDesc.trim(),
        assigneeId: selectedPeer.id,
        priority: todoPriority,
        dueDate: todoDueDate,
        status: 'todo',
      });
      const proj = assignableProjects.find((p) => p.id === todoProjectId);
      const msg = await api.post<DirectMessage>(`/api/dm/${selectedPeer.id}`, {
        text: `Assigned you a to-do in **${proj?.name ?? 'project'}**: ${created.title}`,
        taskId: created.id,
        projectId: todoProjectId,
        taskTitle: created.title,
      });
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      setConversations((prev) => [{ peerId: selectedPeer.id, lastMessage: msg }, ...prev.filter((c) => c.peerId !== selectedPeer.id)]);
      setTodoOpen(false);
      showToast(`To-do assigned to ${selectedPeer.name}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not assign to-do', 'error');
    } finally {
      setTodoSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <TopBar crumbs={['Messages']} />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left column: team members / conversations */}
        <aside
          aria-label="People"
          className={`${selectedPeer ? 'hidden md:flex' : 'flex'} w-full md:w-72 lg:w-80 shrink-0 flex-col border-r border-line bg-canvas min-h-0`}
        >
          <div className="p-3 border-b border-line space-y-2">
            <div className="flex items-center justify-between">
              <h1 className="text-sm font-semibold text-fg">Direct messages</h1>
              <span className="text-xs text-fg-faint">{activePeople.length} people</span>
            </div>
            <SearchInput value={search} onChange={setSearch} placeholder="Search team member or leader…" label="Search people" />
          </div>

          <ul className="flex-1 overflow-y-auto divide-y divide-line">
            {peopleList.length === 0 ? (
              <li className="p-6 text-center text-sm text-fg-faint">No matching people.</li>
            ) : (
              peopleList.map((person) => {
                const last = convMap.get(person.id);
                const isSelected = person.id === selectedPeerId;
                return (
                  <li key={person.id}>
                    <button
                      onClick={() => selectPeer(person.id)}
                      className={`w-full flex items-start gap-3 px-3 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-selected' : 'hover:bg-subtle'
                      }`}
                    >
                      <div className="relative shrink-0 mt-0.5">
                        <Avatar src={person.avatar} name={person.name} size={32} />
                        <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-canvas ${STATUS_DOT[person.status]}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-fg truncate">{person.name}</span>
                          {last && <span className="text-micro text-fg-faint shrink-0">{timeAgo(last.timestamp)}</span>}
                        </div>
                        <p className="text-xs text-fg-muted truncate">
                          {last ? (
                            <>
                              {last.senderId === currentUser?.id ? 'You: ' : ''}
                              {last.taskTitle ? `To-do: ${last.taskTitle}` : last.attachment ? `File: ${last.attachment.name}` : last.text}
                            </>
                          ) : (
                            person.title || person.department
                          )}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        {/* Right column: active 1-on-1 thread */}
        <section className={`${selectedPeer ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 min-h-0 bg-canvas`}>
          {!selectedPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-fg-muted">
              <MessageSquare size={28} className="text-fg-faint mb-2" />
              <p className="text-sm font-medium text-fg">Personal chat & quick to-dos</p>
              <p className="text-meta text-fg-faint mt-1 max-w-sm">
                Select any team member, project lead, or admin on the left to send a message or assign a to-do directly.
              </p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="px-4 py-2.5 border-b border-line flex items-center justify-between gap-3 bg-surface/60">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    onClick={() => {
                      setSelectedPeerId(null);
                      navigate({ view: 'messages' });
                    }}
                    className="md:hidden w-8 h-8 flex items-center justify-center rounded-md text-fg-muted hover:bg-hover"
                    aria-label="Back to people"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ view: 'team', userId: selectedPeer.id })}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity"
                    title={`View ${selectedPeer.name}'s profile`}
                  >
                    <Avatar src={selectedPeer.avatar} name={selectedPeer.name} size={30} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-fg truncate hover:underline underline-offset-2">{selectedPeer.name}</span>
                        <Tag tone={selectedPeer.role === 'admin' ? 'blue' : selectedPeer.role === 'pm' ? 'amber' : 'gray'}>
                          {selectedPeer.role === 'admin' ? 'Admin' : selectedPeer.role === 'pm' ? 'Leader' : 'Member'}
                        </Tag>
                      </div>
                      <p className="text-xs text-fg-faint truncate">{selectedPeer.title}</p>
                    </div>
                  </button>
                </div>
                {assignableProjects.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={openTodoModal} className="shrink-0">
                    <CheckSquare size={14} /> Assign to-do
                  </Button>
                )}
              </div>

              {/* Message thread (WhatsApp-style left/right bubbles) */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-1.5">
                {loadingMsgs ? (
                  <div role="status" aria-label="Loading messages" className="space-y-3 py-2">
                    <div className="flex items-end gap-2">
                      <Bone className="w-7 h-7 rounded-full shrink-0" />
                      <Bone className="h-11 w-48 rounded-2xl rounded-bl-sm" />
                    </div>
                    <div className="flex justify-end">
                      <Bone className="h-10 w-40 rounded-2xl rounded-br-sm" />
                    </div>
                    <div className="flex items-end gap-2">
                      <Bone className="w-7 h-7 rounded-full shrink-0" />
                      <Bone className="h-14 w-60 rounded-2xl rounded-bl-sm" />
                    </div>
                    <div className="flex justify-end">
                      <Bone className="h-10 w-52 rounded-2xl rounded-br-sm" />
                    </div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-sm text-fg-faint">
                    No messages with {selectedPeer.name} yet. Say hello or assign a to-do!
                  </div>
                ) : (
                  messages.map((msg, i) => {
                    const prev = messages[i - 1];
                    const showDay = !prev || new Date(prev.timestamp).toDateString() !== new Date(msg.timestamp).toDateString();
                    const grouped = !showDay && prev?.senderId === msg.senderId && Date.parse(msg.timestamp) - Date.parse(prev.timestamp) < 5 * 60_000;
                    const isMe = msg.senderId === currentUser?.id;
                    return (
                      <React.Fragment key={msg.id}>
                        {showDay && (
                          <div className="flex items-center justify-center py-3">
                            <span className="px-3 py-0.5 rounded-full bg-subtle border border-line text-xs text-fg-faint">
                              {dayLabel(msg.timestamp)}
                            </span>
                          </div>
                        )}
                        <div className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'} ${grouped ? 'mt-0.5' : 'mt-2.5'}`}>
                          {!isMe && (
                            <div className="w-7 shrink-0">
                              {!grouped && <Avatar src={msg.senderAvatar} name={msg.senderName} size={28} />}
                            </div>
                          )}
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] px-3.5 py-2 shadow-xs ${
                              isMe
                                ? 'bg-accent-soft text-fg border border-accent/25 rounded-2xl rounded-br-sm'
                                : 'bg-subtle text-fg border border-line rounded-2xl rounded-bl-sm'
                            }`}
                          >
                            {msg.attachment && (
                              msg.attachment.mimeType.startsWith('image/') ? (
                                <DmImagePreview url={msg.attachment.downloadUrl} name={msg.attachment.name} />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => downloadDmAttachment(msg.attachment!.downloadUrl, msg.attachment!.name).catch((err) => showToast(err.message, 'error'))}
                                  className="mb-1.5 w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-line bg-surface hover:bg-hover text-left transition-colors"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <FileText size={16} className="text-accent-ink shrink-0" />
                                    <span className="min-w-0">
                                      <span className="block text-xs font-medium text-fg truncate">{msg.attachment.name}</span>
                                      <span className="block text-[10px] text-fg-faint">{msg.attachment.size}</span>
                                    </span>
                                  </span>
                                  <Download size={14} className="text-fg-muted shrink-0" />
                                </button>
                              )
                            )}
                            {msg.text && <Markdown source={msg.text} className="text-sm leading-relaxed" />}
                            {msg.taskId && msg.projectId && (
                              <button
                                onClick={() => openProject(msg.projectId!, 'tasks', msg.taskId)}
                                className="mt-2 w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-fg transition-colors"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <CheckSquare size={13} className="text-accent-ink shrink-0" />
                                  <span className="truncate">{msg.taskTitle || 'Open to-do'}</span>
                                </span>
                                <ExternalLink size={12} className="text-fg-faint shrink-0" />
                              </button>
                            )}
                            <div className={`text-[10px] text-fg-faint mt-1 ${isMe ? 'text-right' : 'text-left'}`}>
                              <time dateTime={msg.timestamp}>
                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                              </time>
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              {/* Clean WhatsApp-style text + file composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="p-3 border-t border-line bg-canvas space-y-2"
              >
                {pendingFile && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-subtle border border-line text-xs">
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText size={14} className="text-accent-ink shrink-0" />
                      <span className="truncate font-medium text-fg">{pendingFile.name}</span>
                      <span className="text-fg-faint shrink-0">({(pendingFile.size / 1024).toFixed(0)} KB)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingFile(null)}
                      className="w-6 h-6 flex items-center justify-center rounded-full text-fg-muted hover:text-fg hover:bg-hover shrink-0"
                      aria-label="Remove attachment"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendingFile(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending}
                    className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full border border-line-strong bg-surface text-fg-muted hover:text-fg hover:bg-hover transition-colors"
                    aria-label="Attach file or image"
                    title="Attach image or document"
                  >
                    <Paperclip size={17} />
                  </button>
                  <div className="flex-1 flex items-center rounded-2xl border border-line-strong bg-surface px-3.5 py-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
                    <textarea
                      rows={1}
                      placeholder={pendingFile ? 'Add a caption (optional)…' : `Message ${selectedPeer.name}…`}
                      value={draft}
                      maxLength={4000}
                      onChange={(e) => setDraft(e.target.value)}
                      aria-label={`Message ${selectedPeer.name}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          send();
                        }
                      }}
                      className="w-full resize-none max-h-32 bg-transparent text-base pointer-fine:text-sm text-fg placeholder:text-fg-faint focus:outline-none leading-relaxed [field-sizing:content]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={(!draft.trim() && !pendingFile) || sending}
                    className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full bg-accent hover:bg-accent-hover disabled:bg-hover disabled:text-fg-faint text-on-accent transition-colors"
                    aria-label="Send message"
                  >
                    <ArrowUp size={18} />
                  </button>
                </div>
                <p className="touch-hidden text-xs text-fg-faint px-2">Enter to send · Shift+Enter for a new line · Attach up to 25 MB</p>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Quick Assign To-Do Modal */}
      <Modal
        open={todoOpen}
        onClose={() => setTodoOpen(false)}
        title={selectedPeer ? `Assign to-do to ${selectedPeer.name}` : 'Assign to-do'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTodoOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="dm-todo-form" disabled={todoSaving || !todoTitle.trim() || !todoProjectId}>
              {todoSaving ? 'Assigning…' : 'Assign & share in chat'}
            </Button>
          </>
        }
      >
        <form id="dm-todo-form" onSubmit={submitTodo} className="space-y-3">
          <Field label="To-do title" required>
            <input
              data-autofocus
              required
              className={inputClass}
              value={todoTitle}
              onChange={(e) => setTodoTitle(e.target.value)}
              placeholder="e.g. Review client feedback before 5pm"
            />
          </Field>
          <Field label="Project" required>
            <select className={selectClass} value={todoProjectId} onChange={(e) => setTodoProjectId(e.target.value)} required>
              {assignableProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Priority">
              <select className={selectClass} value={todoPriority} onChange={(e) => setTodoPriority(e.target.value as TaskPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Due date">
              <input type="date" className={inputClass} value={todoDueDate} onChange={(e) => setTodoDueDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Details (optional)">
            <RichTextEditor compact rows={3} value={todoDesc} onChange={setTodoDesc} placeholder="Add bullet points or context…" />
          </Field>
        </form>
      </Modal>
    </div>
  );
};

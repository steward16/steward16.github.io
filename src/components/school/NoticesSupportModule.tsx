import React, { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Send, Plus } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, fileToDataUrl, safeDeleteDoc } from '../../lib/stewardService';
import type {
  Notice,
  SupportTicket,
  SupportMessage,
  UserProfile,
  UserRole,
} from '../../types/steward';
import { VisionLanceSocialLinks } from '../SocialLinks';

interface NoticesSupportModuleProps {
  mode: 'notices' | 'support';
  schoolId: string;
  schoolName: string;
  currentUser: UserProfile;
  role: UserRole;
  notices: Notice[];
  tickets: SupportTicket[];
  messages: SupportMessage[];
}

export const NoticesSupportModule: React.FC<NoticesSupportModuleProps> = ({
  mode,
  schoolId,
  schoolName,
  currentUser,
  role,
  notices,
  tickets,
  messages,
}) => {
  const canPostNotice = ['school_admin', 'principal', 'teacher'].includes(role);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeCat, setNoticeCat] = useState<Notice['category']>('announcement');
  const [noticeAudience, setNoticeAudience] = useState<Notice['audience']>('all');
  const [publishToSite, setPublishToSite] = useState(true);

  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Subscription & Billing');
  const [ticketPriority, setTicketPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [ticketBody, setTicketBody] = useState('');
  const [attName, setAttName] = useState('');
  const [attUrl, setAttUrl] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    const id = makeId('ntc');
    const record: Notice = {
      id,
      schoolId,
      title: noticeTitle.trim(),
      body: noticeBody.trim(),
      category: noticeCat,
      audience: noticeAudience,
      publishedToWebsite: publishToSite,
      authorUid: currentUser.uid,
      authorName: currentUser.displayName,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'notices', id), record);
      setNoticeTitle('');
      setNoticeBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `notices/${id}`);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketBody.trim()) return;
    const now = new Date().toISOString();
    const ticketId = makeId('tkt');
    const msgId = makeId('tmsg');
    const ticket: SupportTicket = {
      id: ticketId,
      schoolId,
      schoolName,
      createdByUid: currentUser.uid,
      createdByEmail: currentUser.email,
      subject: ticketSubject.trim(),
      category: ticketCategory,
      priority: ticketPriority,
      status: 'open',
      ...(attName ? { attachmentName: attName, attachmentDataUrl: attUrl } : {}),
      createdAt: now,
      updatedAt: now,
    };
    const msg: SupportMessage = {
      id: msgId,
      ticketId,
      schoolId,
      senderUid: currentUser.uid,
      senderName: currentUser.displayName,
      senderRole: role,
      body: ticketBody.trim(),
      createdAt: now,
    };
    try {
      await setDoc(doc(db, 'supportTickets', ticketId), ticket);
      await setDoc(doc(db, 'supportMessages', msgId), msg);
      setTicketSubject('');
      setTicketBody('');
      setAttName('');
      setAttUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supportTickets/${ticketId}`);
    }
  };

  const handleReply = async (ticket: SupportTicket) => {
    const body = (replyText[ticket.id] || '').trim();
    if (!body) return;
    const now = new Date().toISOString();
    const msgId = makeId('tmsg');
    const msg: SupportMessage = {
      id: msgId,
      ticketId: ticket.id,
      schoolId: ticket.schoolId,
      senderUid: currentUser.uid,
      senderName: currentUser.displayName,
      senderRole: role,
      body,
      createdAt: now,
    };
    try {
      await setDoc(doc(db, 'supportMessages', msgId), msg);
      await updateDoc(doc(db, 'supportTickets', ticket.id), { updatedAt: now });
      setReplyText((prev) => ({ ...prev, [ticket.id]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supportMessages/${msgId}`);
    }
  };

  if (mode === 'notices') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">School Notices & Announcements</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Broadcast school notices to teachers, students, parents, and your public school website.
          </p>
        </div>

        {canPostNotice && (
          <form
            onSubmit={handleCreateNotice}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
          >
            <h2 className="font-semibold text-base">Publish Notice</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Notice title"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <select
                value={noticeCat}
                onChange={(e) => setNoticeCat(e.target.value as Notice['category'])}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="announcement">Announcement</option>
                <option value="exam">Examination</option>
                <option value="holiday">Holiday</option>
                <option value="event">Event</option>
                <option value="fee">Fee Notice</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              placeholder="Write notice details..."
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <select
                  value={noticeAudience}
                  onChange={(e) => setNoticeAudience(e.target.value as Notice['audience'])}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="all">Audience: All</option>
                  <option value="teachers">Teachers Only</option>
                  <option value="students">Students Only</option>
                  <option value="parents">Parents Only</option>
                </select>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishToSite}
                    onChange={(e) => setPublishToSite(e.target.checked)}
                  />
                  Show on School Website
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Post Notice
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {notices.map((n) => (
            <div
              key={n.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {n.category} · Audience: {n.audience} · {n.createdAt.slice(0, 10)}
                </span>
                {['school_admin', 'principal'].includes(role) && (
                  <button
                    type="button"
                    onClick={() => void safeDeleteDoc('notices', n.id)}
                    className="text-rose-600 hover:underline"
                  >
                    Delete
                  </button>
                )}
              </div>
              <h3 className="font-semibold text-base">{n.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">{n.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Customer Support mode
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">VisionLance Customer Support</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Open support tickets, attach screenshots, and communicate directly with the VisionLance team.
          </p>
        </div>
        <VisionLanceSocialLinks compact />
      </div>

      <form
        onSubmit={handleCreateTicket}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
      >
        <h2 className="font-semibold text-base">New Support Request</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Ticket subject"
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <select
            value={ticketPriority}
            onChange={(e) => setTicketPriority(e.target.value as 'low' | 'medium' | 'high')}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="low">Priority: Low</option>
            <option value="medium">Priority: Medium</option>
            <option value="high">Priority: High</option>
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={ticketCategory}
            onChange={(e) => setTicketCategory(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="Subscription & Billing">Subscription & Billing</option>
            <option value="Website Builder">Website Builder</option>
            <option value="Academic & Exams">Academic & Exams</option>
            <option value="Technical Support">Technical Support</option>
          </select>
          <input
            type="file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setAttName(f.name);
              setAttUrl(await fileToDataUrl(f, 150000));
            }}
            className="text-xs self-center"
          />
        </div>
        <textarea
          rows={3}
          required
          placeholder="Describe your question or issue..."
          value={ticketBody}
          onChange={(e) => setTicketBody(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
        >
          Submit Support Ticket
        </button>
      </form>

      <div className="space-y-4">
        {tickets.map((t) => {
          const ticketMsgs = messages
            .filter((m) => m.ticketId === t.id)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return (
            <div
              key={t.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-base">{t.subject}</h3>
                  <p className="text-xs text-slate-500">
                    {t.category} · Priority: {t.priority} · Status:{' '}
                    <span className="font-semibold text-cyan-600 dark:text-cyan-400">{t.status}</span>
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-400">{t.createdAt.slice(0, 10)}</span>
              </div>

              <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                {ticketMsgs.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-lg text-xs ${
                      m.senderRole === 'super_admin'
                        ? 'bg-blue-50 dark:bg-blue-950/40'
                        : 'bg-slate-50 dark:bg-slate-900/60'
                    }`}
                  >
                    <p className="font-semibold">
                      {m.senderName} ({m.senderRole.replace('_', ' ')}) · {m.createdAt.slice(0, 16).replace('T', ' ')}
                    </p>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{m.body}</p>
                  </div>
                ))}
              </div>

              {t.status !== 'closed' && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Reply to support thread..."
                    value={replyText[t.id] || ''}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => void handleReply(t)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-cyan-600 text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Reply
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

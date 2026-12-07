import React, { useState } from 'react';
import { ArrowLeft, Mail, Phone, MapPin, Calendar, Building2, BookOpen, Users, AlertTriangle } from 'lucide-react';
import type { SchoolWebsite, Notice, StaffMember, WebsiteCustomSection } from '../types/steward';
import { CONFIGURED_BASE_DOMAIN } from '../lib/firebase';

interface PublicWebsiteViewProps {
  website: SchoolWebsite;
  notices: Notice[];
  staff: StaffMember[];
  unavailableReason?: 'suspended' | 'deleted' | null;
  onClose: () => void;
}

type WebsitePage = 'home' | 'about' | 'staff' | 'admissions' | 'facilities' | 'gallery' | 'notices' | 'contact';

export const PublicWebsiteView: React.FC<PublicWebsiteViewProps> = ({
  website,
  notices,
  staff,
  unavailableReason = null,
  onClose,
}) => {
  const [page, setPage] = useState<WebsitePage>('home');
  const primaryColor = website.primaryColor || '#0A1628';
  const accentColor = website.accentColor || '#0891B2';
  const publicNotices = notices.filter((n) => n.publishedToWebsite);
  const hiddenPages = new Set(website.hiddenPages || []);

  if (unavailableReason || website.suspended) {
    const isDeleted = unavailableReason === 'deleted';
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#071120] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-center shadow-sm">
          <div className="w-11 h-11 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold">
            {isDeleted ? 'School Website Removed' : 'School Website Suspended'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isDeleted
              ? `${website.schoolName} has been deleted, so its public school website is no longer available.`
              : `${website.schoolName} is currently suspended, so its public website is temporarily offline.`}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return
          </button>
        </div>
      </div>
    );
  }

  const allNavItems: { id: WebsitePage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'staff', label: 'Faculty' },
    { id: 'admissions', label: 'Admissions' },
    { id: 'facilities', label: 'Facilities' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'notices', label: 'Notices' },
    { id: 'contact', label: 'Contact' },
  ];
  const navItems = allNavItems.filter((item) => item.id === 'home' || !hiddenPages.has(item.id));

  const domainDisplay = website.customDomain?.trim() || `${website.slug}.${CONFIGURED_BASE_DOMAIN}`;

  const renderCustomSections = (targetPage: WebsiteCustomSection['page']) => {
    const blocks = (website.customSections || []).filter((s) => s.page === targetPage);
    if (blocks.length === 0) return null;
    return (
      <div className="space-y-8 border-t border-slate-200 dark:border-slate-800 pt-10">
        {blocks.map((sec) => {
          if (sec.type === 'banner') {
            return (
              <section
                key={sec.id}
                className="p-6 sm:p-8 rounded-2xl text-white space-y-2"
                style={{ backgroundColor: primaryColor }}
              >
                {sec.subtitle && <p className="text-xs font-semibold text-cyan-300">{sec.subtitle}</p>}
                <h2 className="text-2xl font-bold">{sec.title}</h2>
                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{sec.body}</p>
              </section>
            );
          }
          if (sec.type === 'two_column') {
            return (
              <section key={sec.id} className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 space-y-2">
                  {sec.subtitle && (
                    <p className="text-xs font-semibold" style={{ color: accentColor }}>
                      {sec.subtitle}
                    </p>
                  )}
                  <h2 className="text-2xl font-bold">{sec.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {sec.body}
                  </p>
                </div>
                <div className="md:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <img
                    src={sec.imageUrl || '/src/assets/images/website_template_science_1796262909817.jpg'}
                    alt={sec.title}
                    className="w-full h-56 object-cover"
                  />
                </div>
              </section>
            );
          }
          if (sec.type === 'highlights') {
            const parts = sec.body.split('|').map((p) => p.trim()).filter(Boolean);
            return (
              <section key={sec.id} className="space-y-4">
                <h2 className="text-xl font-bold">{sec.title}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {parts.map((part, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 font-semibold text-sm"
                    >
                      {part}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (sec.type === 'cta') {
            return (
              <section
                key={sec.id}
                className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <h2 className="text-xl font-bold">{sec.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{sec.body}</p>
                </div>
                {sec.buttonLabel && (
                  <button
                    type="button"
                    onClick={() => setPage(sec.buttonTarget || 'admissions')}
                    className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white whitespace-nowrap"
                    style={{ backgroundColor: accentColor }}
                  >
                    {sec.buttonLabel}
                  </button>
                )}
              </section>
            );
          }
          return (
            <section key={sec.id} className="space-y-2 max-w-3xl">
              {sec.subtitle && (
                <p className="text-xs font-semibold" style={{ color: accentColor }}>
                  {sec.subtitle}
                </p>
              )}
              <h2 className="text-2xl font-bold">{sec.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {sec.body}
              </p>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#071120] dark:text-slate-100">
      {/* Subdomain preview utility bar */}
      <div className="bg-slate-900 text-slate-200 px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Steward
          </button>
          <span className="font-mono text-cyan-300 truncate">{domainDisplay}</span>
          <span className="text-slate-400 hidden sm:inline">·</span>
          <span className="text-slate-400 hidden sm:inline">
            {website.published ? 'Published Site' : 'Draft Preview'}
          </span>
        </div>
        <span className="text-slate-400 whitespace-nowrap">
          Template: {website.template.replace('_', ' ')}
        </span>
      </div>

      {/* School Website Top Bar */}
      <header
        className="border-b border-slate-200 dark:border-slate-800 px-6 py-4"
        style={
          website.template === 'himalayan_crest'
            ? { backgroundColor: primaryColor, color: '#ffffff' }
            : undefined
        }
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            {website.logoUrl ? (
              <img
                src={website.logoUrl}
                alt={website.schoolName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-lg object-cover bg-white p-0.5 shrink-0"
              />
            ) : (
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                {website.schoolName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="text-lg font-bold tracking-tight truncate">{website.schoolName}</span>
          </div>

          <nav className="flex flex-wrap items-center gap-5 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`whitespace-nowrap shrink-0 transition-opacity pb-0.5 ${
                  page === item.id ? 'border-b-2 opacity-100' : 'opacity-75 hover:opacity-100'
                }`}
                style={page === item.id ? { borderColor: accentColor } : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {!hiddenPages.has('admissions') && (
            <button
              type="button"
              onClick={() => setPage('admissions')}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              Admissions Inquiry
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-12">
        {page === 'home' && (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {website.tagline || 'Academic Excellence & Character'}
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                  {website.heroTitle || `Welcome to ${website.schoolName}`}
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {website.heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {!hiddenPages.has('admissions') && (
                    <button
                      type="button"
                      onClick={() => setPage('admissions')}
                      className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white whitespace-nowrap"
                      style={{ backgroundColor: accentColor }}
                    >
                      Apply for Admission
                    </button>
                  )}
                  {!hiddenPages.has('about') && (
                    <button
                      type="button"
                      onClick={() => setPage('about')}
                      className="px-5 py-2.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Explore Our School
                    </button>
                  )}
                </div>
              </div>
              <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 min-h-[280px]">
                <img
                  src={website.heroImageUrl || '/src/assets/images/hero_steward_campus_1796262908213.jpg'}
                  alt={website.schoolName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </section>

            <section className="border-t border-slate-200 dark:border-slate-800 pt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <h2 className="text-xl font-semibold">Message from the Principal</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {website.principalName || 'Principal'} · {website.principalTitle || 'Academic Leadership'}
                </p>
              </div>
              <div className="md:col-span-2 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {website.principalMessage}
              </div>
            </section>

            {renderCustomSections('home')}

            <section className="border-t border-slate-200 dark:border-slate-800 pt-10">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold">Latest Notices &amp; Events</h2>
                {!hiddenPages.has('notices') && (
                  <button
                    type="button"
                    onClick={() => setPage('notices')}
                    className="text-sm font-medium hover:underline"
                    style={{ color: accentColor }}
                  >
                    View all notices
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {publicNotices.slice(0, 3).map((notice) => (
                  <article
                    key={notice.id}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {notice.category} · {notice.createdAt.slice(0, 10)}
                    </p>
                    <h3 className="font-semibold text-base">{notice.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">{notice.body}</p>
                  </article>
                ))}
                {(website.newsEvents || []).slice(0, Math.max(0, 3 - publicNotices.length)).map((ev, idx) => (
                  <article
                    key={idx}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{ev.date}</p>
                    <h3 className="font-semibold text-base">{ev.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{ev.summary}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {page === 'about' && (
          <section className="space-y-8">
            <div className="max-w-3xl space-y-6">
              <h1 className="text-3xl font-bold">{website.aboutTitle || `About ${website.schoolName}`}</h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {website.aboutBody}
              </p>
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h2 className="text-xl font-semibold">Principal&apos;s Message</h2>
                <p className="text-sm text-slate-500">
                  {website.principalName} · {website.principalTitle}
                </p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {website.principalMessage}
                </p>
              </div>
            </div>
            {renderCustomSections('about')}
          </section>
        )}

        {page === 'staff' && (
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5" style={{ color: accentColor }} />
              <h1 className="text-2xl font-bold">Teachers &amp; Leadership</h1>
            </div>
            {staff.length === 0 ? (
              <p className="text-sm text-slate-500">
                Faculty profiles added inside the school directory will appear here automatically.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {staff
                  .filter((s) => s.status === 'active')
                  .map((member) => (
                    <div
                      key={member.id}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
                    >
                      <h3 className="font-semibold">{member.fullName}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {member.staffType} {member.qualification ? `· ${member.qualification}` : ''}
                      </p>
                      {member.subjectsSummary && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">
                          {member.subjectsSummary}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}

        {page === 'admissions' && (
          <section className="space-y-8">
            <div className="max-w-3xl space-y-6">
              <div className="flex items-center gap-3">
                <BookOpen className="w-5 h-5" style={{ color: accentColor }} />
                <h1 className="text-2xl font-bold">Admissions Information</h1>
              </div>
              <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-4">
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {website.admissionsInfo}
                </p>
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-sm space-y-1">
                  <p>
                    <span className="font-medium">Admissions Desk Email:</span> {website.contactEmail}
                  </p>
                  <p>
                    <span className="font-medium">Phone:</span> {website.contactPhone || 'Contact school office'}
                  </p>
                </div>
              </div>
            </div>
            {renderCustomSections('admissions')}
          </section>
        )}

        {page === 'facilities' && (
          <section className="space-y-8">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <Building2 className="w-5 h-5" style={{ color: accentColor }} />
                <h1 className="text-2xl font-bold">Campus Facilities</h1>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(website.facilities || []).map((f, i) => (
                  <div
                    key={i}
                    className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <h3 className="font-semibold text-base">{f.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{f.description}</p>
                  </div>
                ))}
              </div>
            </div>
            {renderCustomSections('facilities')}
          </section>
        )}

        {page === 'gallery' && (
          <section className="space-y-6">
            <h1 className="text-2xl font-bold">Campus Gallery</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {(website.galleryImages || []).map((img, i) => (
                <figure
                  key={i}
                  className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                >
                  <img
                    src={img.imageUrl}
                    alt={img.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-52 object-cover"
                  />
                  <figcaption className="px-4 py-3 text-sm font-medium">{img.caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {page === 'notices' && (
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5" style={{ color: accentColor }} />
              <h1 className="text-2xl font-bold">Notices &amp; News</h1>
            </div>
            <div className="space-y-4">
              {publicNotices.map((n) => (
                <div
                  key={n.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <p className="text-xs text-slate-500">
                    {n.category} · {n.createdAt.slice(0, 10)} · {n.authorName}
                  </p>
                  <h3 className="font-semibold text-lg">{n.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">{n.body}</p>
                </div>
              ))}
              {(website.newsEvents || []).map((ev, idx) => (
                <div
                  key={`ev_${idx}`}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <p className="text-xs text-slate-500 font-mono">{ev.date}</p>
                  <h3 className="font-semibold text-lg">{ev.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{ev.summary}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-2xl space-y-6">
            <h1 className="text-2xl font-bold">Contact {website.schoolName}</h1>
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-slate-500" />
                <span>{website.contactEmail || 'Not configured'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-slate-500" />
                <span>{website.contactPhone || 'Not configured'}</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-slate-500" />
                <span>{website.contactAddress || 'Not configured'}</span>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-6 mt-12 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} {website.schoolName}</span>
          <span>Powered by Steward · Developed by VisionLance</span>
        </div>
      </footer>
    </div>
  );
};

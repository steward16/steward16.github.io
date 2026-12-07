import React, { useState, useEffect } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  Globe,
  Eye,
  CheckCircle2,
  Lock,
  Monitor,
  Tablet,
  Smartphone,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layout,
  FileText,
  Palette,
  Image as ImageIcon,
  Type,
  Columns,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, CONFIGURED_BASE_DOMAIN } from '../../lib/firebase';
import { fileToDataUrl, makeId, slugify } from '../../lib/stewardService';
import type {
  School,
  SchoolWebsite,
  SchoolSubscription,
  WebsiteCustomSection,
} from '../../types/steward';

interface WebsiteBuilderModuleProps {
  school: School;
  subscription: SchoolSubscription | null;
  website: SchoolWebsite | null;
  onPreviewWebsite: (site: SchoolWebsite) => void;
  onUpgradePlan: () => void;
}

type EditorPage = 'home' | 'about' | 'staff' | 'admissions' | 'facilities' | 'gallery' | 'notices' | 'contact';
type SidebarTab = 'insert' | 'pages' | 'themes';
type DeviceMode = 'desktop' | 'tablet' | 'mobile';

const PAGE_LIST: { id: EditorPage; label: string; hideable: boolean }[] = [
  { id: 'home', label: 'Home', hideable: false },
  { id: 'about', label: 'About', hideable: true },
  { id: 'staff', label: 'Faculty', hideable: true },
  { id: 'admissions', label: 'Admissions', hideable: true },
  { id: 'facilities', label: 'Facilities', hideable: true },
  { id: 'gallery', label: 'Gallery', hideable: true },
  { id: 'notices', label: 'Notices', hideable: true },
  { id: 'contact', label: 'Contact', hideable: true },
];

export const WebsiteBuilderModule: React.FC<WebsiteBuilderModuleProps> = ({
  school,
  subscription,
  website,
  onPreviewWebsite,
  onUpgradePlan,
}) => {
  const isSchoolSuspended = school.status !== 'active' || Boolean(website?.suspended);
  const isExpired =
    subscription &&
    (subscription.status === 'expired' ||
      subscription.status === 'suspended' ||
      subscription.status === 'cancelled' ||
      new Date(subscription.expiresAt).getTime() < Date.now());
  const canUseBuilder =
    !isSchoolSuspended &&
    subscription &&
    (subscription.websiteBuilderEnabled || subscription.status === 'trial') &&
    !isExpired;

  const [form, setForm] = useState<SchoolWebsite>(
    website || {
      schoolId: school.id,
      slug: school.slug,
      template: 'himalayan_crest',
      published: false,
      schoolName: school.name,
      tagline: school.tagline || 'Shaping Future Leaders',
      primaryColor: '#0A1628',
      accentColor: '#0891B2',
      heroTitle: `Welcome to ${school.name}`,
      heroSubtitle: 'Quality education, attentive mentorship, and modern learning facilities.',
      heroImageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg',
      aboutTitle: `About ${school.name}`,
      aboutBody: `${school.name} delivers disciplined academics and holistic student growth.`,
      principalName: 'Principal',
      principalTitle: 'Principal',
      principalMessage: 'Welcome to our school community.',
      admissionsInfo: 'Admissions open for the upcoming academic session.',
      contactEmail: school.email,
      contactPhone: school.phone || '',
      contactAddress: `${school.city || ''}, ${school.country || 'Nepal'}`,
      facilities: [
        { title: 'Science & STEM Lab', description: 'Modern equipment for hands-on experiments.' },
        { title: 'School Library', description: 'Rich reference and reading collections.' },
      ],
      galleryImages: [
        { caption: 'Campus', imageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg' },
        { caption: 'Library', imageUrl: '/src/assets/images/website_template_library_1796262908168.jpg' },
      ],
      newsEvents: [],
      customSections: [],
      hiddenPages: [],
      updatedAt: new Date().toISOString(),
    }
  );

  const [activePage, setActivePage] = useState<EditorPage>('home');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('insert');
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [selectedCustomId, setSelectedCustomId] = useState<string | null>(null);
  const [selectedCoreBlock, setSelectedCoreBlock] = useState<
    'hero' | 'principal' | 'about' | 'admissions' | 'contact'
  >('hero');
  const [saved, setSaved] = useState(false);

  // Quick add inputs for facilities / gallery
  const [newFacilityTitle, setNewFacilityTitle] = useState('');
  const [newFacilityDesc, setNewFacilityDesc] = useState('');
  const [newGalleryCaption, setNewGalleryCaption] = useState('');

  useEffect(() => {
    if (website) {
      setForm({
        ...website,
        customSections: website.customSections || [],
        hiddenPages: website.hiddenPages || [],
      });
    }
  }, [website]);

  if (!canUseBuilder) {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 max-w-2xl">
        <div className="flex items-center gap-2 text-amber-600">
          <Lock className="w-5 h-5" />
          <h2 className="text-lg font-bold">
            {isSchoolSuspended ? 'School & Website Suspended' : 'School Website Builder Locked'}
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {isSchoolSuspended
            ? `This school is currently marked as "${school.status}", so its public website has also been suspended and unpublished. Contact Steward Administration to restore school and website access.`
            : isExpired
              ? 'Your school subscription is inactive or expired. All your website pages and school data remain preserved. Renew your plan to publish and edit your website.'
              : 'The visual School Website Builder is included in Enterprise or custom website-enabled packages.'}
        </p>
        {!isSchoolSuspended && (
          <button
            type="button"
            onClick={onUpgradePlan}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Manage Subscription &amp; Renew
          </button>
        )}
      </div>
    );
  }

  const handleSave = async (publishState?: boolean) => {
    if (isSchoolSuspended) return;
    const next: SchoolWebsite = {
      ...form,
      slug: slugify(form.slug || school.slug),
      published: publishState !== undefined ? publishState : form.published,
      customSections: (form.customSections || []).slice(0, 25),
      hiddenPages: (form.hiddenPages || []).slice(0, 10),
      updatedAt: new Date().toISOString(),
    };
    setForm(next);
    try {
      await setDoc(doc(db, 'websites', school.id), next);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `websites/${school.id}`);
    }
  };

  const addCustomSection = (type: WebsiteCustomSection['type']) => {
    const targetPage: WebsiteCustomSection['page'] =
      activePage === 'about' || activePage === 'admissions' || activePage === 'facilities'
        ? activePage
        : 'home';
    const defaults: Record<WebsiteCustomSection['type'], { title: string; body: string }> = {
      text: {
        title: 'Academic Spotlight',
        body: 'Describe your programs, student clubs, or academic achievements here.',
      },
      banner: {
        title: 'Important School Announcement',
        body: 'Highlight upcoming scholarship dates, open houses, or seasonal schedules.',
      },
      two_column: {
        title: 'Why Families Choose Us',
        body: 'Small class sizes, dedicated mentorship, and transparent parent communication powered by Steward.',
      },
      cta: {
        title: 'Schedule a Campus Visit',
        body: 'Meet our faculty and tour our science labs and library.',
      },
      highlights: {
        title: 'Campus Key Highlights',
        body: 'STEM Labs | Qualified Faculty | Holistic Co-Curriculars',
      },
    };
    const nextSection: WebsiteCustomSection = {
      id: makeId('sec'),
      page: targetPage,
      type,
      title: defaults[type].title,
      subtitle: type === 'banner' ? 'Featured Update' : '',
      body: defaults[type].body,
      imageUrl:
        type === 'two_column'
          ? '/src/assets/images/website_template_science_1796262909817.jpg'
          : undefined,
      buttonLabel: type === 'cta' ? 'Apply Now' : undefined,
      buttonTarget: type === 'cta' ? 'admissions' : undefined,
    };
    setForm((prev) => ({
      ...prev,
      customSections: [...(prev.customSections || []), nextSection],
    }));
    setSelectedCustomId(nextSection.id);
    setSidebarTab('insert');
  };

  const moveSection = (id: string, dir: -1 | 1) => {
    const list = [...(form.customSections || [])];
    const idx = list.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(targetIdx, 0, item);
    setForm({ ...form, customSections: list });
  };

  const updateCustomSection = (id: string, patch: Partial<WebsiteCustomSection>) => {
    setForm((prev) => ({
      ...prev,
      customSections: (prev.customSections || []).map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  };

  const deleteCustomSection = (id: string) => {
    setForm((prev) => ({
      ...prev,
      customSections: (prev.customSections || []).filter((s) => s.id !== id),
    }));
    if (selectedCustomId === id) setSelectedCustomId(null);
  };

  const togglePageVisibility = (pageId: string) => {
    const hidden = new Set(form.hiddenPages || []);
    if (hidden.has(pageId)) hidden.delete(pageId);
    else hidden.add(pageId);
    setForm({ ...form, hiddenPages: Array.from(hidden) });
  };

  const pageCustomSections = (form.customSections || []).filter(
    (s) => s.page === (activePage === 'about' || activePage === 'admissions' || activePage === 'facilities' ? activePage : 'home')
  );
  const selectedSection = (form.customSections || []).find((s) => s.id === selectedCustomId) || null;
  const accentColor = form.accentColor || '#0891B2';
  const primaryColor = form.primaryColor || '#0A1628';

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Layout className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <h1 className="text-lg font-bold tracking-tight">Visual School Website Studio</h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-mono text-cyan-600 dark:text-cyan-400">
              {form.customDomain || `${form.slug}.${CONFIGURED_BASE_DOMAIN}`}
            </span>{' '}
            · {form.published ? 'Published Live' : 'Draft Mode'}
          </p>
        </div>

        {/* Device Viewport Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            title="Desktop preview"
            className={`p-1.5 rounded-md ${
              device === 'desktop' ? 'bg-white dark:bg-slate-800 shadow-sm text-cyan-600' : 'text-slate-500'
            }`}
          >
            <Monitor className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDevice('tablet')}
            title="Tablet preview"
            className={`p-1.5 rounded-md ${
              device === 'tablet' ? 'bg-white dark:bg-slate-800 shadow-sm text-cyan-600' : 'text-slate-500'
            }`}
          >
            <Tablet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            title="Mobile preview"
            className={`p-1.5 rounded-md ${
              device === 'mobile' ? 'bg-white dark:bg-slate-800 shadow-sm text-cyan-600' : 'text-slate-500'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saved && (
            <span className="text-xs font-semibold text-emerald-600 inline-flex items-center gap-1 mr-1">
              <CheckCircle2 className="w-4 h-4" />
              Saved
            </span>
          )}
          <button
            type="button"
            onClick={() => onPreviewWebsite(form)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
          >
            <Eye className="w-3.5 h-3.5" />
            Full Preview
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 dark:bg-slate-700 text-white"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void handleSave(!form.published)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg text-white ${
              form.published ? 'bg-amber-600' : 'bg-cyan-600'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            {form.published ? 'Unpublish' : 'Publish Site'}
          </button>
        </div>
      </div>

      {/* Editor Workspace: Interactive Visual Canvas + Right Google-Sites Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Live Interactive Canvas */}
        <div className="xl:col-span-8 bg-slate-200/70 dark:bg-[#050C18] border border-slate-300 dark:border-slate-800 rounded-xl p-4 sm:p-6 overflow-x-auto">
          <div
            className={`bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden transition-all mx-auto ${
              device === 'desktop'
                ? 'w-full'
                : device === 'tablet'
                  ? 'max-w-[720px]'
                  : 'max-w-[380px]'
            }`}
          >
            {/* Interactive Canvas Header */}
            <header
              className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4"
              style={
                form.template === 'himalayan_crest'
                  ? { backgroundColor: primaryColor, color: '#ffffff' }
                  : undefined
              }
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt={form.schoolName}
                    className="w-8 h-8 rounded object-cover bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    {form.schoolName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="font-bold text-sm truncate">{form.schoolName}</span>
              </div>
              <nav className="flex flex-wrap items-center gap-3 text-xs font-medium">
                {PAGE_LIST.filter((p) => !(form.hiddenPages || []).includes(p.id)).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActivePage(p.id);
                      setSelectedCustomId(null);
                    }}
                    className={`pb-0.5 transition-opacity ${
                      activePage === p.id ? 'border-b-2 opacity-100 font-semibold' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={activePage === p.id ? { borderColor: accentColor } : undefined}
                  >
                    {p.label}
                  </button>
                ))}
              </nav>
            </header>

            {/* Interactive Canvas Body */}
            <div className="p-6 space-y-6">
              {activePage === 'home' && (
                <>
                  {/* Click-to-edit Hero */}
                  <div
                    onClick={() => {
                      setSelectedCustomId(null);
                      setSelectedCoreBlock('hero');
                      setSidebarTab('insert');
                    }}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-colors grid grid-cols-1 md:grid-cols-12 gap-5 items-center ${
                      selectedCoreBlock === 'hero' && !selectedCustomId
                        ? 'border-cyan-500 bg-cyan-50/30 dark:bg-cyan-950/20'
                        : 'border-dashed border-slate-200 dark:border-slate-800 hover:border-cyan-400'
                    }`}
                  >
                    <div className="md:col-span-6 space-y-2">
                      <p className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                        {form.tagline || 'School Tagline'}
                      </p>
                      <h2 className="text-2xl font-bold leading-tight">{form.heroTitle}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{form.heroSubtitle}</p>
                      <div className="pt-2 flex gap-2">
                        <span
                          className="px-3 py-1.5 rounded-md text-white text-xs font-semibold"
                          style={{ backgroundColor: accentColor }}
                        >
                          Apply for Admission
                        </span>
                      </div>
                    </div>
                    <div className="md:col-span-6 rounded-lg overflow-hidden h-44 bg-slate-100 dark:bg-slate-900">
                      <img
                        src={form.heroImageUrl || '/src/assets/images/hero_steward_campus_1796262908213.jpg'}
                        alt={form.schoolName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Click-to-edit Principal Message */}
                  <div
                    onClick={() => {
                      setSelectedCustomId(null);
                      setSelectedCoreBlock('principal');
                      setSidebarTab('insert');
                    }}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-colors space-y-1.5 ${
                      selectedCoreBlock === 'principal' && !selectedCustomId
                        ? 'border-cyan-500 bg-cyan-50/30 dark:bg-cyan-950/20'
                        : 'border-dashed border-slate-200 dark:border-slate-800 hover:border-cyan-400'
                    }`}
                  >
                    <h3 className="text-sm font-bold">
                      Message from {form.principalName || 'Principal'}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{form.principalMessage}</p>
                  </div>
                </>
              )}

              {activePage === 'about' && (
                <div
                  onClick={() => {
                    setSelectedCustomId(null);
                    setSelectedCoreBlock('about');
                    setSidebarTab('insert');
                  }}
                  className="p-4 rounded-xl border-2 border-cyan-500/60 cursor-pointer space-y-2"
                >
                  <h2 className="text-xl font-bold">{form.aboutTitle || `About ${form.schoolName}`}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {form.aboutBody}
                  </p>
                </div>
              )}

              {activePage === 'admissions' && (
                <div
                  onClick={() => {
                    setSelectedCustomId(null);
                    setSelectedCoreBlock('admissions');
                    setSidebarTab('insert');
                  }}
                  className="p-5 rounded-xl border-2 border-cyan-500/60 cursor-pointer space-y-2"
                >
                  <h2 className="text-xl font-bold">Admissions Information</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {form.admissionsInfo}
                  </p>
                </div>
              )}

              {activePage === 'facilities' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold">Campus Facilities</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(form.facilities || []).map((f, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-sm">{f.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{f.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              facilities: (form.facilities || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="text-rose-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'gallery' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold">Campus Gallery</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(form.galleryImages || []).map((img, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 relative"
                      >
                        <img src={img.imageUrl} alt={img.caption} className="w-full h-36 object-cover" />
                        <div className="p-2.5 flex items-center justify-between text-xs">
                          <span className="font-medium">{img.caption}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                galleryImages: (form.galleryImages || []).filter((_, i) => i !== idx),
                              })
                            }
                            className="text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'contact' && (
                <div
                  onClick={() => {
                    setSelectedCustomId(null);
                    setSelectedCoreBlock('contact');
                    setSidebarTab('insert');
                  }}
                  className="p-5 rounded-xl border-2 border-cyan-500/60 cursor-pointer space-y-1.5 text-sm"
                >
                  <h2 className="text-lg font-bold">Contact Details</h2>
                  <p>Email: {form.contactEmail}</p>
                  <p>Phone: {form.contactPhone || '—'}</p>
                  <p>Address: {form.contactAddress || '—'}</p>
                </div>
              )}

              {(activePage === 'staff' || activePage === 'notices') && (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  {activePage === 'staff'
                    ? 'Active Faculty & Leadership profiles sync automatically from your Teachers & Staff directory.'
                    : 'Published school notices sync automatically from your Notices module.'}
                </div>
              )}

              {/* Custom Drag/Orderable Page Blocks (Google Sites Style) */}
              {pageCustomSections.map((sec) => (
                <div
                  key={sec.id}
                  onClick={() => {
                    setSelectedCustomId(sec.id);
                    setSidebarTab('insert');
                  }}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-colors relative group ${
                    selectedCustomId === sec.id
                      ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-cyan-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-mono uppercase text-cyan-600 dark:text-cyan-400 font-semibold">
                      {sec.type.replace('_', ' ')} block
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(sec.id, -1);
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(sec.id, 1);
                        }}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCustomSection(sec.id);
                        }}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Remove block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-base">{sec.title}</h3>
                  {sec.subtitle && <p className="text-xs text-cyan-600 mt-0.5">{sec.subtitle}</p>}
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-line">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Google Sites Right Inspector Panel: Insert / Pages / Themes */}
        <div className="xl:col-span-4 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSidebarTab('insert')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 ${
                sidebarTab === 'insert'
                  ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'border-transparent text-slate-500'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Insert
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('pages')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 ${
                sidebarTab === 'pages'
                  ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'border-transparent text-slate-500'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Pages
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('themes')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 ${
                sidebarTab === 'themes'
                  ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'border-transparent text-slate-500'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Themes
            </button>
          </div>

          <div className="p-4 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
            {sidebarTab === 'insert' && (
              <>
                <div className="space-y-2">
                  <p className="font-semibold text-slate-500">Add Section to Current Page</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => addCustomSection('text')}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 flex items-center gap-2 text-left"
                    >
                      <Type className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>Text Block</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addCustomSection('two_column')}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 flex items-center gap-2 text-left"
                    >
                      <Columns className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>Image + Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addCustomSection('banner')}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 flex items-center gap-2 text-left"
                    >
                      <Megaphone className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>Banner Callout</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addCustomSection('highlights')}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 flex items-center gap-2 text-left"
                    >
                      <Sparkles className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>Highlights Strip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addCustomSection('cta')}
                      className="col-span-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 flex items-center gap-2 text-left"
                    >
                      <Globe className="w-4 h-4 text-cyan-500 shrink-0" />
                      <span>Call-to-Action Banner</span>
                    </button>
                  </div>
                </div>

                {/* Selected Custom Section Editor */}
                {selectedSection ? (
                  <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                    <p className="font-semibold text-cyan-600 dark:text-cyan-400">
                      Editing Selected Section
                    </p>
                    <div>
                      <label className="block font-medium mb-1">Heading</label>
                      <input
                        type="text"
                        value={selectedSection.title}
                        onChange={(e) =>
                          updateCustomSection(selectedSection.id, { title: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Subtitle (optional)</label>
                      <input
                        type="text"
                        value={selectedSection.subtitle || ''}
                        onChange={(e) =>
                          updateCustomSection(selectedSection.id, { subtitle: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">
                        {selectedSection.type === 'highlights'
                          ? 'Highlights (separate with |)'
                          : 'Body Content'}
                      </label>
                      <textarea
                        rows={3}
                        value={selectedSection.body}
                        onChange={(e) =>
                          updateCustomSection(selectedSection.id, { body: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    {selectedSection.type === 'cta' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Button Label"
                          value={selectedSection.buttonLabel || ''}
                          onChange={(e) =>
                            updateCustomSection(selectedSection.id, { buttonLabel: e.target.value })
                          }
                          className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <select
                          value={selectedSection.buttonTarget || 'admissions'}
                          onChange={(e) =>
                            updateCustomSection(selectedSection.id, {
                              buttonTarget: e.target.value as WebsiteCustomSection['buttonTarget'],
                            })
                          }
                          className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="admissions">Admissions</option>
                          <option value="about">About</option>
                          <option value="contact">Contact</option>
                          <option value="notices">Notices</option>
                        </select>
                      </div>
                    )}
                    {selectedSection.type === 'two_column' && (
                      <div>
                        <label className="block font-medium mb-1">Upload Section Photo</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const url = await fileToDataUrl(f, 120000);
                              updateCustomSection(selectedSection.id, { imageUrl: url });
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  /* Core Page Block Inspector */
                  <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                    <p className="font-semibold text-cyan-600 dark:text-cyan-400">
                      Editing Page Content ({activePage})
                    </p>
                    {(activePage === 'home' && selectedCoreBlock === 'hero') && (
                      <>
                        <div>
                          <label className="block font-medium mb-1">Hero Headline</label>
                          <input
                            type="text"
                            value={form.heroTitle || ''}
                            onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Hero Subtitle</label>
                          <textarea
                            rows={2}
                            value={form.heroSubtitle || ''}
                            onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Replace Hero Banner Image</label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) setForm({ ...form, heroImageUrl: await fileToDataUrl(f, 150000) });
                            }}
                          />
                        </div>
                      </>
                    )}

                    {(activePage === 'home' && selectedCoreBlock === 'principal') && (
                      <>
                        <div>
                          <label className="block font-medium mb-1">Principal Name</label>
                          <input
                            type="text"
                            value={form.principalName || ''}
                            onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Principal Message</label>
                          <textarea
                            rows={3}
                            value={form.principalMessage || ''}
                            onChange={(e) => setForm({ ...form, principalMessage: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </>
                    )}

                    {activePage === 'about' && (
                      <>
                        <div>
                          <label className="block font-medium mb-1">About Page Title</label>
                          <input
                            type="text"
                            value={form.aboutTitle || ''}
                            onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">About School Content</label>
                          <textarea
                            rows={4}
                            value={form.aboutBody || ''}
                            onChange={(e) => setForm({ ...form, aboutBody: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </>
                    )}

                    {activePage === 'admissions' && (
                      <div>
                        <label className="block font-medium mb-1">Admissions Details</label>
                        <textarea
                          rows={4}
                          value={form.admissionsInfo || ''}
                          onChange={(e) => setForm({ ...form, admissionsInfo: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    )}

                    {activePage === 'facilities' && (
                      <div className="space-y-2">
                        <p className="font-medium">Add Facility Card</p>
                        <input
                          type="text"
                          placeholder="Facility title"
                          value={newFacilityTitle}
                          onChange={(e) => setNewFacilityTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Short description"
                          value={newFacilityDesc}
                          onChange={(e) => setNewFacilityDesc(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newFacilityTitle.trim()) return;
                            setForm({
                              ...form,
                              facilities: [
                                ...(form.facilities || []),
                                { title: newFacilityTitle.trim(), description: newFacilityDesc.trim() },
                              ],
                            });
                            setNewFacilityTitle('');
                            setNewFacilityDesc('');
                          }}
                          className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold"
                        >
                          Add Facility
                        </button>
                      </div>
                    )}

                    {activePage === 'gallery' && (
                      <div className="space-y-2">
                        <p className="font-medium flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5" />
                          Upload Photo to Gallery
                        </p>
                        <input
                          type="text"
                          placeholder="Photo caption"
                          value={newGalleryCaption}
                          onChange={(e) => setNewGalleryCaption(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const url = await fileToDataUrl(f, 120000);
                              setForm({
                                ...form,
                                galleryImages: [
                                  ...(form.galleryImages || []),
                                  { caption: newGalleryCaption.trim() || 'Campus Highlight', imageUrl: url },
                                ],
                              });
                              setNewGalleryCaption('');
                            }
                          }}
                        />
                      </div>
                    )}

                    {activePage === 'contact' && (
                      <>
                        <div>
                          <label className="block font-medium mb-1">Contact Email</label>
                          <input
                            type="email"
                            value={form.contactEmail || ''}
                            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Contact Phone</label>
                          <input
                            type="text"
                            value={form.contactPhone || ''}
                            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Address</label>
                          <input
                            type="text"
                            value={form.contactAddress || ''}
                            onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {sidebarTab === 'pages' && (
              <div className="space-y-2">
                <p className="font-semibold text-slate-500 mb-2">Site Navigation &amp; Visibility</p>
                {PAGE_LIST.map((p) => {
                  const hidden = (form.hiddenPages || []).includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                        activePage === p.id
                          ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/30'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePage(p.id)}
                        className="font-semibold text-left flex-1"
                      >
                        {p.label}
                      </button>
                      {p.hideable && (
                        <button
                          type="button"
                          onClick={() => togglePageVisibility(p.id)}
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            hidden
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                              : 'bg-emerald-500/15 text-emerald-600'
                          }`}
                        >
                          {hidden ? 'Hidden' : 'Visible'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {sidebarTab === 'themes' && (
              <div className="space-y-4">
                <div>
                  <label className="block font-medium mb-1">Website Template</label>
                  <select
                    value={form.template}
                    onChange={(e) =>
                      setForm({ ...form, template: e.target.value as SchoolWebsite['template'] })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="himalayan_crest">Himalayan Crest (Dark Navy Header)</option>
                    <option value="modern_academy">Modern Academy (Clean Crisp White)</option>
                    <option value="classic_heritage">Classic Heritage (Editorial)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Primary Color</label>
                    <input
                      type="color"
                      value={form.primaryColor || '#0A1628'}
                      onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                      className="w-full h-9 rounded border border-slate-300 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Accent Color</label>
                    <input
                      type="color"
                      value={form.accentColor || '#0891B2'}
                      onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                      className="w-full h-9 rounded border border-slate-300 dark:border-slate-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-medium mb-1">School Display Name</label>
                  <input
                    type="text"
                    value={form.schoolName}
                    onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Tagline</label>
                  <input
                    type="text"
                    value={form.tagline || ''}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Upload School Logo</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setForm({ ...form, logoUrl: await fileToDataUrl(f, 120000) });
                    }}
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Subdomain Slug</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Custom Domain (Optional)</label>
                  <input
                    type="text"
                    placeholder="www.ourschool.edu.np"
                    value={form.customDomain || ''}
                    onChange={(e) => setForm({ ...form, customDomain: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

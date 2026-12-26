'use client';

import { useEffect, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/client/api';
import { type StoreSettingsBundle } from '@/services/settings.service';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettingsBundle | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingDevAvatar, setUploadingDevAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ settings: StoreSettingsBundle }>('/api/admin/settings')
      .then((d) => setSettings(d.settings))
      .catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل الإعدادات.'));
  }, []);

  const saveSection = async <K extends keyof StoreSettingsBundle>(key: K) => {
    if (!settings) return;
    setSavingKey(key);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ settings: StoreSettingsBundle }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ key, value: settings[key] }),
      });
      setSettings(res.settings);
      setMessage('تم حفظ الإعدادات بنجاح وتحديث المتجر.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSavingKey(null);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    setUploadingLogo(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt', settings.store_identity.name_ar);
      const res = await apiFetch<{ media: { url: string } }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      setSettings({
        ...settings,
        store_identity: { ...settings.store_identity, logo_url: res.media.url },
      });
      setMessage('تم رفع الشعار. اضغط "حفظ الهوية" لاعتماده.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الشعار.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleDeveloperAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    setUploadingDevAvatar(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('alt', settings.developer_profile.name_ar);
      const res = await apiFetch<{ media: { url: string } }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      setSettings({
        ...settings,
        developer_profile: { ...settings.developer_profile, avatar_url: res.media.url },
      });
      setMessage('تم رفع صورة المطور. اضغط "حفظ بيانات المطور" لاعتمادها.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع صورة المطور.');
    } finally {
      setUploadingDevAvatar(false);
      e.target.value = '';
    }
  };

  if (!settings) {
    return <p className="py-10 text-center text-sm text-brand-muted">جاري تحميل الإعدادات...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-ivory">إعدادات المتجر</h1>
        <p className="mt-1 text-xs text-brand-muted">
          جميع إعدادات الهوية، العملة، ساعات العمل، العنوان، التوصيل، وسائل الدفع، والسياسات قابلة للتعديل من هنا.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div data-testid="settings-saved-msg" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          {message}
        </div>
      )}

      {/* 1. Store Identity */}
      <section className="card-luxury space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-brand-gold">1. الهوية والشعار والألوان</h2>
          <button
            type="button"
            disabled={savingKey === 'store_identity'}
            onClick={() => saveSection('store_identity')}
            className="btn-gold py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ الهوية</span>
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">الاسم العربي</label>
            <input
              value={settings.store_identity.name_ar}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_identity: { ...settings.store_identity, name_ar: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الاسم الإنجليزي</label>
            <input
              dir="ltr"
              value={settings.store_identity.name_en}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_identity: { ...settings.store_identity, name_en: e.target.value },
                })
              }
              className="input-luxury text-end text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">وصف النشاط</label>
            <input
              value={settings.store_identity.tagline}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_identity: { ...settings.store_identity, tagline: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">شريط الإعلان الرئيسي بالصفحة الأولى</label>
            <input
              value={settings.store_identity.hero_announcement}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_identity: { ...settings.store_identity, hero_announcement: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">حساب Instagram</label>
            <input
              dir="ltr"
              value={settings.store_identity.instagram_url}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_identity: { ...settings.store_identity, instagram_url: e.target.value },
                })
              }
              className="input-luxury text-end text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الشعار الرسمي</label>
            <div className="flex items-center gap-3">
              {settings.store_identity.logo_url && (
                <img
                  src={settings.store_identity.logo_url}
                  alt="Logo"
                  className="h-10 w-10 rounded-lg border border-brand-gold/40 object-cover"
                />
              )}
              <label className="btn-outline-gold cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingLogo ? 'جاري الرفع...' : 'رفع شعار رسمي'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Currency & Location */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-luxury space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-brand-gold">2. العملة</h2>
            <button
              type="button"
              data-testid="save-currency-btn"
              disabled={savingKey === 'currency_config'}
              onClick={() => saveSection('currency_config')}
              className="btn-gold py-2 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>حفظ العملة</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold">رمز العملة ISO</label>
              <input
                dir="ltr"
                data-testid="currency-code-input"
                value={settings.currency_config.code}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    currency_config: { ...settings.currency_config, code: e.target.value.toUpperCase() },
                  })
                }
                className="input-luxury text-end text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">الرمز الظاهر</label>
              <input
                data-testid="currency-symbol-input"
                value={settings.currency_config.symbol}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    currency_config: { ...settings.currency_config, symbol: e.target.value },
                  })
                }
                className="input-luxury text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">الخانات العشرية</label>
              <input
                type="number"
                min={0}
                max={2}
                value={settings.currency_config.decimals}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    currency_config: { ...settings.currency_config, decimals: Number(e.target.value) || 0 },
                  })
                }
                className="input-luxury text-xs"
              />
            </div>
          </div>
        </section>

        <section className="card-luxury space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-brand-gold">3. العنوان والخريطة</h2>
            <button
              type="button"
              data-testid="save-location-btn"
              disabled={savingKey === 'location_and_contact'}
              onClick={() => saveSection('location_and_contact')}
              className="btn-gold py-2 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>حفظ العنوان</span>
            </button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">العنوان النصي</label>
            <input
              data-testid="store-address-input"
              value={settings.location_and_contact.address}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  location_and_contact: { ...settings.location_and_contact, address: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">رابط الخريطة (Google Maps)</label>
            <input
              dir="ltr"
              value={settings.location_and_contact.map_url}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  location_and_contact: { ...settings.location_and_contact, map_url: e.target.value },
                })
              }
              placeholder="https://maps.google.com/..."
              className="input-luxury text-end text-xs"
            />
          </div>
        </section>
      </div>

      {/* 4. Working Hours & Delivery Thresholds */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-luxury space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-brand-gold">4. ساعات العمل (Asia/Aden)</h2>
            <button
              type="button"
              data-testid="save-hours-btn"
              disabled={savingKey === 'working_hours'}
              onClick={() => saveSection('working_hours')}
              className="btn-gold py-2 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>حفظ الساعات</span>
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={Boolean(settings.working_hours.is_24_hours)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  working_hours: { ...settings.working_hours, is_24_hours: e.target.checked },
                })
              }
              className="h-4 w-4 accent-brand-gold"
            />
            <span>مفتوح 24 ساعة</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-rose-700">
            <input
              type="checkbox"
              checked={Boolean(settings.working_hours.force_closed)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  working_hours: { ...settings.working_hours, force_closed: e.target.checked },
                })
              }
              className="h-4 w-4 accent-rose-500"
            />
            <span>إغلاق المتجر مؤقتاً الآن</span>
          </label>
          <div>
            <label className="mb-1 block text-xs font-bold">ملاحظة ساعات العمل الظاهرة</label>
            <input
              value={settings.working_hours.display_note ?? ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  working_hours: { ...settings.working_hours, display_note: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
        </section>

        <section className="card-luxury space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-brand-gold">5. قواعد التوصيل والحد الأدنى</h2>
            <button
              type="button"
              disabled={savingKey === 'order_and_delivery'}
              onClick={() => saveSection('order_and_delivery')}
              className="btn-gold py-2 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>حفظ التوصيل</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold">الحد الأدنى للطلب العام</label>
              <input
                type="number"
                min={0}
                value={settings.order_and_delivery.minimum_order}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    order_and_delivery: {
                      ...settings.order_and_delivery,
                      minimum_order: Number(e.target.value) || 0,
                    },
                  })
                }
                className="input-luxury text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">حد التوصيل المجاني</label>
              <input
                type="number"
                min={0}
                value={settings.order_and_delivery.free_delivery_threshold}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    order_and_delivery: {
                      ...settings.order_and_delivery,
                      free_delivery_threshold: Number(e.target.value) || 0,
                    },
                  })
                }
                className="input-luxury text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-bold">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.order_and_delivery.delivery_enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    order_and_delivery: {
                      ...settings.order_and_delivery,
                      delivery_enabled: e.target.checked,
                    },
                  })
                }
                className="accent-brand-gold"
              />
              <span>تفعيل التوصيل</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.order_and_delivery.pickup_enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    order_and_delivery: {
                      ...settings.order_and_delivery,
                      pickup_enabled: e.target.checked,
                    },
                  })
                }
                className="accent-brand-gold"
              />
              <span>تفعيل الاستلام من المحل</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.order_and_delivery.free_delivery_enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    order_and_delivery: {
                      ...settings.order_and_delivery,
                      free_delivery_enabled: e.target.checked,
                    },
                  })
                }
                className="accent-brand-gold"
              />
              <span>تفعيل التوصيل المجاني فوق الحد</span>
            </label>
          </div>
        </section>
      </div>

      {/* 6. Content Pages & Policies */}
      <section className="card-luxury space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-brand-gold">6. صفحات من نحن والسياسات</h2>
          <button
            type="button"
            disabled={savingKey === 'content_pages'}
            onClick={() => saveSection('content_pages')}
            className="btn-gold py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ النصوص</span>
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">نص صفحة من نحن</label>
            <textarea
              rows={3}
              value={settings.content_pages.about_body}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  content_pages: { ...settings.content_pages, about_body: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">سياسة التوصيل</label>
            <textarea
              rows={2}
              value={settings.content_pages.delivery_policy}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  content_pages: { ...settings.content_pages, delivery_policy: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">سياسة الإلغاء</label>
            <textarea
              rows={2}
              value={settings.content_pages.cancellation_policy}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  content_pages: { ...settings.content_pages, cancellation_policy: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">سياسة الاستبدال</label>
            <textarea
              rows={2}
              value={settings.content_pages.replacement_policy}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  content_pages: { ...settings.content_pages, replacement_policy: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">سياسة الخصوصية</label>
            <textarea
              rows={2}
              value={settings.content_pages.privacy_policy}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  content_pages: { ...settings.content_pages, privacy_policy: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
        </div>
      </section>

      {/* 7. Developer Profile Credit Section */}
      <section className="card-luxury space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-brand-gold">
              7. بيانات المطور (Developer Profile)
            </h2>
            <p className="mt-0.5 text-[11px] text-brand-muted">
              تظهر بطاقة المطور المعتمدة في صفحة المطور (/developer) وصفحة من نحن ومعلومات التطبيق وتذييل المتجر.
            </p>
          </div>
          <button
            type="button"
            data-testid="save-developer-btn"
            disabled={savingKey === 'developer_profile'}
            onClick={() => saveSection('developer_profile')}
            className="btn-gold py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>حفظ بيانات المطور</span>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold">اسم المطور بالعربية</label>
            <input
              value={settings.developer_profile.name_ar}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  developer_profile: { ...settings.developer_profile, name_ar: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">اسم المطور بالإنجليزية</label>
            <input
              dir="ltr"
              value={settings.developer_profile.name_en}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  developer_profile: { ...settings.developer_profile, name_en: e.target.value },
                })
              }
              className="input-luxury text-end text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الصفة بالعربية</label>
            <input
              value={settings.developer_profile.role_ar}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  developer_profile: { ...settings.developer_profile, role_ar: e.target.value },
                })
              }
              className="input-luxury text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">الصفة بالإنجليزية</label>
            <input
              dir="ltr"
              value={settings.developer_profile.role_en}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  developer_profile: { ...settings.developer_profile, role_en: e.target.value },
                })
              }
              className="input-luxury text-end text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">
              رابط الملف التعريفي الرسمي (Portfolio URL)
            </label>
            <input
              dir="ltr"
              type="url"
              data-testid="developer-portfolio-url-input"
              value={settings.developer_profile.portfolio_url}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  developer_profile: { ...settings.developer_profile, portfolio_url: e.target.value },
                })
              }
              placeholder="https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/"
              className="input-luxury text-end text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold">
              صورة المطور (رابط https:// أو رفع مباشر — اختياري)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {settings.developer_profile.avatar_url && (
                <img
                  src={settings.developer_profile.avatar_url}
                  alt={settings.developer_profile.name_ar}
                  className="h-12 w-12 rounded-2xl border border-brand-gold/40 object-cover"
                />
              )}
              <input
                dir="ltr"
                value={settings.developer_profile.avatar_url}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    developer_profile: { ...settings.developer_profile, avatar_url: e.target.value },
                  })
                }
                placeholder="اتركه فارغاً أو أضف رابط الصورة أو ارفعها"
                className="input-luxury min-w-[220px] flex-1 text-end text-xs"
              />
              <label className="btn-outline-gold cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingDevAvatar ? 'جاري الرفع...' : 'رفع صورة'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleDeveloperAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

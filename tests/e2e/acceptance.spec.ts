import path from 'path';
import { expect, test } from '@playwright/test';

const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL || 'owner@alamerjuices.local';
const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD || 'Alamer#Owner!2026Strong';

test.describe('منصة عصائر الأمير — اختبارات القبول الشاملة (Section 14)', () => {
  test('AC #1, #20, #21, #23: RTL layout at 360px mobile, no horizontal overflow, PWA manifest, zero secrets/console errors', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // AC #1: Arabic RTL & zero horizontal overflow at 360px
    const dir = await page.locator('html').getAttribute('dir');
    const lang = await page.locator('html').getAttribute('lang');
    expect(dir).toBe('rtl');
    expect(lang).toBe('ar');

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    // AC #20: No service keys or sensitive secrets in HTML
    const html = await page.content();
    expect(html).not.toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(html).not.toContain('DATABASE_URL');
    expect(html).not.toContain('SESSION_SECRET');

    // AC #21: PWA manifest & service worker valid
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.dir).toBe('rtl');
    expect(manifestJson.lang).toBe('ar');
    expect(manifestJson.display).toBe('standalone');
    expect(manifestJson.icons.length).toBeGreaterThanOrEqual(2);

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);

    // Verify all 10 POS categories render on Home and search works by POS item_code
    const homeCatsGrid = page.locator('[data-testid="home-categories-grid"]');
    for (const catName of [
      'عصائر عادي',
      'المشروبات الساخنة',
      'طلبات خاصة',
      'سندوتشات يمني',
      'عصائر دبل',
      'السندوتشات موكا',
      'إضافة',
      'عصائر صحة',
      'السندوتشات أسمر',
      'فواكة بالكيلو',
    ]) {
      await expect(homeCatsGrid).toContainText(catName);
    }

    // Search by POS code #104 (مانجو طبيعي) from Home search bar
    await page.fill('[data-testid="home-search-input"]', '104');
    await page.locator('[data-testid="home-search-input"]').press('Enter');
    await expect(page).toHaveURL(/\/menu\?search=104/);
    await expect(page.locator('[data-item-code="104"]')).toBeVisible();
    await expect(page.locator('[data-item-code="104"]')).toContainText('مانجو طبيعي');
    await expect(page.locator('[data-item-code="104"]')).toContainText('500');

    // Quick add POS item #104, reload page, and verify cart persistence
    await page.click('[data-testid="quick-add-104"]');
    // Also verify Fruits by Kilo (/category/fruits-by-kilo) shows all 37 items & by-gram selector (#901)
    await page.goto('/category/fruits-by-kilo', { waitUntil: 'networkidle' });
    await expect(page.getByText('من أصل 37 صنف')).toBeVisible();
    await expect(page.locator('[data-item-code="901"]')).toBeVisible();
    await page.fill('[data-testid="gram-input-901"]', '750');
    await page.click('[data-testid="quick-add-901"]');
    await page.goto('/cart', { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="cart-subtotal"]')).toContainText('500');
    await expect(page.getByText('750 جرام')).toBeVisible();
    await expect(page.getByText('يُحتسب السعر عند الكاشير عند السداد').first()).toBeVisible();

    // Contact page shows both active WhatsApp numbers
    await page.goto('/contact', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="contact-whatsapp-1"]')).toContainText('+967776655876');
    await expect(page.locator('[data-testid="contact-whatsapp-2"]')).toContainText('+967777467577');

    // Developer Profile Section: verify all 4 placements (Footer link, /developer, /about, /app-info), bilingual toggle & external link
    await page.goto('/', { waitUntil: 'networkidle' });
    const footerDevLink = page.locator('[data-testid="footer-developer-link"]');
    await expect(footerDevLink).toBeVisible();
    await expect(footerDevLink).toContainText('عن المطور');
    await footerDevLink.click();
    await expect(page).toHaveURL(/\/developer/);
    await expect(page.getByRole('heading', { name: 'المطور', exact: true })).toBeVisible();
    await expect(page.locator('[data-testid="developer-credit-card"]')).toContainText('م. وسام النظاري');
    await expect(page.locator('[data-testid="developer-credit-card"]')).toContainText('Wesam Al-Nadhari');
    await expect(page.locator('[data-testid="developer-credit-card"]')).toContainText('تم تطوير هذه المنصة بواسطة');
    const portfolioBtn = page.locator('[data-testid="developer-portfolio-btn"]');
    await expect(portfolioBtn).toHaveAttribute('target', '_blank');
    await expect(portfolioBtn).toHaveAttribute(
      'href',
      'https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/'
    );
    // Test English toggle on Developer Card + zero horizontal overflow
    await page.click('[data-testid="dev-lang-en"]');
    await expect(page.locator('[data-testid="developer-credit-card"]')).toContainText(
      'This platform was developed by'
    );
    await expect(portfolioBtn).toContainText('Visit Portfolio');

    // Verify Developer section inside Store Info (/about) and App Info (/app-info)
    await page.goto('/about', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="about-developer-section"]')).toContainText('م. وسام النظاري');
    await page.goto('/app-info', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="app-info-developer-section"]')).toContainText('م. وسام النظاري');
    await expect(page.locator('[data-testid="app-info-developer-section"]')).toContainText(
      'https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/'
    );

    expect(consoleErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test('AC #2..#20, #23: Full Admin -> Catalog + Image Upload -> Cart -> Checkout -> Dual WhatsApp -> Dynamic Disable -> Order Status -> Settings', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });

    const unique = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;

    // AC #2: Guest cannot access admin dashboard
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login/);

    // Login as OWNER
    await page.fill('#admin_email', OWNER_EMAIL);
    await page.fill('#admin_password', OWNER_PASSWORD);
    await page.click('[data-testid="admin-login-submit"]');
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15000 });

    // AC #3: Create a new category
    const catName = `عصائر ملكية ${unique}`;
    const catSlug = `royal-juices-${unique}`;
    await page.goto('/admin/categories', { waitUntil: 'networkidle' });
    await page.fill('#cat_name_ar', catName);
    await page.fill('#cat_slug', catSlug);
    await page.click('[data-testid="save-category-btn"]');
    await expect(page.locator(`[data-testid="admin-category-row-${catSlug}"]`)).toBeVisible();

    // Create an optional addon
    const addonName = `مكسرات ملكية ${unique}`;
    await page.goto('/admin/products', { waitUntil: 'networkidle' });
    await page.fill('#addon_name', addonName);
    await page.fill('#addon_price', '300');
    await page.click('[data-testid="create-addon-btn"]');
    await expect(page.getByText(addonName)).toBeVisible();

    // AC #4 & #5: Create product with image, variants, addons as DRAFT first, verify hidden, then PUBLISH
    const prodName = `كوكتيل الأمير ${unique}`;
    const prodSlug = `alamer-cocktail-${unique}`;
    await page.goto('/admin/products/new', { waitUntil: 'networkidle' });
    await page.fill('#prod_name_ar', prodName);
    await page.fill('#prod_slug', prodSlug);
    await page.selectOption('#prod_category', { label: catName });
    await page.fill('#prod_desc', 'كوكتيل فواكه طبيعية طازجة من عصائر الأمير');
    await page.fill('#prod_price', '1000');

    // Upload real PNG image via secure media pipeline
    const sampleImg = path.resolve(process.cwd(), 'public', 'icons', 'icon-192.png');
    await page.setInputFiles('input[type="file"]', sampleImg);
    await expect(page.locator('img[src*="/api/media/"]')).toBeVisible({ timeout: 15000 });

    // Add two variants (وسط 1200, كبير 1500)
    await page.click('[data-testid="add-variant-btn"]');
    await page.fill('[data-testid="variant-name-0"]', 'وسط');
    await page.fill('[data-testid="variant-price-0"]', '1200');
    await page.click('[data-testid="add-variant-btn"]');
    await page.fill('[data-testid="variant-name-1"]', 'كبير');
    await page.fill('[data-testid="variant-price-1"]', '1500');

    // Link addon
    await page.getByRole('button', { name: new RegExp(addonName) }).click();

    // Save as DRAFT
    await page.selectOption('[data-testid="product-publication-status"]', 'draft');
    await page.click('[data-testid="save-product-btn"]');
    await expect(page).toHaveURL(/\/admin\/products\/[0-9a-f-]+/, { timeout: 15000 });
    const editProdUrl = page.url();

    // AC #5: Draft product MUST NOT appear on storefront /menu
    await page.goto('/menu', { waitUntil: 'networkidle' });
    await expect(page.getByText(prodName)).toHaveCount(0);

    // Publish the product
    await page.goto(editProdUrl, { waitUntil: 'networkidle' });
    await page.selectOption('[data-testid="product-publication-status"]', 'published');
    await page.click('[data-testid="save-product-btn"]');
    await expect(page.locator('[data-testid="product-form-success"]')).toBeVisible();

    // AC #6 & #7: Customer visits product detail, selects size 'كبير' (1500), addon (300), qty 2 -> total 3600
    await page.goto(`/product/${prodSlug}`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: prodName })).toBeVisible();
    await expect(page.locator('img[src*="/api/media/"]').first()).toBeVisible();
    await page.click('[data-testid="variant-option-كبير"]');
    await page.check(`[data-testid="addon-checkbox-${addonName}"]`);
    await page.click('[data-testid="qty-increase"]');
    await expect(page.locator('[data-testid="qty-value"]')).toHaveText('2');
    await page.click('[data-testid="add-to-cart-btn"]');

    // Check cart accuracy
    await page.goto('/cart', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="cart-subtotal"]')).toContainText('3,600');
    await page.click('[data-testid="proceed-to-checkout"]');
    await expect(page).toHaveURL(/\/checkout/);

    // AC #8 & #9: Delivery selected with empty address must be blocked
    const uniquePhone = `779${unique.slice(0, 6)}`;
    await page.fill('#customer_name', 'سالم اليماني');
    await page.fill('#customer_phone', uniquePhone);
    await page.click('[data-testid="fulfillment-delivery"]');
    await page.fill('#address', '');
    await page.click('[data-testid="submit-order-btn"]');
    await expect(page.locator('[data-testid="checkout-error"]')).toContainText('العنوان التفصيلي');

    // Fill complete delivery address and submit (AC #10, #12, #13, #14, #16, #17)
    await page.fill('#address', 'صنعاء الأصبحي بجوار الشلال مول عمارة 12');
    await page.click('[data-testid="submit-order-btn"]');
    await expect(page).toHaveURL(/\/order\/[A-Za-z0-9_-]+/, { timeout: 15000 });
    const confirmationUrl = page.url();

    const orderNum = (await page.locator('[data-testid="order-public-number"]').textContent())!.trim();
    expect(orderNum).toMatch(/^AJ-\d{8}-\d{4}$/);

    // AC #17: Clear disclaimer that opening WhatsApp does not confirm the order or payment
    await expect(page.locator('[data-testid="order-confirmation-disclaimer"]')).toContainText(
      'بانتظار تأكيد الكاشير'
    );
    await expect(page.locator('[data-testid="order-status-badge"]')).toContainText(
      'بانتظار تأكيد الكاشير'
    );

    // AC #13, #14, #16: Both WhatsApp buttons exist with exact numbers & identical complete message
    const waBtn1 = page.locator('[data-testid="whatsapp-send-btn-1"]');
    const waBtn2 = page.locator('[data-testid="whatsapp-send-btn-2"]');
    await expect(waBtn1).toBeVisible();
    await expect(waBtn2).toBeVisible();

    const href1 = (await waBtn1.getAttribute('href'))!;
    const href2 = (await waBtn2.getAttribute('href'))!;
    expect(href1).toContain('https://wa.me/967776655876?text=');
    expect(href2).toContain('https://wa.me/967777467577?text=');
    expect(href1.split('?text=')[1]).toBe(href2.split('?text=')[1]);

    const decodedMsg = decodeURIComponent(href1.split('?text=')[1]!);
    expect(decodedMsg).toContain(orderNum);
    expect(decodedMsg).toContain('سالم اليماني');
    expect(decodedMsg).toContain(uniquePhone);
    expect(decodedMsg).toContain('توصيل');
    expect(decodedMsg).toContain('الشلال مول');
    expect(decodedMsg).toContain(prodName);

    // AC #20: Customer phone/PII must NEVER leak on public pages
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(await page.content()).not.toContain(uniquePhone);

    // AC #15: Disable second WhatsApp number in admin -> button disappears immediately!
    await page.goto('/admin/contacts', { waitUntil: 'networkidle' });
    await page.click('[data-testid="toggle-wa-+967777467577"]');
    await expect(page.locator('[data-testid="wa-contact-row-+967777467577"]')).toContainText('معطّل');

    await page.goto(confirmationUrl, { waitUntil: 'networkidle' });
    await expect(page.locator('a[data-phone="+967776655876"]')).toBeVisible();
    await expect(page.locator('a[data-phone="+967777467577"]')).toHaveCount(0);

    // Re-enable second WhatsApp number
    await page.goto('/admin/contacts', { waitUntil: 'networkidle' });
    await page.click('[data-testid="toggle-wa-+967777467577"]');
    await expect(page.locator('[data-testid="wa-contact-row-+967777467577"]')).toContainText('نشط');

    // AC #18 + Cashier Flow: Order appears in Cashier screen & converts to official sales invoice
    await page.goto('/admin/cashier', { waitUntil: 'networkidle' });
    await expect(page.locator(`[data-testid="cashier-order-card-${orderNum}"]`)).toBeVisible();
    await page.click(`[data-testid="convert-invoice-btn-${orderNum}"]`);
    await page.click('[data-testid="confirm-issue-invoice-btn"]');
    await expect(page.locator('[data-testid="cashier-feedback"]')).toContainText('INV-');
    // Paid order automatically moves from Active queue to 'تم التحصيل' tab
    await page.getByRole('button', { name: 'تم التحصيل', exact: true }).click();
    await expect(page.locator(`[data-testid="cashier-invoice-badge-${orderNum}"]`)).toBeVisible();

    // Verify order detail shows invoice number & history + status update works
    await page.goto('/admin/orders', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'التفاصيل' }).first().click();
    await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]+/);
    await expect(page.locator('[data-testid="order-invoice-number"]')).toContainText('INV-');
    await page.selectOption('[data-testid="order-status-select"]', 'completed');
    await page.click('[data-testid="update-order-status-btn"]');
    await expect(page.locator('[data-testid="order-update-success"]')).toBeVisible();
    await expect(page.locator('[data-testid="order-status-history"]')).toContainText('مكتمل');

    // Verify Admin Products displays by-gram badge for Fruits by Kilo items
    await page.goto('/admin/products', { waitUntil: 'networkidle' });
    await page.locator('input[type="search"]').fill('901');
    await expect(page.getByText('بالجرام (تسعير كاشير)').first()).toBeVisible();

    // Helper for desktop/mobile admin logout
    const logoutAdmin = async () => {
      const desktopLogout = page.locator('[data-testid="admin-logout-btn"]');
      if (await desktopLogout.isVisible()) {
        await desktopLogout.click();
      } else {
        await page.locator('button[aria-label="فتح القائمة"]').click();
        await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
      }
      await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15000 });
    };

    // Create a temporary CASHIER user via OWNER session, login as CASHIER, verify /admin/cashier allowed & /api/admin/settings denied (403)
    const cashierEmail = `cashier-${unique}@alamerjuices.local`;
    const cashierPass = `Cashier#Pass!${unique}`;
    await page.goto('/admin/users', { waitUntil: 'networkidle' });
    await page.locator('input[required]').nth(0).fill(`كاشير اختبار ${unique}`);
    await page.locator('input[type="email"]').fill(cashierEmail);
    await page.locator('input[type="password"]').fill(cashierPass);
    await page.locator('form select').selectOption('CASHIER');
    await page.getByRole('button', { name: 'إنشاء الحساب' }).click();
    await expect(page.getByText(cashierEmail)).toBeVisible();

    // Logout OWNER, login as CASHIER
    await logoutAdmin();
    await page.fill('#admin_email', cashierEmail);
    await page.fill('#admin_password', cashierPass);
    await page.click('[data-testid="admin-login-submit"]');
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15000 });

    // CASHIER can open /admin/cashier
    await page.goto('/admin/cashier', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="cashier-screen"]')).toBeVisible();

    // CASHIER MUST be rejected (403) on owner/admin-only settings & users endpoints
    const rSettings = await page.request.get('/api/admin/settings');
    const rUsers = await page.request.get('/api/admin/users');
    expect(rSettings.status()).toBe(403);
    expect(rUsers.status()).toBe(403);

    // Switch back to OWNER to test AC #19 settings update
    await logoutAdmin();
    await page.fill('#admin_email', OWNER_EMAIL);
    await page.fill('#admin_password', OWNER_PASSWORD);
    await page.click('[data-testid="admin-login-submit"]');
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15000 });

    // AC #19: Owner updates store address from /admin/settings without code change
    await page.goto('/admin/settings', { waitUntil: 'networkidle' });
    const origAddress = await page.inputValue('[data-testid="store-address-input"]');
    const updatedAddress = `${origAddress} (فرع رئيسي)`;
    await page.fill('[data-testid="store-address-input"]', updatedAddress);
    await page.click('[data-testid="save-location-btn"]');
    await expect(page.locator('[data-testid="settings-saved-msg"]')).toBeVisible();

    await page.goto('/contact', { waitUntil: 'networkidle' });
    await expect(page.getByRole('main').getByText(updatedAddress)).toBeVisible();

    // Restore original address
    await page.goto('/admin/settings', { waitUntil: 'networkidle' });
    await page.fill('[data-testid="store-address-input"]', origAddress);
    await page.click('[data-testid="save-location-btn"]');
    await expect(page.locator('[data-testid="settings-saved-msg"]')).toBeVisible();

    // Verify Developer Portfolio URL is editable from Admin Settings without code changes
    const origPortfolioUrl = await page.inputValue('[data-testid="developer-portfolio-url-input"]');
    const testPortfolioUrl = 'https://wesamportfolio-apc1w4s0a-wesam4.vercel.app/?ref=alamer';
    await page.fill('[data-testid="developer-portfolio-url-input"]', testPortfolioUrl);
    await page.click('[data-testid="save-developer-btn"]');
    await expect(page.locator('[data-testid="settings-saved-msg"]')).toBeVisible();

    await page.goto('/developer', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="developer-portfolio-btn"]')).toHaveAttribute(
      'href',
      testPortfolioUrl
    );

    // Restore official Developer Portfolio URL
    await page.goto('/admin/settings', { waitUntil: 'networkidle' });
    await page.fill('[data-testid="developer-portfolio-url-input"]', origPortfolioUrl);
    await page.click('[data-testid="save-developer-btn"]');
    await expect(page.locator('[data-testid="settings-saved-msg"]')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});

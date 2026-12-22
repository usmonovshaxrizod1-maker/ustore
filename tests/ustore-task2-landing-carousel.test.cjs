const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const backend = read('supabase/functions/platform-api/index.ts');
const mini = read('platform/platform-app.js');
const web = read('web/features/platform-home/platform-home.js');
const webAdmin = read('web/features/platform-admin/platform-admin.js');
const migration = read('supabase/migrations/119_platform_landing_slides.sql');

test('single persistent storage with locked max ten and admin-only mutations', () => {
  assert.match(migration, /platform_landing_slides/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, />= 10/);
  assert.match(migration, /enable row level security/);
  for (const action of ['platform_admin_landing_list', 'platform_admin_landing_upload', 'platform_admin_landing_delete', 'platform_admin_landing_reorder']) {
    assert.match(backend, new RegExp(`case '${action}': \\{\\s*requirePlatformSuperAdmin\\(\\)`));
    assert.match(mini, new RegExp(action));
    assert.match(webAdmin, new RegExp(action));
  }
  assert.match(backend, /LANDING_BUCKET = 'platform-landing'/);
  assert.match(backend, /landingImageDimensions\(binary,mime\)/);
});

test('public landing pages no longer show the uploaded images (features are drawn in code)', () => {
  assert.doesNotMatch(web, /landingSlides|makeShowcase|platform-showcase/);
  assert.doesNotMatch(mini, /renderLandingShowcase|plat-showcase|landingSlides = /);
});

test('Web home controller ignores server slides and keeps tariffs', async () => {
  const { createPlatformHomeController } = await import('../web/features/platform-home/platform-home.js');
  let requested = '';
  const controller = createPlatformHomeController({ platformPort: { invoke: async (action) => {
    requested = action;
    return { ok: true, data: { tariffs: [{ id: 'start', name: 'Start', price: 39000 }], landingSlides: [{ id: '1', imageUrl: 'https://example.com/1.webp' }] } };
  } } });
  await controller.load();
  assert.equal(requested, 'platform_public_catalog');
  assert.equal(controller.getState().tariffs[0].name, 'Start');
  assert.equal(controller.getState().landingSlides, undefined);
});

test('Web admin controller permits central Super Admin, persists reordering/deletion', async () => {
  const { createPlatformAdminController } = await import('../web/features/platform-admin/platform-admin.js');
  const seen = [];
  const slide = { id: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', imageUrl: 'https://example.com/a.webp' };
  const controller = createPlatformAdminController({ platformPort: { invoke: async (action) => {
    seen.push(action);
    if (action === 'platform_boot') return { ok:true, data:{ isSuperAdmin:true } };
    if (action === 'platform_admin_landing_list') return {ok:true, data:{slides:[slide]}};
    return {ok:true, data:{slides:[]}};
  } } });
  await controller.load();
  await controller.loadSection('landing');
  assert.equal(controller.getState().landingSlides[0].id, slide.id);
  await controller.reorderLandingSlides([slide.id]);
  await controller.deleteLandingSlide(slide.id);
  assert.ok(seen.includes('platform_admin_landing_reorder'));
  assert.ok(seen.includes('platform_admin_landing_delete'));
});

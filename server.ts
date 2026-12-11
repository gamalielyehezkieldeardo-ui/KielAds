import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { initializeApp as initAdminApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { adStore, ServerCampaign, AdFormat, BannerSize } from './server/adStore.js';
import { buildAdLoaderScript, buildPopunderScript } from './server/adScripts.js';
import { moderateAdWithoutApiKey } from './server/contentModerator.js';

const PORT = 3000;
const ADMIN_EMAIL = 'gamalielyehezkieldeardo@yahoo.com';

// Initialize Firebase Admin ONLY for verifyIdToken (requires no IAM roles)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    if (cfg.projectId && cfg.projectId !== 'remixed-project-id') {
      firebaseProjectId = cfg.projectId;
    }
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err);
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initAdminApp({ projectId: firebaseProjectId })
  : null;

function isSafeHttpUrl(url: unknown): boolean {
  return typeof url === 'string' && url.length >= 10 && url.length <= 500 && /^https?:\/\/.+/i.test(url);
}

function getBaseUrl(req: Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function setPublicAdCors(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearer(req: Request): Promise<VerifiedUser | null> {
  if (!adminApp) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Warm-hydrate active campaigns from Firestore on boot
  await adStore.hydrateFromFirestoreIfNeeded();

  // ---------------------------------------------------------------------------
  // 1. PUBLIC AD SERVER ENGINE (CORS: Access-Control-Allow-Origin: *)
  // ---------------------------------------------------------------------------
  app.get('/ad-loader.js', setPublicAdCors, (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(buildAdLoaderScript());
  });

  app.get('/popunder.js', setPublicAdCors, (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(buildPopunderScript());
  });

  app.options('/api/serve-ad', setPublicAdCors);
  app.get('/api/serve-ad', setPublicAdCors, (req: Request, res: Response) => {
    const zoneParam = typeof req.query.zone === 'string' ? req.query.zone : 'banner';
    const pubParam = typeof req.query.pub === 'string' ? req.query.pub.slice(0, 64) : 'DIRECT';
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'render';

    const ad = adStore.selectActiveAd(zoneParam);
    if (!ad) {
      res.json({ success: true, ad: null });
      return;
    }

    if (modeParam !== 'prefetch') {
      adStore.recordImpression(ad, pubParam);
    }

    const baseUrl = getBaseUrl(req);
    const clickUrl = `${baseUrl}/api/track-click?cid=${encodeURIComponent(ad.id)}&pub=${encodeURIComponent(pubParam)}&redirect=1`;

    res.json({
      success: true,
      ad: {
        id: ad.id,
        title: ad.title,
        description: ad.description,
        imageUrl: ad.imageUrl,
        bannerSize: ad.bannerSize,
        format: ad.format,
        targetUrl: ad.targetUrl,
        clickUrl,
      },
    });
  });

  app.options('/api/track-click', setPublicAdCors);
  app.all('/api/track-click', setPublicAdCors, (req: Request, res: Response) => {
    const cid =
      (typeof req.query.cid === 'string' ? req.query.cid : undefined) ||
      (typeof req.body?.cid === 'string' ? req.body.cid : '');
    const pub =
      (typeof req.query.pub === 'string' ? req.query.pub : undefined) ||
      (typeof req.body?.pub === 'string' ? req.body.pub : 'DIRECT');
    const typeRaw =
      (typeof req.query.type === 'string' ? req.query.type : undefined) ||
      (typeof req.body?.type === 'string' ? req.body.type : 'click');
    const shouldRedirect = req.query.redirect === '1' || req.method === 'GET';

    const campaign = cid ? adStore.getCampaign(cid) : undefined;
    if (!campaign || !isSafeHttpUrl(campaign.targetUrl)) {
      if (shouldRedirect) {
        res.redirect(302, '/');
        return;
      }
      res.status(404).json({ success: false, error: 'Campaign not found' });
      return;
    }

    const mode = typeRaw === 'popunder' ? 'popunder' : 'click';
    adStore.recordClick(campaign, String(pub).slice(0, 64), mode);

    if (shouldRedirect) {
      res.redirect(302, campaign.targetUrl);
      return;
    }
    res.json({ success: true, targetUrl: campaign.targetUrl });
  });

  app.options('/go/:pubId', setPublicAdCors);
  app.get('/go/:pubId', setPublicAdCors, (req: Request, res: Response) => {
    const pubId = String(req.params.pubId || 'DIRECT').slice(0, 64);
    const ad = adStore.selectActiveAd('direct');
    if (!ad || !isSafeHttpUrl(ad.targetUrl)) {
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html>
<html lang="id">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KielAds Smartlink</title></head>
<body style="font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;">
    <h1 style="font-size:18px;margin:0 0 8px;">Smartlink KielAds Aktif</h1>
    <p style="font-size:14px;color:#475569;margin:0 0 16px;">Belum ada kampanye Advertiser berstatus Active saat ini. Buat kampanye gratis di dashboard untuk menguji redirect Smartlink.</p>
    <a href="/" style="display:inline-block;padding:10px 18px;background:#1d4ed8;color:#fff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Buka KielAds</a>
  </div>
</body>
</html>`);
      return;
    }

    adStore.recordClick(ad, pubId, 'smartlink');
    res.redirect(302, ad.targetUrl);
  });

  // ---------------------------------------------------------------------------
  // 2. REAL-TIME METRICS & AUTHENTICATED SYNC ROUTES (Same-origin only)
  // ---------------------------------------------------------------------------
  app.get('/api/metrics', (_req: Request, res: Response) => {
    res.json(adStore.getSnapshot());
  });

  app.get('/api/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendSnapshot = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    sendSnapshot(adStore.getSnapshot());

    const onUpdate = (snapshot: unknown) => sendSnapshot(snapshot);
    adStore.on('update', onUpdate);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      adStore.off('update', onUpdate);
    });
  });

  app.post('/api/sync-campaign', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const body = req.body as Partial<ServerCampaign>;
    if (
      !body ||
      typeof body.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(body.id) ||
      typeof body.title !== 'string' ||
      typeof body.targetUrl !== 'string' ||
      !isSafeHttpUrl(body.targetUrl)
    ) {
      res.status(400).json({ error: 'Invalid campaign payload' });
      return;
    }

    const existing = adStore.getCampaign(body.id);
    const isAdminCaller = caller.email === ADMIN_EMAIL && caller.emailVerified;
    if (existing && existing.ownerUid !== caller.uid && !isAdminCaller) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const format: AdFormat =
      body.format === 'banner' || body.format === 'native' || body.format === 'direct'
        ? body.format
        : 'banner';
    const bannerSize: BannerSize =
      body.bannerSize === '728x90' ||
      body.bannerSize === '300x250' ||
      body.bannerSize === 'native' ||
      body.bannerSize === 'direct'
        ? body.bannerSize
        : format === 'banner'
        ? '728x90'
        : format;

    const cleanImageUrl =
      typeof body.imageUrl === 'string' &&
      (isSafeHttpUrl(body.imageUrl) || body.imageUrl.startsWith('/src/assets/'))
        ? body.imageUrl.slice(0, 500)
        : '';

    adStore.upsertCampaign({
      id: body.id,
      ownerUid: existing ? existing.ownerUid : caller.uid,
      advertiserCode:
        typeof body.advertiserCode === 'string' && /^KA-[A-Z0-9]+$/.test(body.advertiserCode)
          ? body.advertiserCode
          : `KA-${caller.uid.slice(0, 8).toUpperCase()}`,
      title: body.title.slice(0, 120),
      format,
      targetUrl: body.targetUrl.slice(0, 500),
      imageUrl: cleanImageUrl,
      description: typeof body.description === 'string' ? body.description.slice(0, 240) : '',
      bannerSize,
      status: body.status === 'paused' ? 'paused' : 'active',
    });

    res.json({ success: true });
  });

  app.post('/api/sync-campaigns-batch', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const items = Array.isArray(req.body?.campaigns) ? req.body.campaigns : [];
    const isAdminCaller = caller.email === ADMIN_EMAIL && caller.emailVerified;
    const valid: ServerCampaign[] = [];

    for (const item of items.slice(0, 100)) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(item.id) ||
        typeof item.title !== 'string' ||
        !isSafeHttpUrl(item.targetUrl)
      ) {
        continue;
      }
      const ownerUid = typeof item.ownerUid === 'string' ? item.ownerUid : caller.uid;
      if (ownerUid !== caller.uid && !isAdminCaller) continue;

      const format: AdFormat =
        item.format === 'banner' || item.format === 'native' || item.format === 'direct'
          ? item.format
          : 'banner';
      const bannerSize: BannerSize =
        item.bannerSize === '728x90' ||
        item.bannerSize === '300x250' ||
        item.bannerSize === 'native' ||
        item.bannerSize === 'direct'
          ? item.bannerSize
          : format === 'banner'
          ? '728x90'
          : format;
      const cleanImageUrl =
        typeof item.imageUrl === 'string' &&
        (isSafeHttpUrl(item.imageUrl) || item.imageUrl.startsWith('/src/assets/'))
          ? item.imageUrl.slice(0, 500)
          : '';

      valid.push({
        id: item.id,
        ownerUid,
        advertiserCode:
          typeof item.advertiserCode === 'string' && /^KA-[A-Z0-9]+$/.test(item.advertiserCode)
            ? item.advertiserCode
            : `KA-${ownerUid.slice(0, 8).toUpperCase()}`,
        title: item.title.slice(0, 120),
        format,
        targetUrl: item.targetUrl.slice(0, 500),
        imageUrl: cleanImageUrl,
        description: typeof item.description === 'string' ? item.description.slice(0, 240) : '',
        bannerSize,
        status: item.status === 'paused' ? 'paused' : 'active',
      });
    }

    adStore.upsertCampaignsBatch(valid);
    res.json({ success: true, synced: valid.length });
  });

  app.delete('/api/sync-campaign/:id', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const id = String(req.params.id || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = adStore.getCampaign(id);
    const isAdminCaller = caller.email === ADMIN_EMAIL && caller.emailVerified;
    if (existing && existing.ownerUid !== caller.uid && !isAdminCaller) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    adStore.deleteCampaign(id);
    res.json({ success: true });
  });

  app.post('/api/moderate-ad', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    if (!caller) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 240) : '';
    const targetUrl =
      typeof req.body?.targetUrl === 'string' ? req.body.targetUrl.trim().slice(0, 500) : '';
    const format: AdFormat =
      req.body?.format === 'banner' || req.body?.format === 'native' || req.body?.format === 'direct'
        ? req.body.format
        : 'banner';
    const action: 'create' | 'edit' = req.body?.action === 'edit' ? 'edit' : 'create';
    const advertiserCode =
      typeof req.body?.advertiserCode === 'string' && /^KA-[A-Z0-9]+$/.test(req.body.advertiserCode)
        ? req.body.advertiserCode
        : `KA-${caller.uid.slice(0, 8).toUpperCase()}`;

    if (title.length < 2 || !isSafeHttpUrl(targetUrl)) {
      res.status(400).json({ error: 'Judul atau URL Tujuan tidak valid.' });
      return;
    }

    if (!adStore.isAiModerationEnabled()) {
      res.json({
        approved: true,
        aman: true,
        alasan: 'Filter Keamanan Otomatis sedang dinonaktifkan oleh Super Admin.',
        bypassed: true,
      });
      return;
    }

    const verdict = moderateAdWithoutApiKey({
      title,
      description,
      targetUrl,
      format,
    });

    if (!verdict.aman) {
      adStore.addRejectionLog({
        advertiserUid: caller.uid,
        advertiserCode,
        advertiserEmail: caller.email || '',
        title,
        format,
        targetUrl,
        description,
        reason: verdict.alasan,
        action,
      });

      res.status(422).json({
        approved: false,
        aman: false,
        alasan: verdict.alasan,
      });
      return;
    }

    res.json({
      approved: true,
      aman: true,
      alasan: verdict.alasan,
    });
  });

  app.get('/api/admin/moderation', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    const isAdminCaller = caller && caller.email === ADMIN_EMAIL && caller.emailVerified;
    if (!isAdminCaller) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    res.json({
      enabled: adStore.isAiModerationEnabled(),
      apiKeyConfigured: true,
      model: 'Built-In Content Filter (Tanpa API Key)',
      logs: adStore.getRejectionLogs(),
    });
  });

  app.post('/api/admin/moderation', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearer(req);
    const isAdminCaller = caller && caller.email === ADMIN_EMAIL && caller.emailVerified;
    if (!isAdminCaller) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    adStore.setAiModerationEnabled(enabled);
    res.json({
      enabled: adStore.isAiModerationEnabled(),
      apiKeyConfigured: true,
      model: 'Built-In Content Filter (Tanpa API Key)',
      logs: adStore.getRejectionLogs(),
    });
  });

  // ---------------------------------------------------------------------------
  // 3. VITE DEV MIDDLEWARE OR PRODUCTION STATIC DIST
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KielAds server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

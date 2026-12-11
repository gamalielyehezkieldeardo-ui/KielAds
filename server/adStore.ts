import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';

export type AdFormat = 'banner' | 'native' | 'popunder';
export type BannerSize = '728x90' | '300x250' | 'native' | 'popunder';
export type CampaignStatus = 'active' | 'paused';

export interface ServerCampaign {
  id: string;
  ownerUid: string;
  advertiserCode: string;
  title: string;
  format: AdFormat;
  type?: AdFormat;
  targetUrl: string;
  imageUrl: string;
  description: string;
  bannerSize: BannerSize;
  status: CampaignStatus;
}

export interface CampaignMetric {
  impressions: number;
  clicks: number;
}

export interface PublisherStat {
  impressions: number;
  clicks: number;
  popunders: number;
  lastActiveAt: string;
}

export interface AdEventLog {
  id: string;
  type: 'impression' | 'click' | 'popunder';
  campaignId: string;
  campaignTitle: string;
  format: AdFormat;
  publisherCode: string;
  timestamp: string;
}

export interface RejectionLog {
  id: string;
  advertiserUid: string;
  advertiserCode: string;
  advertiserEmail: string;
  title: string;
  format: AdFormat;
  targetUrl: string;
  description: string;
  reason: string;
  action: 'create' | 'edit';
  timestamp: string;
}

interface AdStoreData {
  campaigns: Record<string, ServerCampaign>;
  metrics: Record<string, CampaignMetric>;
  publisherStats: Record<string, PublisherStat>;
  recentEvents: AdEventLog[];
  rejectionLogs: RejectionLog[];
  aiModerationEnabled: boolean;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'adserver-db.json');

class AdStore extends EventEmitter {
  private data: AdStoreData = {
    campaigns: {},
    metrics: {},
    publisherStats: {},
    recentEvents: [],
    rejectionLogs: [],
    aiModerationEnabled: true,
  };
  private saveTimer: NodeJS.Timeout | null = null;
  private hydrated = false;

  constructor() {
    super();
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<AdStoreData>;

        const cleanCampaigns: Record<string, ServerCampaign> = {};
        if (parsed.campaigns && typeof parsed.campaigns === 'object') {
          for (const [id, c] of Object.entries(parsed.campaigns)) {
            if (c && (c.format === 'banner' || c.format === 'native' || c.format === 'popunder')) {
              cleanCampaigns[id] = c;
            }
          }
        }

        const cleanPubStats: Record<string, PublisherStat> = {};
        if (parsed.publisherStats && typeof parsed.publisherStats === 'object') {
          for (const [pub, s] of Object.entries(parsed.publisherStats)) {
            if (s && typeof s === 'object') {
              cleanPubStats[pub] = {
                impressions: Number(s.impressions || 0),
                clicks: Number(s.clicks || 0),
                popunders: Number(s.popunders || 0),
                lastActiveAt: typeof s.lastActiveAt === 'string' ? s.lastActiveAt : new Date().toISOString(),
              };
            }
          }
        }

        this.data = {
          campaigns: cleanCampaigns,
          metrics: parsed.metrics && typeof parsed.metrics === 'object' ? parsed.metrics : {},
          publisherStats: cleanPubStats,
          recentEvents: Array.isArray(parsed.recentEvents)
            ? parsed.recentEvents
                .filter((ev) => ev && (ev.format === 'banner' || ev.format === 'native' || ev.format === 'popunder'))
                .slice(0, 50)
            : [],
          rejectionLogs: Array.isArray(parsed.rejectionLogs) ? parsed.rejectionLogs.slice(0, 100) : [],
          aiModerationEnabled:
            typeof parsed.aiModerationEnabled === 'boolean' ? parsed.aiModerationEnabled : true,
        };
      }
    } catch (err) {
      console.error('Failed to load adserver-db.json, starting fresh:', err);
    }
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushToDisk();
    }, 250);
  }

  private flushToDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.error('Failed to flush adserver-db.json:', err);
    }
  }

  public async hydrateFromFirestoreIfNeeded() {
    if (this.hydrated) return;
    this.hydrated = true;
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(cfgPath)) return;
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        projectId?: string;
        apiKey?: string;
        firestoreDatabaseId?: string;
      };
      if (!cfg.projectId || !cfg.apiKey || cfg.projectId === 'remixed-project-id') return;
      const dbId = cfg.firestoreDatabaseId || '(default)';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents:runQuery?key=${encodeURIComponent(cfg.apiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'campaigns' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'active' },
              },
            },
            limit: 100,
          },
        }),
      });
      if (!resp.ok) return;
      const rows = (await resp.json()) as Array<{ document?: { fields?: Record<string, { stringValue?: string; integerValue?: string }> } }>;
      for (const row of rows) {
        const f = row.document?.fields;
        if (!f) continue;
        const id = f.id?.stringValue;
        const targetUrl = f.targetUrl?.stringValue;
        const rawFormat = f.format?.stringValue || f.type?.stringValue;
        const rawType = f.type?.stringValue;
        if (!id || !targetUrl || !/^https?:\/\//i.test(targetUrl)) continue;
        if (rawFormat !== 'banner' && rawFormat !== 'native' && rawFormat !== 'popunder') continue;
        const format: AdFormat = rawFormat;
        const campaignType: AdFormat =
          rawType === 'banner' || rawType === 'native' || rawType === 'popunder' ? rawType : format;
        const rawSize = f.bannerSize?.stringValue;
        const bannerSize: BannerSize =
          rawSize === '728x90' ||
          rawSize === '300x250' ||
          rawSize === 'native' ||
          rawSize === 'popunder'
            ? rawSize
            : format === 'banner'
            ? '728x90'
            : format === 'popunder'
            ? 'popunder'
            : 'native';
        this.data.campaigns[id] = {
          id,
          ownerUid: f.ownerUid?.stringValue || '',
          advertiserCode: f.advertiserCode?.stringValue || 'KA-NETWORK',
          title: f.title?.stringValue || 'Promosi KielAds',
          format,
          type: campaignType,
          targetUrl,
          imageUrl: f.imageUrl?.stringValue || '',
          description: f.description?.stringValue || '',
          bannerSize,
          status: 'active',
        };
        if (!this.data.metrics[id]) {
          this.data.metrics[id] = {
            impressions: Number(f.impressions?.integerValue || 0),
            clicks: Number(f.clicks?.integerValue || 0),
          };
        }
      }
      this.flushToDisk();
    } catch (err) {
      console.warn('Firestore warm hydration skipped:', err instanceof Error ? err.message : String(err));
    }
  }

  public isAiModerationEnabled(): boolean {
    return this.data.aiModerationEnabled;
  }

  public setAiModerationEnabled(enabled: boolean) {
    this.data.aiModerationEnabled = Boolean(enabled);
    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  public addRejectionLog(entry: Omit<RejectionLog, 'id' | 'timestamp'>): RejectionLog {
    const log: RejectionLog = {
      ...entry,
      id: `rej_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    this.data.rejectionLogs.unshift(log);
    if (this.data.rejectionLogs.length > 100) {
      this.data.rejectionLogs = this.data.rejectionLogs.slice(0, 100);
    }
    this.scheduleSave();
    this.emit('update', this.getSnapshot());
    return log;
  }

  public getRejectionLogs(): RejectionLog[] {
    return this.data.rejectionLogs;
  }

  public upsertCampaign(campaign: ServerCampaign) {
    this.data.campaigns[campaign.id] = campaign;
    if (!this.data.metrics[campaign.id]) {
      this.data.metrics[campaign.id] = { impressions: 0, clicks: 0 };
    }
    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  public upsertCampaignsBatch(campaigns: ServerCampaign[]) {
    for (const c of campaigns) {
      this.data.campaigns[c.id] = c;
      if (!this.data.metrics[c.id]) {
        this.data.metrics[c.id] = { impressions: 0, clicks: 0 };
      }
    }
    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  public deleteCampaign(campaignId: string) {
    delete this.data.campaigns[campaignId];
    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  public getCampaign(campaignId: string): ServerCampaign | undefined {
    return this.data.campaigns[campaignId];
  }

  public selectActiveAd(zone?: string): ServerCampaign | null {
    const allActive = Object.values(this.data.campaigns).filter(
      (c) => c.status === 'active' && /^https?:\/\//i.test(c.targetUrl)
    );
    if (allActive.length === 0) return null;

    if (zone === 'banner' || zone === 'native' || zone === 'popunder') {
      const matching = allActive.filter((c) => c.format === zone || c.type === zone);
      if (matching.length === 0) return null;
      return matching[Math.floor(Math.random() * matching.length)];
    }

    return allActive[Math.floor(Math.random() * allActive.length)];
  }

  private ensurePubStat(publisherCode: string): PublisherStat {
    const key = publisherCode || 'DIRECT';
    if (!this.data.publisherStats[key]) {
      this.data.publisherStats[key] = {
        impressions: 0,
        clicks: 0,
        popunders: 0,
        lastActiveAt: new Date().toISOString(),
      };
    }
    return this.data.publisherStats[key];
  }

  public recordImpression(campaign: ServerCampaign, publisherCode: string) {
    if (!this.data.metrics[campaign.id]) {
      this.data.metrics[campaign.id] = { impressions: 0, clicks: 0 };
    }
    this.data.metrics[campaign.id].impressions += 1;

    const pubStat = this.ensurePubStat(publisherCode);
    pubStat.impressions += 1;
    pubStat.lastActiveAt = new Date().toISOString();

    this.pushEvent({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'impression',
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      format: campaign.format,
      publisherCode: publisherCode || 'PUBLISHER',
      timestamp: new Date().toISOString(),
    });

    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  public recordClick(
    campaign: ServerCampaign,
    publisherCode: string,
    mode: 'click' | 'popunder' = 'click'
  ) {
    if (!this.data.metrics[campaign.id]) {
      this.data.metrics[campaign.id] = { impressions: 0, clicks: 0 };
    }
    if (mode === 'popunder') {
      this.data.metrics[campaign.id].impressions += 1;
    }
    this.data.metrics[campaign.id].clicks += 1;

    const pubStat = this.ensurePubStat(publisherCode);
    pubStat.clicks += 1;
    if (mode === 'popunder') {
      pubStat.impressions += 1;
      pubStat.popunders += 1;
    }
    pubStat.lastActiveAt = new Date().toISOString();

    this.pushEvent({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: mode,
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      format: campaign.format,
      publisherCode: publisherCode || 'PUBLISHER',
      timestamp: new Date().toISOString(),
    });

    this.scheduleSave();
    this.emit('update', this.getSnapshot());
  }

  private pushEvent(ev: AdEventLog) {
    this.data.recentEvents.unshift(ev);
    if (this.data.recentEvents.length > 40) {
      this.data.recentEvents = this.data.recentEvents.slice(0, 40);
    }
  }

  public getSnapshot() {
    let totalImpressions = 0;
    let totalClicks = 0;
    for (const m of Object.values(this.data.metrics)) {
      totalImpressions += m.impressions;
      totalClicks += m.clicks;
    }
    const activeCampaignCount = Object.values(this.data.campaigns).filter(
      (c) => c.status === 'active'
    ).length;

    return {
      metrics: this.data.metrics,
      publisherStats: this.data.publisherStats,
      recentEvents: this.data.recentEvents,
      globalStats: {
        totalImpressions,
        totalClicks,
        activeCampaignCount,
        totalCampaignCount: Object.keys(this.data.campaigns).length,
        aiModerationEnabled: this.data.aiModerationEnabled,
        rejectionCount: this.data.rejectionLogs.length,
      },
    };
  }
}

export const adStore = new AdStore();

export type AdFormat = 'banner' | 'native' | 'direct';
export type BannerSize = '728x90' | '300x250' | 'native' | 'direct';
export type CampaignStatus = 'active' | 'paused';
export type AppTab = 'overview' | 'advertiser' | 'publisher' | 'tester' | 'admin';

export interface UserProfile {
  uid: string;
  userCode: string;
  displayName: string;
  email: string;
  role: 'member' | 'admin';
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign {
  id: string;
  ownerUid: string;
  advertiserCode: string;
  title: string;
  format: AdFormat;
  targetUrl: string;
  imageUrl: string;
  description: string;
  bannerSize: BannerSize;
  status: CampaignStatus;
  impressions: number;
  clicks: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampaignMetric {
  impressions: number;
  clicks: number;
}

export interface PublisherStat {
  impressions: number;
  clicks: number;
  popunders: number;
  smartlinks: number;
  lastActiveAt: string;
}

export interface AdEventLog {
  id: string;
  type: 'impression' | 'click' | 'smartlink' | 'popunder';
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

export interface AdminModerationState {
  enabled: boolean;
  apiKeyConfigured: boolean;
  model: string;
  logs: RejectionLog[];
}

export interface ServerMetricsSnapshot {
  metrics: Record<string, CampaignMetric>;
  publisherStats: Record<string, PublisherStat>;
  recentEvents: AdEventLog[];
  globalStats: {
    totalImpressions: number;
    totalClicks: number;
    activeCampaignCount: number;
    totalCampaignCount: number;
    aiModerationEnabled?: boolean;
    rejectionCount?: number;
  };
}

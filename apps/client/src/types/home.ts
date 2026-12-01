import type { Schema } from '@/api/schema';
export type RecentType = 'TASK' | 'PROJECT';
export type QuickLink = Schema<'LinkView'>;
export type LinkInput = Schema<'LinkInput'>;
export interface RecentItem { type: RecentType; resourceId: number; title: string; visitedAt: string; imageUrl?: string | null }

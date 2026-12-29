/** Shared DTOs only. No Redis commands, upstream keys, URLs for other users or image bodies. */
export interface HistoryRecord {
  id: string;
  createdAt: number;
  prompt: string;
  negativePrompt: string;
  model: string;
  size: string;
  steps: number | null;
  count: number;
  images: { previewUrl: string | null; sourceUrl: string | null }[];
}
export interface HistoryPage { records: HistoryRecord[]; nextCursor: string | null; limit: number }
export interface HistoryReceipt { id: string | null; status: 'saved' | 'partial' | 'failed' }

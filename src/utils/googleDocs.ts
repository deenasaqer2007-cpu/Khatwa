import type { DashboardPayload, LeaderboardPayload } from '../types/fitness';
import {
  ACTIVITY_META,
  formatDecimal,
  formatDurationArabic,
  formatNumber,
  getTodayKey,
} from './calculations';

export interface GoogleDocItem {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink: string;
}

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

function isSafeGoogleUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('.google.com');
  } catch {
    return false;
  }
}

function getSafeDocUrl(id: string, webViewLink?: string): string {
  if (isSafeGoogleUrl(webViewLink)) return webViewLink;
  return `https://docs.google.com/document/d/${encodeURIComponent(id)}/edit`;
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
  } & T;

  if (!res.ok) {
    if (res.status === 401) {
      throw new GoogleApiError(
        'انتهت صلاحية جلسة Google. يرجى إعادة تسجيل الدخول بحساب Google للمتابعة.',
        401,
      );
    }
    throw new GoogleApiError(
      data.error?.message || 'تعذر إتمام الطلب مع Google Docs.',
      res.status,
    );
  }

  return data;
}

export async function listGoogleDocs(
  accessToken: string,
  query?: string,
): Promise<GoogleDocItem[]> {
  const clauses = [
    "mimeType='application/vnd.google-apps.document'",
    'trashed=false',
  ];
  if (query && query.trim()) {
    const safeQ = query.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${safeQ}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: '25',
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
  });

  const data = await googleFetch<{
    files?: Array<{
      id?: string;
      name?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  }>(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, accessToken);

  return (data.files || [])
    .filter((f): f is { id: string; name?: string; modifiedTime?: string; webViewLink?: string } =>
      Boolean(f.id),
    )
    .map((f) => ({
      id: f.id,
      name: f.name || 'مستند بدون عنوان',
      modifiedTime: f.modifiedTime || '',
      webViewLink: getSafeDocUrl(f.id, f.webViewLink),
    }));
}

interface DocsParagraphElement {
  textRun?: { content?: string };
}

interface DocsStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: { elements?: DocsParagraphElement[] };
}

interface DocsDocumentResponse {
  documentId: string;
  title?: string;
  body?: {
    content?: DocsStructuralElement[];
  };
}

export async function readGoogleDocText(
  accessToken: string,
  documentId: string,
): Promise<{ title: string; text: string; endIndex: number }> {
  const doc = await googleFetch<DocsDocumentResponse>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    accessToken,
  );

  const content = doc.body?.content || [];
  let text = '';
  let endIndex = 1;

  for (const el of content) {
    if (typeof el.endIndex === 'number' && el.endIndex > endIndex) {
      endIndex = el.endIndex;
    }
    if (el.paragraph?.elements) {
      for (const pe of el.paragraph.elements) {
        if (pe.textRun?.content) {
          text += pe.textRun.content;
        }
      }
    }
  }

  return {
    title: doc.title || 'مستند بدون عنوان',
    text: text.trim(),
    endIndex: Math.max(1, endIndex - 1),
  };
}

export function buildFitnessReportText(
  dashboard: DashboardPayload,
  options: {
    includeWeekly: boolean;
    includeSessions: boolean;
    leaderboard?: LeaderboardPayload | null;
  },
): string {
  const { student, today, weekTotals, allTimeTotals, streakDays, recentLogs, rankToday, totalStudents, weekly } = dashboard;
  const lines: string[] = [];

  lines.push(`تقرير نشاط «خطوة» — جامعة الشرق الأوسط`);
  lines.push(`التاريخ: ${getTodayKey()}`);
  lines.push(`الاسم: ${student.name}`);
  lines.push(`الرقم الجامعي: ${student.universityId}`);
  if (student.major) {
    lines.push(`الكلية / التخصص: ${student.major}`);
  }
  lines.push(`--------------------------------------------------`);
  lines.push(`ملخص اليوم:`);
  lines.push(`• عدد الخطوات: ${formatNumber(today.steps)} من هدف ${formatNumber(student.dailyStepGoal)} خطوة`);
  lines.push(`• السعرات الحرارية المحروقة: ${formatNumber(today.calories)} سعرة`);
  lines.push(`• المسافة المقطوعة: ${formatDecimal(today.distanceKm, 2)} كم`);
  lines.push(`• مدة المشي: ${formatDurationArabic(today.durationMin)}`);
  lines.push(`• ترتيب اليوم: #${rankToday} من أصل ${totalStudents}`);
  lines.push(`• سلسلة الإنجاز الحالية: ${streakDays} ${streakDays === 1 ? 'يوم' : 'أيام'}`);
  lines.push(``);

  if (options.includeWeekly) {
    lines.push(`ملخص آخر 7 أيام:`);
    lines.push(`• إجمالي خطوات الأسبوع: ${formatNumber(weekTotals.steps)} خطوة`);
    lines.push(`• إجمالي سعرات الأسبوع: ${formatNumber(weekTotals.calories)} سعرة`);
    lines.push(`• إجمالي المسافة الكلية: ${formatDecimal(allTimeTotals.distanceKm, 2)} كم`);
    for (const day of weekly) {
      lines.push(
        `  - ${day.date}: ${formatNumber(day.steps)} خطوة | ${formatNumber(day.calories)} سعرة | ${formatDecimal(day.distanceKm, 2)} كم`,
      );
    }
    lines.push(``);
  }

  if (options.includeSessions && recentLogs.length > 0) {
    lines.push(`آخر جولات مستشعر الهاتف المسجلة:`);
    for (const log of recentLogs.slice(0, 10)) {
      lines.push(
        `  - ${log.date} ${log.time} (${ACTIVITY_META[log.type].label}): ${formatNumber(log.steps)} خطوة | ${formatNumber(log.calories)} سعرة | ${formatDecimal(log.distanceKm, 2)} كم`,
      );
    }
    lines.push(``);
  }

  if (options.leaderboard && options.leaderboard.entries.length > 0) {
    lines.push(`ترتيب المنافسة الحالي (اليوم):`);
    for (const entry of options.leaderboard.entries.slice(0, 10)) {
      lines.push(
        `  #${entry.rank} ${entry.name}${entry.isMe ? ' (أنت)' : ''}: ${formatNumber(entry.steps)} خطوة | ${formatNumber(entry.calories)} سعرة`,
      );
    }
    lines.push(``);
  }

  lines.push(`تم إنشاء التقرير تلقائياً من تطبيق «خطوة» لطلاب الجامعة.`);
  return lines.join('\n') + '\n';
}

export async function createFitnessReportDoc(
  accessToken: string,
  title: string,
  reportText: string,
): Promise<GoogleDocItem> {
  const created = await googleFetch<{ documentId: string; title?: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || `تقرير خطوة - ${getTodayKey()}` }),
    },
  );

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: reportText,
            },
          },
        ],
      }),
    },
  );

  return {
    id: created.documentId,
    name: created.title || title,
    modifiedTime: new Date().toISOString(),
    webViewLink: getSafeDocUrl(created.documentId),
  };
}

export async function appendTextToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string,
): Promise<void> {
  const current = await readGoogleDocText(accessToken, documentId);
  const insertAt = Math.max(1, current.endIndex);
  const prefix = current.text.length > 0 ? '\n\n' : '';

  await googleFetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertAt },
              text: `${prefix}${textToAppend}`,
            },
          },
        ],
      }),
    },
  );
}

export async function deleteGoogleDoc(
  accessToken: string,
  documentId: string,
): Promise<void> {
  await googleFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
    accessToken,
    { method: 'DELETE' },
  );
}

export async function exportGoogleDocAsPdf(
  accessToken: string,
  documentId: string,
  fileName: string,
): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}/export?mimeType=application/pdf`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new GoogleApiError(
        'انتهت صلاحية جلسة Google. يرجى إعادة تسجيل الدخول بحساب Google للمتابعة.',
        401,
      );
    }
    const errBody = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new GoogleApiError(
      errBody.error?.message || 'تعذر تصدير المستند بصيغة PDF.',
      res.status,
    );
  }

  const blob = await res.blob();
  const safeBase = fileName.replace(/[\\/:*?"<>|]/g, '-').trim() || 'khatwa-report';
  const finalName = safeBase.toLowerCase().endsWith('.pdf') ? safeBase : `${safeBase}.pdf`;
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}


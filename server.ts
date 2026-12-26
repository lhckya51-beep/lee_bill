import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // Server-side Gemini AI client for Receipt OCR extraction
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const ai = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ocrConfigured: Boolean(geminiApiKey) });
  });

  app.post('/api/ocr-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType, fileName } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: '영수증 이미지 데이터가 비어 있습니다.' });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error:
            '서버에 Gemini API 키가 설정되지 않아 자동 인식을 수행할 수 없습니다. 수동 입력을 진행하거나 환경 설정을 확인해 주세요.',
        });
        return;
      }

      const supportedImageTypes = new Set([
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'application/pdf',
      ]);
      const normalizedMime =
        typeof mimeType === 'string' && supportedImageTypes.has(mimeType)
          ? mimeType
          : 'image/jpeg';

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const inputBlock =
        normalizedMime === 'application/pdf'
          ? {
              type: 'document' as const,
              mime_type: normalizedMime,
              data: cleanBase64,
            }
          : {
              type: 'image' as const,
              mime_type: normalizedMime,
              data: cleanBase64,
            };

      const promptText = `첨부된 한국 영수증(${fileName || '영수증'})에서 법인카드 정산에 필요한 정보를 정확하게 추출해 JSON으로 반환해 주세요.
- merchant_name: 가맹점명 (예: 스타벅스 강남역점)
- business_number: 사업자등록번호 (예: 201-81-21515, 없으면 빈 문자열)
- spent_at: 결제일시 "YYYY-MM-DD HH:mm" 형식 (Asia/Seoul 기준, 시간 없으면 12:00)
- supply_amount: 공급가액 정수 (원화, 없으면 합계/1.1 반올림)
- vat_amount: 부가세 정수 (원화, 없으면 total_amount - supply_amount)
- total_amount: 총 결제금액 정수 (원화, supply_amount + vat_amount 와 일치하도록 보정)
- category_name: "식대", "교통비", "소모품", "접대비", "기타" 중 가장 적합한 하나
- memo: 품목 요약 기반 간단한 사용 목적 메모 (예: 회의 다과 결제)
- confidence: 전체 인식 신뢰도 (0~100 정수)
영수증을 전혀 판독할 수 없는 경우 readable 을 false 로 설정하세요.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          inputBlock,
          {
            type: 'text',
            text: promptText,
          },
        ],
        system_instruction:
          '당신은 한국 법인카드 영수증 OCR 정산 보조 시스템입니다. 숫자는 쉼표나 원 기호 없는 순수 정수로 반환하고, 허위 정보를 지어내지 마세요.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              readable: { type: 'boolean' },
              merchant_name: { type: 'string' },
              business_number: { type: 'string' },
              spent_at: { type: 'string' },
              supply_amount: { type: 'integer' },
              vat_amount: { type: 'integer' },
              total_amount: { type: 'integer' },
              category_name: {
                type: 'string',
                enum: ['식대', '교통비', '소모품', '접대비', '기타'],
              },
              memo: { type: 'string' },
              confidence: { type: 'integer' },
            },
            required: [
              'readable',
              'merchant_name',
              'business_number',
              'spent_at',
              'supply_amount',
              'vat_amount',
              'total_amount',
              'category_name',
              'memo',
              'confidence',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: '영수증 분석 결과가 비어 있습니다.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const total = Math.max(0, Math.round(Number(parsed.total_amount) || 0));
      let supply = Math.max(0, Math.round(Number(parsed.supply_amount) || 0));
      let vat = Math.max(0, Math.round(Number(parsed.vat_amount) || 0));

      if (total > 0 && supply + vat !== total) {
        if (supply > 0 && vat === 0) {
          vat = Math.max(0, total - supply);
        } else {
          supply = Math.round(total / 1.1);
          vat = total - supply;
        }
      }

      res.json({
        readable: Boolean(parsed.readable),
        merchant_name: String(parsed.merchant_name || ''),
        business_number: String(parsed.business_number || ''),
        spent_at: String(parsed.spent_at || ''),
        supply_amount: supply,
        vat_amount: vat,
        total_amount: supply + vat,
        category_name: String(parsed.category_name || '기타'),
        memo: String(parsed.memo || ''),
        confidence: Math.min(100, Math.max(0, Math.round(Number(parsed.confidence) || 0))),
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : '알 수 없는 영수증 분석 오류입니다.';
      res.status(500).json({
        error: `AI 영수증 분석 중 오류가 발생했습니다: ${message}`,
      });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Expence server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

/**
 * 리셀 노트 — 네이버 쇼핑 검색 프록시 (Vercel Serverless Function)
 * ------------------------------------------------------------------
 * 브라우저에서 직접 네이버 API를 부르면 Client Secret이 노출되기 때문에,
 * 이 서버 함수가 대신 호출하고 필요한 값만 골라 돌려줍니다.
 *
 * 필요한 환경변수 (Vercel → Project Settings → Environment Variables)
 *   NAVER_CLIENT_ID      : 네이버 개발자 센터에서 발급받은 Client ID
 *   NAVER_CLIENT_SECRET  : 네이버 개발자 센터에서 발급받은 Client Secret
 *
 * 동작 규칙
 *   - 키가 없으면 200 + { configured: false, items: [] } 로 조용히 응답합니다.
 *     (프런트엔드는 이 경우 4곳 직접 검색 링크로 자동 안내)
 *   - 키가 있으면 네이버 쇼핑 검색 결과 상위 N개를 정리해 돌려줍니다.
 *   - 어떤 경우에도 서버가 예외로 죽지 않도록 모든 경로를 감쌉니다.
 */

"use strict";

const NAVER_ENDPOINT = "https://openapi.naver.com/v1/search/shop.json";
const DEFAULT_DISPLAY = 8;
const MAX_DISPLAY = 20;
const TIMEOUT_MS = 8000;
const ALLOWED_SORTS = ["sim", "date", "asc", "dsc"];

/** 네이버가 내려주는 <b>태그</b>와 HTML 엔티티를 걷어냅니다. */
function stripTags(value) {
  return String(value == null ? "" : value)
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

/** "12,900" 같은 문자열도 안전하게 숫자로. */
function toPrice(value) {
  const n = parseInt(String(value == null ? "" : value).replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

/** 검색어 정리: 공백 압축, 과도한 길이 제한. */
function normalizeQuery(raw) {
  return String(raw == null ? "" : raw)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/** http(s) 링크만 통과시킵니다. (javascript: 같은 값 차단) */
function safeUrl(value) {
  const url = String(value == null ? "" : value).trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

function sendJson(res, status, body, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl || "no-store");
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  // 같은 사이트에서만 쓰지만, 정적 호스팅에서도 테스트할 수 있게 열어 둡니다.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Accept, Content-Type");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "GET") {
    sendJson(res, 405, {
      configured: true,
      items: [],
      error: "method_not_allowed",
      message: "GET 요청만 지원합니다."
    });
    return;
  }

  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;

  // 1) 키가 아직 없을 때 — 프런트엔드가 절대 깨지지 않도록 200으로 응답
  if (!clientId || !clientSecret) {
    sendJson(res, 200, {
      configured: false,
      query: "",
      items: [],
      message:
        "네이버 API 키가 설정되지 않았습니다. Vercel 환경변수 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET 을 등록하면 최저가 조회가 켜집니다."
    });
    return;
  }

  const query = normalizeQuery(req.query && (req.query.q || req.query.query));
  if (!query) {
    sendJson(res, 400, {
      configured: true,
      items: [],
      error: "missing_query",
      message: "검색어(q)가 필요합니다. 예: /api/naver-search?q=덩크 로우"
    });
    return;
  }

  const display = clampInt(req.query.display, 1, MAX_DISPLAY, DEFAULT_DISPLAY);
  const start = clampInt(req.query.start, 1, 1000, 1);
  const requestedSort = String((req.query && req.query.sort) || "sim");
  const sort = ALLOWED_SORTS.indexOf(requestedSort) >= 0 ? requestedSort : "sim";

  const url =
    NAVER_ENDPOINT +
    "?query=" + encodeURIComponent(query) +
    "&display=" + display +
    "&start=" + start +
    "&sort=" + sort +
    "&exclude=used:rental";

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;

  try {
    const upstream = await fetch(url, {
      method: "GET",
      headers: {
        "X-Naver-Client-Id": clientId,
        "X-Naver-Client-Secret": clientSecret,
        Accept: "application/json",
        "User-Agent": "resell-note/1.0 (+https://github.com)"
      },
      signal: controller ? controller.signal : undefined
    });

    if (!upstream.ok) {
      const status = upstream.status;
      sendJson(res, 502, {
        configured: true,
        query,
        items: [],
        error: "upstream_error",
        upstreamStatus: status,
        message:
          status === 401 || status === 403
            ? "네이버 API 인증에 실패했습니다. Client ID/Secret 값을 확인해 주세요."
            : status === 429
              ? "네이버 API 호출 한도를 넘었습니다. 잠시 후 다시 시도해 주세요."
              : "네이버 쇼핑 API가 응답하지 않았습니다. 잠시 후 다시 시도해 주세요."
      });
      return;
    }

    const data = await upstream.json();
    const rawItems = Array.isArray(data.items) ? data.items : [];

    const items = rawItems.map(function (item) {
      return {
        title: stripTags(item.title),
        price: toPrice(item.lprice),
        highPrice: toPrice(item.hprice),
        mall: stripTags(item.mallName) || stripTags(item.brand) || "",
        brand: stripTags(item.brand),
        category: stripTags(item.category1),
        link: safeUrl(item.link),
        image: safeUrl(item.image),
        productId: String(item.productId || "")
      };
    }).filter(function (item) {
      // 제목이 비었거나 링크가 없는 결과는 버립니다.
      return item.title && item.link;
    });

    sendJson(
      res,
      200,
      {
        configured: true,
        query,
        total: Number(data.total) || items.length,
        display,
        start,
        sort,
        fetchedAt: new Date().toISOString(),
        items
      },
      "public, s-maxage=60, stale-while-revalidate=300"
    );
  } catch (error) {
    const aborted = error && (error.name === "AbortError" || /aborted/i.test(String(error.message)));
    sendJson(res, 504, {
      configured: true,
      query,
      items: [],
      error: aborted ? "timeout" : "request_failed",
      message: aborted
        ? "네이버 API 응답이 너무 느립니다. 잠시 후 다시 시도해 주세요."
        : "네이버 API를 호출하지 못했습니다. 잠시 후 다시 시도해 주세요."
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
};

"use client";

import { useState, type FormEvent } from "react";
import styles from "../admin.module.css";

const DEMO_DATE = "2026-12-21";

type DailyTotal = { date: string; count: number; sales: number };

function getRange(days: 7 | 30) {
  const start = new Date(`${DEMO_DATE}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { start: start.toISOString().slice(0, 10), end: DEMO_DATE };
}

export default function StatisticsView({ daily }: { daily: DailyTotal[] }) {
  // draft는 입력 중인 날짜, range는 조회에 적용한 날짜예요.
  const [draft, setDraft] = useState(() => getRange(7));
  const [range, setRange] = useState(() => getRange(7));

  function selectPreset(days: 7 | 30) {
    const next = getRange(days);
    setDraft(next);
    setRange(next);
  }

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRange(draft);
  }

  const selected = daily.filter(
    (row) => row.date >= range.start && row.date <= range.end,
  );
  const sales = selected.reduce((sum, row) => sum + row.sales, 0);
  const count = selected.reduce((sum, row) => sum + row.count, 0);

  return (
    <main className={styles.dashboard}>
      <h1>주문 및 매출 통계</h1>
      <p>조회할 기간을 선택해 주세요. 기준: 한국시간</p>

      <div className={styles.filters}>
        <button type="button" onClick={() => selectPreset(7)}>
          최근 7일
        </button>
        <button type="button" onClick={() => selectPreset(30)}>
          최근 30일
        </button>
      </div>

      <form className={styles.filters} onSubmit={applyRange}>
        <label>
          시작일
          <input
            type="date"
            required
            value={draft.start}
            max={draft.end || undefined}
            onChange={(event) =>
              setDraft({ ...draft, start: event.target.value })
            }
          />
        </label>
        <label>
          종료일
          <input
            type="date"
            required
            value={draft.end}
            min={draft.start || undefined}
            onChange={(event) =>
              setDraft({ ...draft, end: event.target.value })
            }
          />
        </label>
        <button type="submit">조회하기</button>
      </form>

      <p aria-live="polite">
        조회 기간: {range.start} ~ {range.end}
      </p>
      <dl className={styles.cards}>
        <div className={styles.card}>
          <dt>기간 상품 매출</dt>
          <dd>{sales.toLocaleString("ko-KR")}원</dd>
        </div>
        <div className={styles.card}>
          <dt>기간 주문 수</dt>
          <dd>{count.toLocaleString("ko-KR")}건</dd>
        </div>
      </dl>
    </main>
  );
}

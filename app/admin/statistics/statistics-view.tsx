"use client";

import { useState, type FormEvent } from "react";
import styles from "../admin.module.css";
import { Average } from "next/font/google";

// TODO: 고정 기준일을 주문 JSON의 date_basis로 교체 예정.
const DEMO_DATE = "2026-12-21";

type DailyTotal = {
  date: string;
  count: number;
  sales: number;
  pizza: number;
  side: number;
  drink: number;
  brandCounts: { [brand: string]: number };
};

function getRange(days: 7 | 30) {
  // UTC로 달력 날짜만 계산. 주문의 한국시간 기준 집계는 서버에서 처리.
  const start = new Date(`${DEMO_DATE}T00:00:00Z`);

  // 기준일 포함. 최근 30일은 29일 전부터 (예: 11/22~12/21).
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { start: start.toISOString().slice(0, 10), end: DEMO_DATE };
}

export default function StatisticsView({ daily }: { daily: DailyTotal[] }) {
  // draft: 입력 중인 날짜. range: 조회에 적용된 날짜.
  const [draft, setDraft] = useState(() => getRange(7));
  const [range, setRange] = useState(() => getRange(7));

  // 그래프에 표시할 지표. 매출과 주문 수 중 선택
  const [metric, setMetric] = useState<"sales" | "count">("sales");

  // 판매 비율의 구분 기준. 기본값은 카테고리
  const [ratioMode, setRatioMode] = useState<"category" | "brand">("category");

  function selectPreset(days: 7 | 30) {
    // 최근 7일·30일 버튼은 날짜 입력칸과 통계에 즉시 반영.
    const next = getRange(days);
    setDraft(next);
    setRange(next);
  }

  function applyRange(event: FormEvent<HTMLFormElement>) {
    // 새로고침 없이 입력한 범위만 적용.
    event.preventDefault();
    setRange(draft);
  }

  // YYYY-MM-DD 형식이라 문자열 순서로 날짜 비교 가능. 시작일·종료일 모두 포함.
  const selected = daily.filter(
    (row) => row.date >= range.start && row.date <= range.end,
  );
  const sales = selected.reduce((sum, row) => sum + row.sales, 0);
  const count = selected.reduce((sum, row) => sum + row.count, 0);

  // 조회 기간에 판매된 카테고리별 상품 수량 합계
  const pizzaCount = selected.reduce((sum, row) => sum + row.pizza, 0);
  const sideCount = selected.reduce((sum, row) => sum + row.side, 0);
  const drinkCount = selected.reduce((sum, row) => sum + row.drink, 0);

  const totalItems = pizzaCount + sideCount + drinkCount;

  // 조회 기가 전체의 브랜드별 판매 수량 합계
  const brandCounts: { [brand: string]: number } = {};

  for (const row of selected) {
    for (const brand in row.brandCounts) {
      brandCounts[brand] = (brandCounts[brand] ?? 0) + row.brandCounts[brand];
    }
  }
  // 판매비율 그래프
  const ratioItems =
    ratioMode === "category"
      ? [
          { name: "피자", quantity: pizzaCount },
          { name: "사이드", quantity: sideCount },
          { name: "음료", quantity: drinkCount },
        ]
      : Object.entries(brandCounts).map(([name, quantity]) => ({
          name,
          quantity,
        }));

  const ratioTotal = ratioMode === "category" ? totalItems : pizzaCount;
  const chartColors = ["#c2361b", "#d69e56", "#648b81"];
  const segments: string[] = [];
  const pieLabels: {
    name: string;
    quantity: number;
    angle: number;
  }[] = [];
  let endPercent = 0;

  for (let i = 0; i < ratioItems.length; i++) {
    const startPercent = endPercent;

    const percent =
      ratioTotal > 0 ? (ratioItems[i].quantity / ratioTotal) * 100 : 0;

    // 이전 색상 구간이 끝나는 지점부터 현재 색상 구간의 비율 누적.
    endPercent += percent;
    const color = chartColors[i % chartColors.length];

    segments.push(`${color} ${startPercent}% ${endPercent}%`);
    // 각 조각의 중간 지점을 각도로 변환하여 숫자 위치 결정.
    if (percent >= 5) {
      pieLabels.push({
        name: ratioItems[i].name,
        quantity: ratioItems[i].quantity,
        angle: ((startPercent + endPercent) / 2) * 3.6,
      });
    }
  }

  const donutBackground =
    ratioTotal > 0 ? `conic-gradient(${segments.join(",")})` : "#ece8df";

  // 전체 판매 수량 대비 카테고리별 비율 계산
  // 토탈이 0이면 0으로 나누지 않도록 처리
  const pizzaPercent = totalItems > 0 ? (pizzaCount / totalItems) * 100 : 0;
  const sidePercent = totalItems > 0 ? (sideCount / totalItems) * 100 : 0;
  const drinkPercent = totalItems > 0 ? (drinkCount / totalItems) * 100 : 0;

  // 그래프에 사용할 날짜 데이터
  const chartRows: { date: string; sales: number; count: number }[] = [];

  const chartDate = new Date(`${range.start}T00:00:00Z`);
  const endDate = new Date(`${range.end}T00:00:00Z`);

  const days =
    (endDate.getTime() - chartDate.getTime()) / (24 * 60 * 60 * 1000) + 1;
  const averageSales = days > 0 ? sales / days : 0;

  // 기간 주문 평균
  const averageCount = count > 0 ? count / days : 0;

  // 조회 시작일부터 종료일까지 하루씩 반복. 최대 365일
  while (chartDate <= endDate && chartRows.length < 365) {
    const date = chartDate.toISOString().slice(0, 10);

    // 현재 날짜와 일치하는 집계 데이터 검색
    const row = selected.find((item) => item.date === date);

    // 해당 날짜에 주문이 없으면 0으로
    chartRows.push({
      date,
      sales: row ? row.sales : 0,
      count: row ? row.count : 0,
    });

    chartDate.setUTCDate(chartDate.getUTCDate() + 1);
  }

  // 선택한 지표에 따라 일별 매출 또는 주문 수 중 최댓값 검색.
  const maxValue = chartRows.reduce((max, row) => {
    const value = metric === "sales" ? row.sales : row.count;
    return value > max ? value : max;
  }, 1);

  // 매출 눈금을 20만원 각격, 주문 수는 5건 간격
  const axisStep = metric === "sales" ? 200000 : 5;
  let axisMax = axisStep;

  while (axisMax < maxValue) {
    axisMax += axisStep;
  }

  const ticks: number[] = [];

  for (let tick = 0; tick <= axisMax; tick += axisStep) {
    ticks.push(tick);
  }

  return (
    <main className={styles.dashboard}>
      <h1>주문 및 매출 통계</h1>
      <p>기간을 바꾸면 일별 추이와 카테고리 비율이 함께 바뀌어요.</p>

      <div className={styles.filters}>
        <button
          type="button"
          aria-pressed={
            range.start === getRange(7).start && range.end === getRange(7).end
          }
          onClick={() => selectPreset(7)}
        >
          최근 7일
        </button>
        <button
          type="button"
          aria-pressed={
            range.start === getRange(30).start && range.end === getRange(30).end
          }
          onClick={() => selectPreset(30)}
        >
          최근 30일
        </button>
      </div>

      {/* 시작일의 max와 종료일의 min으로 역순 날짜 범위 제출 방지. */}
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
      <dl className={`${styles.cards} ${styles.statisticsCards}`}>
        <div className={styles.card}>
          <dt>기간 상품 매출</dt>
          <dd>{sales.toLocaleString("ko-KR")}원</dd>
          <dd></dd>
        </div>
        <div className={styles.card}>
          <dt>{days}일 평균 매출</dt>
          <dd>
            {averageSales.toLocaleString("ko-KR", {
              // 소숫점이하 0자리 표기
              maximumFractionDigits: 0,
            })}
            원
          </dd>
        </div>
        <div className={styles.card}>
          <dt>기간 주문 수</dt>
          <dd>{count.toLocaleString("ko-KR")}건</dd>
        </div>
        <div className={styles.card}>
          <dt>{days}일 평균 주문 수</dt>
          <dd>
            {averageCount.toLocaleString("ko-KR", {
              maximumFractionDigits: 1,
            })}
            건
          </dd>
        </div>
      </dl>
      <div className={styles.chartsLayout}>
        <section className={`${styles.card} ${styles.dailyChart}`}>
          <div className={styles.chartHeader}>
            <h2>일별 추이</h2>
            <div className={styles.chartToggle}>
              <button
                type="button"
                aria-pressed={metric === "sales"}
                onClick={() => setMetric("sales")}
              >
                매출
              </button>
              <button
                type="button"
                aria-pressed={metric === "count"}
                onClick={() => setMetric("count")}
              >
                주문 수
              </button>
            </div>
          </div>
          <div></div>
          <p>
            {metric === "sales"
              ? "상품 매출 · 단위 : 만원"
              : "주문 수 · 단위: 건"}
          </p>

          {selected.length === 0 ? (
            <p>집계할 주문이 없습니다.</p>
          ) : chartDate <= endDate ? (
            <p>일별 추이는 365일 이내로 조회해 주세요.</p>
          ) : (
            <div className={styles.chartFrame}>
              <div className={styles.chartAxis}>
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    style={{ bottom: `${(tick / axisMax) * 100}%` }}
                  >
                    {metric === "sales" ? tick / 10000 : tick}
                  </span>
                ))}
              </div>

              <div className={styles.chartScroll}>
                <div className={styles.barChart}>
                  {/* 각 눈금의 높이와 같은 위치에 가로 기준선 배치. */}
                  <div className={styles.chartGridLines}>
                    {ticks.map((tick) => (
                      <div
                        key={tick}
                        style={{ bottom: `${(tick / axisMax) * 100}%` }}
                      />
                    ))}
                  </div>

                  {chartRows.map((row) => (
                    <div key={row.date} className={styles.barColumn}>
                      <span>
                        {metric === "sales"
                          ? (row.sales / 10000).toFixed(1)
                          : row.count}
                      </span>
                      <div className={styles.barTrack}>
                        <div
                          className={`${styles.chartBar} ${
                            (metric === "sales" ? row.sales : row.count) ===
                            maxValue
                              ? styles.chartBarPeak
                              : ""
                          }`}
                          style={{
                            height: `${((metric === "sales" ? row.sales : row.count) / axisMax) * 100}%`,
                          }}
                        />
                      </div>
                      <span>{row.date.slice(5).replace("-", "/")}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 판매비율 */}
        <section className={styles.card}>
          <div className={styles.chartHeader}>
            <h2>판매 비율</h2>
            <div className={styles.chartToggle}>
              <button
                type="button"
                aria-pressed={ratioMode === "category"}
                onClick={() => setRatioMode("category")}
              >
                카테고리별
              </button>
              <button
                type="button"
                aria-pressed={ratioMode === "brand"}
                onClick={() => setRatioMode("brand")}
              >
                브랜드별
              </button>
            </div>
          </div>

          <p>
            {ratioMode === "category"
              ? "판매 수량 기준 · 추가 토핑 제외"
              : "피자 판매 수량 기준"}
          </p>

          <div
            className={styles.pieChart}
            style={{ background: donutBackground }}
          >
            {pieLabels.map((label) => (
              <div
                key={label.name}
                className={styles.pieLabel}
                style={{ transform: `rotate(${label.angle}deg)` }}
              >
                {/* 조각의 각도와 반대 방향으로 회전하여 숫자는 수평 유지. */}
                <span
                  style={{
                    transform: `translate(-50%, -50%) rotate(-${label.angle}deg)`,
                  }}
                >
                  {label.quantity}
                </span>
              </div>
            ))}
          </div>

          <p className={styles.pieTotal}>
            전체 판매 수량: {ratioTotal}
            {ratioMode === "category" ? "개" : "판"}
          </p>

          {ratioTotal === 0 ? (
            <p>집계할 판매 내역이 없습니다.</p>
          ) : (
            <ul className={styles.chartLegend}>
              {ratioItems.map((item, index) => (
                <li key={item.name}>
                  <span
                    className={styles.legendDot}
                    style={{
                      background: chartColors[index % chartColors.length],
                    }}
                  />
                  <span>{item.name}</span>
                  <strong>
                    {item.quantity}
                    {ratioMode === "category" ? "개" : "판"} ·{" "}
                    {((item.quantity / ratioTotal) * 100).toFixed(1)}%
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

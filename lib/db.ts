import "server-only";
import { Pool } from "pg";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const connectionString = process.env.DATABASE_URL;
const caPath = process.env.DATABASE_SSL_CERT_PATH;

// 환경변수 확인
if (!connectionString) {
  throw new Error("DATABASE_URL 환경변수가 설정되지 않았습니다.");
}

if (!caPath) {
  throw new Error("DATABASE_SSL_CERT_PATH 환경변수가 설정되지 않았습니다.");
}

// SSL 인증서 경로 확인
const resolvedCaPath = resolve(process.cwd(), caPath);

if (!existsSync(resolvedCaPath)) {
  throw new Error(`SSL 인증서 파일을 찾을 수 없습니다: ${resolvedCaPath}`);
}

// SSL 인증서 읽기
const ca = readFileSync(resolvedCaPath, "utf-8");

/** Pool은 DB 연결을 재사용할 수 있는 객체 */
export const pool = new Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: true,
    ca,
  },
  max: 5,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (error) => {
  console.error("DB pool 오류", error.message);
});

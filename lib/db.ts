import "server-only";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const connectionString = process.env.DATABASE_URL;
const caPath = process.env.DATABASE_SSL_CERT_PATH;
const caText = process.env.DATABASE_SSL_CERT;

// 환경변수 확인
if (!connectionString) {
  throw new Error("DATABASE_URL 환경변수가 설정되지 않았습니다.");
}

// if (!caPath) {
//   throw new Error("DATABASE_SSL_CERT_PATH 환경변수가 설정되지 않았습니다.");
// }

// // SSL 인증서 경로 확인
// const resolvedCaPath = resolve(process.cwd(), caPath);

// if (!existsSync(resolvedCaPath)) {
//   throw new Error(`SSL 인증서 파일을 찾을 수 없습니다: ${resolvedCaPath}`);
// }

// // SSL 인증서 읽기
// const ca = readFileSync(resolvedCaPath, "utf-8");

// 배포 환경은 환경변수, 로컬 환경은 인증서 파일 사용.
if (!caText && !caPath) {
  throw new Error("DB 인증서가 설정되지 않았습니다.");
}

const ca = caText
  ? caText.replace(/\\n/g, "\n")
  : readFileSync(
      resolve(/*turbopackIgnore: true*/ process.cwd(), caPath!),
      "utf-8",
    );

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

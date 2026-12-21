export default function AdminLoginPage() {
  return (
    <main>
      <h1>관리자 로그인</h1>
      <p>관리자 페이지를 이용하려면 로그인해 주세요.</p>

      <label htmlFor="admin-id">아이디</label>
      <input id="admin-id" name="username" autoComplete="username" />

      <label htmlFor="admin-password">비밀번호</label>
      <input id="admin-password" name="password" type="password" />

      <button type="button" disabled>
        로그인
      </button>
    </main>
  );
}

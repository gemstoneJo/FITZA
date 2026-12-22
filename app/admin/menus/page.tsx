import { getAdminMenus } from "@/lib/menus";
import styles from "@/app/admin/admin.module.css";

const number = new Intl.NumberFormat("ko-kr");

export default async function AdminMenuspage() {
  // 데이터 조회
  const menus = await getAdminMenus();
  return (
    <div className={styles.dashboard}>
      <header>
        <h1>상품 목록</h1>
      </header>
      <div className={styles.tableScroll}>
        {/* 상품이 없을때 안내 문구 표시 구문 */}
        {menus.length === 0 && <p>등록된 상품이 없습니다.</p>}
        <table className={styles.orderTable}>
          <thead>
            <tr>
              <th>메뉴아이디</th>
              <th>메뉴명</th>
              <th>브랜드명</th>
              <th>카테고리</th>
              <th>가격</th>
              <th>상태</th>
              <th>재고</th>
            </tr>
          </thead>
          <tbody>
            {menus.map((menu) => (
              <tr key={menu.menu_id}>
                <td>{menu.menu_id}</td>
                <td>{menu.name}</td>
                <td>{menu.brand}</td>
                <td>{menu.category}</td>
                <td>{number.format(menu.price)}원</td>
                <td>{menu.status}</td>
                <td>{menu.stock ?? "Null"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

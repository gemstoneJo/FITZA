"use client";

import { useActionState } from "react";
import styles from "../../admin.module.css";

type MenuFormProps = {
  action: (prev: string, formData: FormData) => Promise<string>;
};

// select, textarea 를 admin.module.css 의 input 과 같은 모양으로
const field =
  "min-h-11 rounded-[14px] border border-[#e2ded5] bg-white px-3 py-2 text-[#16181d]";
const groupTitle = "mt-6 text-lg font-bold";

export default function MenuForm({ action }: MenuFormProps) {
  const [state, formAction, pending] = useActionState(action, "");

  return (
    <form action={formAction}>
      <h2 className="text-lg font-bold">상품 정보</h2>
      <div className={styles.filters}>
        <label>
          메뉴 ID
          <input name="menu_id" required placeholder="pizza-domino-shrimp" />
        </label>
        <label>
          메뉴명
          <input name="name" required />
        </label>
        <label>
          브랜드
          <select name="brand" required defaultValue="" className={field}>
            <option value="" disabled>
              선택
            </option>
            <option value="도미노피자">도미노피자</option>
            <option value="노모어피자">노모어피자</option>
            <option value="피자스쿨">피자스쿨</option>
            <option value="공통">공통 (사이드·음료)</option>
          </select>
        </label>
        <label>
          카테고리
          <select name="category" required defaultValue="" className={field}>
            <option value="" disabled>
              선택
            </option>
            <option value="피자">피자</option>
            <option value="사이드">사이드</option>
            <option value="음료">음료</option>
          </select>
        </label>
        <label>
          세부 분류 (사이드만)
          <input name="subcategory" placeholder="치킨, 파스타, 볶음밥" />
        </label>
      </div>
      <label className="mt-3 grid gap-1">
        설명
        <textarea name="description" rows={3} className={field} />
      </label>

      <h2 className={groupTitle}>기본 옵션</h2>
      <div className={styles.filters}>
        <label>
          사이즈
          <input name="size" placeholder="M, L" />
        </label>
        <label>
          도우
          <input name="option" placeholder="오리지널, 나폴리" />
        </label>
        <label>
          가격 (원)
          <input name="price" type="number" min="0" step="1" required />
        </label>
        <label>
          총 중량 (g)
          <input name="total_weight_g" type="number" min="0" step="0.1" />
        </label>
        <label>
          용량 (ml, 음료만)
          <input name="volume_ml" type="number" min="0" step="1" />
        </label>
      </div>

      <h2 className={groupTitle}>영양성분 (전체 기준)</h2>
      <div className={styles.filters}>
        <label>
          열량 (kcal)
          <input name="kcal" type="number" min="0" step="0.1" required />
        </label>
        <label>
          단백질 (g)
          <input name="protein_g" type="number" min="0" step="0.1" required />
        </label>
        <label>
          포화지방 (g)
          <input
            name="saturated_fat_g"
            type="number"
            min="0"
            step="0.1"
            required
          />
        </label>
        <label>
          나트륨 (mg)
          <input name="sodium_mg" type="number" min="0" step="0.1" required />
        </label>
        <label>
          당류 (g)
          <input name="sugar_g" type="number" min="0" step="0.1" required />
        </label>
        <label>
          탄수화물 (g)
          <input name="carbs_g" type="number" min="0" step="0.1" required />
        </label>
        <label>
          지방 (g)
          <input name="fat_g" type="number" min="0" step="0.1" required />
        </label>
      </div>

      {/* filters 안의 submit 버튼은 빨간 기본 버튼 모양 */}
      <div className={`${styles.filters} mt-6`}>
        <button type="submit" disabled={pending}>
          {pending ? "등록 중..." : "상품 등록"}
        </button>
      </div>

      {/* createMenu 가 return 한 메시지 */}
      {state && <p className="mt-3 font-bold text-[#c2361b]">{state}</p>}
    </form>
  );
}

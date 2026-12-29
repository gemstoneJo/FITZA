export const TOAST_EVENT = "fitza-toast";

/** 화면 아래에 잠깐 나타나는 알림. 예: showToast("저장했어요.") */
export function showToast(message: string) {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: message }));
}

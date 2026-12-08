// Работа с API бэкенда: адрес сервера, токен и единая обработка ошибок.

// Адрес бэкенда можно задать в frontend/.env.local: NEXT_PUBLIC_API_URL=https://...
// Если не задан, берём тот же компьютер, что и у сайта, порт 8000: так сайт работает и с localhost,
// и с телефона в той же Wi-Fi сети (http://192.168.x.x:3000 → бэкенд http://192.168.x.x:8000).
function defaultApiUrl() {
  if (typeof window === "undefined") return "http://127.0.0.1:8000";
  return `${window.location.protocol}//${window.location.hostname}:8000`;
}
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || defaultApiUrl()).replace(/\/$/, "");

export const NETWORK_ERROR = "Не удалось связаться с сервером. Проверьте, что бэкенд запущен.";

export function saveToken(token) {
  localStorage.setItem("token", token);
}

export function getToken() {
  return typeof window === "undefined" ? null : localStorage.getItem("token");
}

export function logout() {
  localStorage.removeItem("token");
}

/** Ошибка запроса к API. status 0 — сервер недоступен. */
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function detailText(data, status) {
  const detail = data && data.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return "Проверьте введённые данные";
  if (status >= 500) return "Ошибка на сервере. Попробуйте ещё раз.";
  return `Ошибка запроса (${status})`;
}

export const AUTH_REQUIRED_EVENT = "genetutor:auth-required";

// Шапка сайта (components/Header) слушает это событие и переводит на страницу входа
function goToLogin() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_REQUIRED_EVENT));
}

/**
 * Запрос к API. Возвращает JSON ответа или бросает ApiError с понятным текстом.
 *
 *   apiFetch("/api/progress")
 *   apiFetch("/api/check", { method: "POST", body: {...} })
 *   apiFetch("/api/analyze/file", { method: "POST", form: formData })
 *   apiFetch("/api/login", { method: "POST", body, auth: false })
 *
 * auth: true (по умолчанию) — добавляет токен; без токена или при ответе 401
 * выходит из аккаунта и отправляет на страницу входа.
 */
export async function apiFetch(path, { method = "GET", body, form, auth = true, signal } = {}) {
  const headers = {};
  if (auth) {
    const token = getToken();
    if (!token) {
      goToLogin();
      throw new ApiError("Войдите в аккаунт", 401);
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, signal });
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    throw new ApiError(NETWORK_ERROR, 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // пустой или не-JSON ответ
  }

  if (res.status === 401 && auth) {
    logout();
    goToLogin();
    throw new ApiError("Сессия истекла, войдите снова", 401);
  }
  if (!res.ok) throw new ApiError(detailText(data, res.status), res.status);
  return data;
}

/** 450 → "450m", 1250 → "1.3km" */
export function formatDistance(m: number): string {
  return m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1)}km`
}

/**
 * 걷는 시간(분). 어르신 보행 속도 초당 0.85m(분당 51m) 기준.
 * 출처: 한음 외, 「노인보호구역 보행자녹색시간 산정을 위한 보행속도 기준 개선」, 한국ITS학회논문지 19(4), 2020.
 * 노인 보행 속도 하위 15% 값 0.85m/s (평균은 1.13m/s). 천천히 걷는 분도 늦지 않게 느린 쪽을 씀.
 */
export function walkMinutes(m: number): number {
  return Math.max(1, Math.ceil(m / 51))
}

/** "방금 전", "3분 전", "2시간 전" */
export function timeAgo(iso: string, now = Date.now()): string {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000)
  if (min < 1) return '방금 전'
  if (min < 60) return `${min}분 전`
  return `${Math.floor(min / 60)}시간 전`
}

/**
 * 카카오맵 길찾기 링크. /link/by/는 첫 지점을 출발지로 읽으므로 내 위치를 앞에 둔다.
 * 내 위치를 모르면 /link/to/(도착지만 지정, 출발지는 카카오맵에서 고름)로 연다.
 */
export function kakaoRouteUrl(
  mode: 'walk' | 'traffic',
  name: string,
  lat: number,
  lng: number,
  from?: { lat: number; lng: number },
): string {
  const to = `${encodeURIComponent(name)},${lat},${lng}`
  if (!from) return `https://map.kakao.com/link/to/${to}`
  return `https://map.kakao.com/link/by/${mode}/${encodeURIComponent('내 위치')},${from.lat},${from.lng}/${to}`
}

/** 휴대폰 종류. 네이버지도 앱을 여는 방법이 다르다. */
export function mobileOS(ua = navigator.userAgent): 'android' | 'ios' | null {
  if (/Android/i.test(ua)) return 'android'
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  return null
}

/**
 * 네이버지도 앱 길찾기 링크(URL Scheme, 키 발급 필요 없음).
 * 출발지를 빼면 앱이 휴대폰의 현재 위치에서 출발한다.
 * 안드로이드는 intent:// 로 열어 앱이 없으면 Play 스토어로 간다.
 * 근거: 네이버 클라우드 플랫폼 「Maps URL Scheme」 가이드.
 */
export function naverRouteUrl(mode: 'walk' | 'public', name: string, lat: number, lng: number, os: 'android' | 'ios'): string {
  const q = `dlat=${lat}&dlng=${lng}&dname=${encodeURIComponent(name)}&appname=${encodeURIComponent(location.origin)}`
  if (os === 'ios') return `nmap://route/${mode}?${q}`
  return `intent://route/${mode}?${q}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end`
}

export const NAVER_MAP_APP_STORE = 'https://apps.apple.com/kr/app/id311867728'

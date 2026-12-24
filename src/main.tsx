import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { ApiError } from './api/client'
import App from './App.tsx'
import './styles/design.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 인터넷이 끊겨도 '불러오는 중'에 멈추지 않고 오류와 다시 시도를 보여 줌. 다시 연결되면 새로 불러옴
      networkMode: 'always',
      refetchOnReconnect: true,
      // 404처럼 다시 해도 같은 오류는 재시도하지 않음
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 3,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

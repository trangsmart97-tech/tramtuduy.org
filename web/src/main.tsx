import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './scrollcraft/scrollcraft.css'
import './index.css'
import App from './App.tsx'

// Mở thẳng tramtuduy.org/#viet (neo khối trang chủ, không có "/"): HashRouter hiểu nhầm là trang "viet" → "Không tìm thấy".
// Đổi sang "#/?toi=viet" để trang chủ tự cuộn tới khối (trang-chu.ts, toiKhoi). Cô Trang 09/12.
// Nghe cả popstate (đặt trước HashRouter nên chạy trước) để đổi neo khi địa chỉ đổi trong cùng trang.
function doiNeo() {
  const neo = /^#([a-z][a-z-]*)$/.exec(location.hash)
  if (neo) history.replaceState(null, '', location.pathname + location.search + '#/?toi=' + neo[1])
}
doiNeo()
window.addEventListener('popstate', doiNeo)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

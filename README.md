# 文書共享 v1.2
1. Supabase → SQL Editor 執行 supabase/schema.sql（檔尾註解有創辦人設 admin 的指令）
2. Authentication 開啟 Email 驗證
3. 複製 .env.example 為 .env.local 填入 URL 與 anon key；`npm install && npm run dev`
4. 推到 GitHub → Vercel Import，加同樣兩個環境變數 → Deploy

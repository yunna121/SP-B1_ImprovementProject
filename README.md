# B-1 Improvement Project · MOC approval portal

Improvement Project (B-1) 的線上提案與簽核系統，**加入 Management of Change（MOC）的 Safety / Environmental 審查**。

## 流程

```
Initiator（填 B-1 + B-2）
  → Plant Manager 審核
  → Safety Team + Environmental Team（同時審查：Release / Release with conditions / Return）
  → 兩邊都 release 後回到 Plant Manager → Release to GM / VP
  → GM / VP
  → Division Office（$1,000,000 以下由這關最終核准）
  → Dr. Young（超過 $1,000,000 才需要）
  → Approved：可以採購設備或發包
```
- 任何一關都可以 **Return** 給 Initiator，必須寫原因；重新送出後從 Plant Manager 開始。
- Initiator 一送出，Safety 和 Environmental 就會收到 **heads-up 通知**，不用等到 Plant Manager 核准才知道有這個專案。

## 誰能看到什麼

| 角色 | 看得到 |
| --- | --- |
| Initiator、Plant Manager | 只有自己廠的專案 |
| Safety、Environmental、GM / VP、Division Office、Dr. Young | 所有廠的專案 |

## 頁面

- **Projects**：專案清單，可看到目前卡在誰那裡、Safety / Env 審查狀態、需要你處理的項目
- **Awaiting me**：需要你處理的專案
- **New B-1**：照紙本排版的 B-1 + B-2 表單（只有 Initiator 看得到）
- **專案頁**：動作按鈕（核准 / Release / Return）、MOC 審查結果、流程圖（標出目前位置和誰簽了）、B-1 / B-2 表單、歷程
- **Approval flow**：完整流程圖、各角色職責、通知規則（適合拿去簡報）
- **🔔 通知**：每個角色收到的通知

## Demo 模式（不用登入）

`.env.local`：
```
VITE_AUTH_MODE=dev
```
執行 `npm run dev`，第一次打開會自動載入 7 個 Lolita 的範例專案，分布在流程的各個階段。
用上方的 **View as** 切換角色（BOPP / PVC Initiator、Plant Manager、Safety、Environmental、GM/VP、Division Office、Dr. Young），就能展示每個人看到的畫面。
頭像選單裡的 **Reset demo data** 可以把資料還原成一開始的範例。

**建議的展示順序**
1. 用 BOPP Initiator 建一個新的 B-1 並送出
2. 切到 Safety，看鈴鐺裡收到的 heads-up
3. 切到 BOPP Plant Manager，核准
4. 切回 Safety 和 Environmental，各自 release
5. 再切回 Plant Manager → GM / VP → Division Office

## 正式上線

1. 用 PowerShell 7 執行 `sharepoint/provision.ps1`，會建立 `B1 Projects`、`B1 Approvals`、`B1 Notifications` 三個清單和 `B1 Documents` 文件庫
2. Entra ID：每個角色（和每個廠）建一個 Security group；App registration 設 SPA 平台、`Sites.ReadWrite.All`，並加 groups claim
3. 在 `.env.local` 設定 `VITE_ROLE_GROUPS`（群組 ID 對應到角色 / 廠），刪掉 `VITE_AUTH_MODE`
4. Power Automate：`B1 Notifications` 新增項目時，寄 Email / Teams 給對應的群組
5. 廠別隱私：SharePoint 依廠設定項目權限，讓各廠群組只能讀到自己廠的資料

# 我的评审 · My reviews

[接收评审邀请](https://relay-atlas.leonliuzx.chatgpt.site/#desk) · [查询投稿](https://relay-atlas.leonliuzx.chatgpt.site/#track) · [署名簿](https://relay-atlas.leonliuzx.chatgpt.site/#people)

### 接到一件自己熟悉的作品

打开「同行评审」中的「我的评审」，填写城市、学校或题目，或勾选题材。关键词以逗号分隔，最多八项。用原作可能出现的文字，例如「上海、闵行、交大」。系统按标题、地点或作者选择的题材匹配其中一项，不读取私密说明和精确坐标。不同写法不一定互通。

一人最多收五个活动邀请。新作先分给最多三位志愿者，优先给手头任务少的人。作者和已经投过票的人不重复分配。跳过会释放名额，任何独立访客也可主动参加。24 小时未达标时扩至五个名额，72 小时后最多八个。无人评审和超时的稿件会出现跟进提示。发布或撤回后停止分配。

### 只有你能决定要不要署名

先看原作、写证据。想提醒作者时可以勾选一个问题类别。投票理由只供维护团队核查。默认匿名，愿意公开时填写昵称。新稿发布后展示已授权的评审署名，首辑校对需要维护者单独确认。署名簿不展示投票方向、评审原文或浏览器标识。评审人可在「我的贡献」撤下昵称，改票或撤票会影响展示。

### 作者怎样看回复

投稿时可以开启本浏览器的站内提醒。保管私密回执，凭查询码查看具体反馈。站内消息在重新打开页面、切换回页面或每 90 秒检查一次。没有邮件或系统推送。已订阅的浏览器只收到编号、状态及意见数量。需要在其他设备接收时，可通过回执改用该浏览器。与他人共用设备时建议关闭提醒。

维护者可以转述一条核查意见，或要求补充材料。等待补证时预审暂停，作者从原回执补充说明，可更正链接。重新送审保留原编号、开启下一轮，旧票及旧评审署名清空。未开放网页预审的作品，也可以从原回执单独同意开放。私密线索不会因此变成公开作品。位置和其它授权字段如需变更，仍应撤回后重投。

### 数据与运行

- 网站以本机随机标识的不同摘要关联偏好、分配、投票和订阅，维护者可通过服务端记录进行相应关联。未验证自然人身份。浏览器存储清空后，不能用昵称找回评审权限。退出分配会删除匹配偏好与邀请，保留已经作出的评审。遇到争议可通过网页的「只提线索」提交私密说明。
- 定时维护会重试分配、核对权限、同步待办和发回处理结果。24/72 小时为检查门槛，实际同步可能延迟。每批取 20 件稿，至多六批。提醒不足以自动发布，需独立核实证据与授权。测试使用合成数据和内存 SQLite。
- 程序入口包括 [分配和回执](../web/desk.mjs)、[投票](../web/ballots.mjs)、[审核同步](../tools/sync.mjs)、[数据库迁移](../web/drizzle/0002_review_desk.sql)。运行 `npm test` 与 `npm run check` 复核。公开 PR 和 Issue 不接收回执和评审原文。

## English

Open [My reviews](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en#desk) and choose up to eight places, schools or topics. The service matches any keyword in the public title or place, or a selected topic. You can receive five current invitations. Pass if unsure. Open submissions start with three slots and expand to five after 24 hours and eight after 72 hours while below quorum. A browser identifier cannot prove a unique person. Leaving the pool removes assignments and preferences but keeps existing votes.

A reviewer may send a suggested category to the author. Reasons stay private. Public credit is optional, displayed after publication or verification of a catalog correction. Hide a nickname under My contributions. A random device key links preferences, assignments and reviews through service-side hashes. Clearing browser storage loses access to local review controls.

An author may opt into in-site updates on one device. Check the private receipt for details. A request for evidence pauses review. Resubmit a note and optionally an updated link to start a fresh round with the same receipt, clearing old votes and reviewer names. A previously private work needs separate approval from its author before public review. Private tips never become map listings.

Reminders appear on visits, when returning to the site and during periodic checks while visible. Delivery depends on matching volunteers, site access and scheduled synchronization. No email or operating system notifications are sent.

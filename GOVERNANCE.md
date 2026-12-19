# 共建规则 · Governance

**网站访客** 可以投稿或独立评审。新稿先由作者选择是否开放网页预审。打开原作，注明观察依据和年代。有利益关系请回避。投票后显示票数，同一浏览器可在评审期间修改或撤票。清除浏览器存储会失去改票凭据，系统无法确认跨设备是否为同一人。评审理由仅供维护者复核。

**贡献者** 可以通过公开 Issue 提出修改，或提交 PR。讨论请区分来源、个人记忆和推断。出现跨年代差异时保留不同时间的依据。署名来自作者主动选择或已公开的作品出处。公开仓库不存放网页收件原文、未获准的署名、个人投票记录和查询码。

**维护者** 核验出处、独立性、署名和素材权限。新稿网页评审的试行门槛为至少三票，其中至少两票声明熟悉题材，赞成票至少三分之二。改票会使旧的发布指令失效。达到门槛后由管理员核实当次结果，决定是否上图。既有作品的复核供整理参考。规则调整欢迎通过公开提案讨论。遇到错误可在作品详情选择纠错或撤下。

## 部署边界

- 主仓库的 CI 用合成样本检查投稿、投票和撤回。公开 PR 不接触生产权限，也不直接上线。
- 维护者选择经复核的主仓库提交，固定版本，用 `npm run build:site` 打包。Worker 需要 DB 绑定和 [迁移文件](web/drizzle)。缺少 REVIEW_SHA256 时私有同步接口返回拒绝。真实令牌只保存在私有运维环境。
- [同步脚本](tools/sync.mjs) 供独立的私有收件仓库使用，校验仓库身份和私有状态。仅在受信任的私有环境配置 INBOX_REPOSITORY、INBOX_ID、INBOX_OWNER、RELAY_SYNC 与 GitHub Actions 令牌。自建实例须把脚本内固定站点改成自己控制的地址，另设独立凭据。不要在公开 PR 中运行含凭据的同步。
- 本地生成的地图索引不含生产数据库。网站投稿按授权从数据库读取，撤回后从线上展示移除。私有评审历史可能保留，站外原作由作者管理。

## English

Visitors can submit and vote without an account. Authors opt in to early review. Cite evidence and recuse yourself from conflicts. One browser gets one current vote per work. This cannot verify identities across devices. Reasons stay with maintainers. Clearing browser storage can prevent edits.

For web reviews of new works, at least three votes are required, two from people declaring familiarity and at least two-thirds in favor. Vote changes invalidate earlier release commands. A maintainer checks independence, evidence, permissions and credit before an administrator publishes. Checks on existing works are advisory.

Propose rule changes through public issues. The public project tests synthetic submissions and includes the UI, Worker, migrations and review logic. Maintainers choose a reviewed revision for release. Live records, receipts, deployment access and privileged synchronization remain separate. A withdrawal removes the live listing. Private review history may remain.


[评审分配、补证、通知与自愿署名 / Assignments, revisions, reminders and opt-in credit](docs/review.md)

## 作品与参考资料

主地图收录 AI 主导创作的模型和场景，优先展示 GPT-6.3 Astra。评审先核对创作方法、作者依据、地点和原始作品。实景扫描、实拍全景、摄影测量或测绘数据只供参考。仅用 AI 做问答、配音、游戏逻辑或修饰实采成果不满足入选条件。使用实拍资料对照、重新用 AI 建模的作品可以评审。网页投稿、维护者和系统发现均适用同一标准。制作依据不清时暂停公开评审并保留历史，不代投、不抹去原决定。

# 从发现到收录 · From a link to a listing

[发现待评](https://relay-atlas.leonliuzx.chatgpt.site/#discover) · [体验入口](https://relay-atlas.leonliuzx.chatgpt.site/#play) · [模型试拼](https://relay-atlas.leonliuzx.chatgpt.site/world/delft?lang=zh) · [同行评审](https://relay-atlas.leonliuzx.chatgpt.site/#review)

**作品地图优先展示 GPT-6.3 Astra，也接受其他 AI 主导生成的模型和场景。** 需要原作者或项目方公开说明 AI 具体制作了什么。只有 AI 导览、NPC、辅助开发记录、仓库标签或二手合集的项目先补证。可用模型渲染的全景展示原创三维场景。

[实景和测绘参考](../data/references.json) 单列。实拍全景、扫描、点云、摄影测量、实采高斯泼溅和测绘数据只供核对。不作为作品上图、分配评审或进入投票。将单张照片交给生成模型新建几何体时，需说明用途和生成方法。

AI-led 3D works are eligible, with GPT-6.3 Astra shown first. We require creator evidence of the generated model or scene. Photographic panoramas, scans, photogrammetry and survey layers are reference material only. A panoramic render of an original AI-built scene can represent the underlying work.

一条新线索只证明某个页面出现过。公开可见的外链会标明系统发现、是否经过实际操作验证，以及位置精度。来源署名取自项目页或仓库账号，不代表作者投稿、加入社区或授予模型版权。发现错误或希望撤下时请使用作品卡的纠错入口。

Discovery records are public references, not author submissions. A city marker indicates the city only. “Tested” means a desktop session reached and interacted with the experience. Other experience links go to the creator’s public entry and may require a compatible device or a long load. No third-party executable or model package is embedded.

## 贡献一条来源

1. 从原站找公开 HTTPS 地址，记录项目名称、公开署名、地点依据、场景时代及权利说明。不要提交私密预览、访问参数、账户资料、整包代码或未授权文件。
2. 通过[网页线索入口](https://relay-atlas.leonliuzx.chatgpt.site/#write)或 PR 提供出处。网页投稿和系统发现有各自独立的来源标记。未经核验的来源仅进内部预审。
3. 每日核验原作者、主导生成模型、制作过程和地点证据。在登记表记录 creation、model、modelSource 和 sourceHash。符合条件的作品自动登记到 data/discovery.json，保留原作、署名、双语标题及来源版本。城市中心使用 data/towns.tsv 的 GeoNames 记录。表外市镇和世界遗产须在 data/discovery-places.json 登记来源与参考点。地点不明确的继续内部核验。精确原点应提供单独的坐标转换依据。代码仓库、展示页、在线体验和数据服务分开标明，checked 只在实测后置为 true。
4. 站点采用新清单并完成同步后，符合条件的作品才出现在待评地图。服务仅允许受信采集端提交来源和指纹。新条目必须同时匹配清单的来源网址和核验版本才能公开征评，其他来源不分配给公开志愿者。系统记录不生成可认领的作者回执。三位独立评审、两位熟悉题材、至少三分之二赞成后，仍要核实来源和授权，由维护者确定版本并提供权利依据。正式发布与私下整理分开处理。

### 复核在线体验

保留原作的 url、署名和位置。若作者另外提供了可公开访问的游戏入口，请在桌面浏览器确认后更新 live。用 testNote 和 testNoteEn 写清实际完成的动作或受阻步骤。只有看到场景随操作变化，才将 checked 设为 true。打开介绍页、点击标签或出现加载画面均不算实测通过。系统从已核对的登记表读取待评卡片的体验信息，评审仍指向原作，既有评审记录保持不变。

Keep the source URL, attribution and location stable. Record a public launch URL separately and describe what changed in the scene in both languages. A loading screen or navigation between pages alone does not qualify as tested. The pending map reads launch metadata from the reviewed registry. Existing review records keep the original attribution, source and votes.

## 贡献可替换模型

- 先在内部资产核验记录中提供许可、出处、作者、改动、场景年代、控制点、坐标系、单位和轴序。经许可与人工评审后，再提交可公开的衍生文件、证据链接和批准记录。授权材料本身含个人信息时勿公开。
- assets/assemblies/delft 为独立示范。现有构建器只接受 CC BY 4.0、固定 1.2 / 1.3 / 2.2 三档、自包含且无外部依赖的静态三角模型。其他许可或结构先单独评估。按同一部件 ID 编排节点，在 manifest.json 中保存原点、源哈希、细节层级、面数、替换前后及恢复时各部件哈希。registration.json 记录署名、依据和地图锚点。新增资产还必须填写 review、rightsEvidence、reviewerApproval，人工核实原始凭据。测绘试拼只在 data/references.json 登记 assembly 字段。其余作品须单独核验生成方式。
- 运行 npm test、npm run build:site 和 node tests/discovery-browser.mjs。构建时核对字节、顶点、结构、包内依赖、邻楼不变和撤销哈希。测试通过不替代坐标、许可和地理重合度审核。回退时恢复上一版清单与整套资产，版本之间不得拆开替换。
- 代尔夫特示例使用 [3DBAG](https://docs.3dbag.nl/en/delivery/webservices/) 的两个区域。© 3DBAG by tudelft3d and 3DGI，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。已选区、局部化、三角化、分级导出并添加显示色。模型原点为 RD New (84350, 447000)，竖直轴采用 NAP 米制基准。地图点由 RD 转 WGS84 近似多项式计算，供导航定位，未作测量控制验证。衍生资产与第三方数据保留各自许可，不随代码采用 MIT。

## Developer notes

A signed source record can enter the internal queue without an existing map pin. Only the reviewed registry controls displayed fields. Existing votes and decisions survive retries. Anonymous browser voting is unchanged. New assemblies require documented rights evidence, review approval, stable part identities and local GLB hashes. Build and test commands are listed above. Use local fixtures for integration tests. Never post test records to production.

### 地图上的参考点

同城多件作品会聚合显示，可从地图直接进入场景，也可先看原作。模型查看器、全景、游戏和数据来源分开标注。出土地、馆藏地、模型原点分别核对。缺少直接证据时不猜测坐标。

地点依据包括 [UNESCO 世界遗产名录](https://whc.unesco.org/en/list/xml/) 的遗产参考点、[日本国土地理院](https://maps.gsi.go.jp/)的市町地名、[荷兰 PDOK](https://api.pdok.nl/kadaster/bestuurlijkegebieden/ogc/v1/collections) 的行政区和 [DBpedia](https://www.dbpedia.org/) 的城镇坐标。表外地名逐条保留来源链接。多点遗产只取名录中的一个参考点表示整个项目，不能据此定位遗产中的单个构件。

Daily verification matches public originals with sourced locations. New records require both a registered URL and its verified revision. Only the pending index is automated. Formal listing still requires the community vote, a rights check and publication approval. Regional points identify the place, never a surveyed model origin.

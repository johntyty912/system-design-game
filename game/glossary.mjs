const sources = {
  sre: 'https://sre.google/sre-book/service-level-objectives/',
  ttl: 'https://redis.io/docs/latest/commands/expire/',
  replicas: 'https://www.postgresql.org/docs/current/warm-standby.html',
  shards: 'https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/',
  redirects: 'https://www.rfc-editor.org/rfc/rfc9110.html#name-302-found',
};

// Keep the English term visible in both locales so players can match component labels.
export const terms = {
  slo: {
    en: ['SLO', 'A Service Level Objective is a measurable target for how a service should perform.',
      'The launch checks targets such as 99.9% successful requests and p95 at or below 200 ms.'],
    'zh-HK': ['SLO · 服務水平目標', 'SLO 係一個可以量度嘅服務表現目標。',
      '例如成功率至少 99.9%，或者 p95 延遲唔超過 200 ms。'],
    aliases: 'service level objective 服務級別目標 指標', source: sources.sre,
  },
  p95: {
    en: ['p95 latency', 'The time at or below which 95% of measured requests finish. The slowest few requests can take longer.',
      'The game calculates p95 from successful requests. Read it together with the success rate, since dropped requests do not enter the latency sample.'],
    'zh-HK': ['p95 latency · 第 95 百分位延遲', '有 95% 嘅量度樣本，用嘅時間等於或少過呢個數值。最慢嗰小部分可以更耐。',
      '遊戲只計成功請求嘅延遲。被丟棄嘅請求唔會入樣本，所以要同時睇成功率。'],
    aliases: 'p95 latency percentile tail 頂尾 尾部延遲', source: sources.sre,
  },
  throughput: {
    en: ['Throughput', 'How much work finishes per unit of time, such as 1,000 requests per second.',
      'If 3,200 req/s arrive and only 1,000 req/s finish, check which component is queuing or dropping requests.'],
    'zh-HK': ['Throughput · 完成速率', '一段時間內完成幾多工作，例如每秒完成 1,000 個請求。',
      '如果每秒有 3,200 個請求到達，但只完成 1,000 個，就睇吓邊個元件積壓或丟棄請求。'],
    aliases: 'rps req/s qps traffic demand 吞吐量 流量 處理量', source: sources.sre,
  },
  success: {
    en: ['Request success rate', 'The share of attempted requests that complete successfully.',
      'Rejected, failed, and timed-out requests count against the target. Partner import checks creates and redirects separately.'],
    'zh-HK': ['Request success rate · 請求成功率', '完成並成功嘅請求，佔所有曾經到達嘅請求有幾多。',
      '拒絕、失敗同逾時都會拉低成功率。合作夥伴匯入會分開計建立連結同轉址。'],
    aliases: 'availability error budget logical success 可用性 成功率', source: sources.sre,
  },
  queue: {
    en: ['Queue', 'Work waiting for a component to handle it. A queue can absorb a brief spike and adds waiting time.',
      'Each queue has a limit. Incoming work is rejected when the queue is full.'],
    'zh-HK': ['Queue · 佇列', '等緊元件處理嘅請求。佇列可以暫時接住尖峰，但請求要等耐啲。',
      '遊戲入面每個佇列都有上限。排滿之後再嚟嘅請求會被拒絕。'],
    aliases: 'backlog buffer 排隊 排隊隊列 積壓 緩衝',
  },
  bottleneck: {
    en: ['Bottleneck', 'The part of the system currently limiting overall throughput.',
      'Add app capacity and the bottleneck may move to the database. Watch where queues and drops appear after each change.'],
    'zh-HK': ['Bottleneck · 瓶頸', '而家限制整個系統完成速率嘅位置。',
      '加咗 App Server 容量之後，瓶頸可能移去資料庫。每次改完都睇吓積壓同丟棄請求轉咗去邊。'],
    aliases: 'saturation utilization overload 飽和 負荷 瓶頸 使用率',
  },
  timeout: {
    en: ['Timeout', 'A request reaches its deadline before it can finish.',
      'In the simulation, work that takes longer than 500 ms times out. The p95 target can be stricter than this deadline.'],
    'zh-HK': ['Timeout · 逾時', '請求喺期限內未完成。',
      '遊戲入面用時超過 500 ms 就會逾時。p95 目標可以比個期限更嚴。'],
    aliases: 'deadline timed out 超時 逾時 超限',
  },
  lb: {
    en: ['Load Balancer', 'A component that distributes incoming traffic among application servers.',
      'Wire Traffic to a load balancer, then wire the balancer to the apps that should share the work.'],
    'zh-HK': ['Load Balancer · 負載平衡器', '將到達嘅流量分配畀多部 App Server 嘅元件。',
      '先將使用者流量接到 Load Balancer，再接駁要一齊分擔流量嘅 App Server。'],
    aliases: 'lb load balancing routing 負載均衡 流量分配',
  },
  app: {
    en: ['App Server', 'The machine that runs the service logic and handles incoming requests.',
      'Each App Server has its own request limit. Apps can look up redirects in a cache and send new links to storage.'],
    'zh-HK': ['App Server · 應用伺服器', '執行服務邏輯同處理請求嘅伺服器。',
      '每部 App Server 都有處理上限；轉址可以先查 Cache，新連結要寫入儲存。'],
    aliases: 'application server service 應用伺服器 服務器',
  },
  db: {
    en: ['SQL Primary', 'The main database that accepts writes for its keyspace. Reads can also be served there.',
      'One primary has 1,000 operations/s shared between reads and writes in this game.'],
    'zh-HK': ['SQL Primary · 主資料庫', '接受某個資料範圍寫入嘅主資料庫，亦可以處理讀取。',
      '遊戲入面每個 Primary 嘅 1,000 operations/s 容量由讀取同寫入共用。'],
    aliases: 'db database primary master 主庫 主資料庫 數據庫 資料庫',
  },
  replica: {
    en: ['Read Replica', 'A copy of the primary database that can serve reads as it receives updates.',
      'Adding replicas frees some primary capacity by moving reads. It does not increase how many writes the primary can process.'],
    'zh-HK': ['Read Replica · 唯讀副本', '接收主資料庫更新、可以處理讀取嘅副本。',
      '加副本可以分走讀取，釋出一部分 Primary 容量。Primary 本身嘅寫入上限唔會增加。'],
    aliases: 'read replicas replication standby 副本 從庫', source: sources.replicas,
  },
  lag: {
    en: ['Replication lag', 'The delay between a write on the primary and that change being visible on a replica.',
      'A brand-new link may be missing on a replica. The Safe read policy keeps fresh lookups on the primary.'],
    'zh-HK': ['Replication lag · 複寫延遲', '由 Primary 寫入，到副本睇到嗰項更新，中間等幾耐。',
      '新連結可能仲未到副本。安全讀取設定會先將新連結嘅查詢送去 Primary。'],
    aliases: 'lag stale read freshness 複製延遲 同步延遲 過期讀取', source: sources.replicas,
  },
  cache: {
    en: ['Cache', 'A fast store for recently or frequently used data so repeat lookups can skip the original store.',
      'A warmed-up cache answers repeat redirects. Creates and fresh lookups bypass the cache in this simulation.'],
    'zh-HK': ['Cache · 快取', '保存近期或經常用到嘅資料，等重複查詢唔使返原本嘅資料庫。',
      '有咗資料嘅 Cache 可以直接處理重複轉址。遊戲入面新連結寫入同新鮮讀取會繞過 Cache。'],
    aliases: 'caching cache store 快取 緩存 缓存',
  },
  ttl: {
    en: ['TTL', 'Time to live. The duration a cached entry can be used before it expires.',
      'A short TTL can turn repeated redirects into database reads. Compare cache hits and primary queues after a TTL change.'],
    'zh-HK': ['TTL · 有效時間', '一項快取資料可以用幾耐，時間一到就過期。',
      'TTL 太短，重複轉址都可能要讀資料庫。改完可以比較 Cache 命中率同 Primary 佇列。'],
    aliases: 'time to live cache expiry expire expiration 有效期 到期 過期', source: sources.ttl,
  },
  hits: {
    en: ['Cache hit rate', 'The proportion of cache lookups for which the requested entry is already present and usable.',
      'A cache miss goes to storage. The chart uses cache lookups as its denominator, rather than all incoming traffic.'],
    'zh-HK': ['Cache hit rate · 快取命中率', '有幾多次 Cache 查詢，可以攞到已經存在而且仲有效嘅資料。',
      'Cache miss 會繼續查儲存。圖表用 Cache 查詢總數做分母。'],
    aliases: 'hit miss hit ratio cache hits cache misses 命中率 未命中',
  },
  shard: {
    en: ['Shard Router', 'A component that chooses which partition owns a record using its shard key.',
      'Each primary serves its own partition, so splitting records can distribute write load.'],
    'zh-HK': ['Shard Router · 分區路由器', '根據 Shard Key，決定記錄應該交畀邊個分區嘅元件。',
      '每個 Primary 負責自己嘅分區，將記錄分開就可以分擔寫入負荷。'],
    aliases: 'sharding shard router partition 分片 分庫 路由 分區', source: sources.shards,
  },
  shardKey: {
    en: ['Shard key', 'The field used to decide which partition owns a record or receives a request.',
      'Compare Short code with Campaign in the router. A key dominated by one campaign can concentrate load on one primary.'],
    'zh-HK': ['Shard key · 分區鍵', '用嚟揀記錄屬於邊個分區、請求應該去邊度嘅欄位。',
      '可以比較分區路由器嘅「短碼」同「推廣活動」。一個好熱門嘅活動可能將過多負荷集中喺同一個 Primary。'],
    aliases: 'partition key short code campaign key 分片鍵 分區鍵', source: sources.shards,
  },
  hotKey: {
    en: ['Hot key', 'A key that receives a disproportionately large share of the traffic.',
      'One partition can be overloaded even when the other primary has spare capacity. Inspect each primary’s queue.'],
    'zh-HK': ['Hot key · 熱門鍵', '一個收到特別多請求嘅 Key。',
      '其他 Primary 可能仲有剩餘容量，但其中一個分區已經過載。可以逐個睇佇列。'],
    aliases: 'hot partition hotspot skew 熱點 熱分區 偏斜 流量傾斜', source: sources.shards,
  },
  keyspace: {
    en: ['Keyspace', 'The set of keys that belongs to one logical store.',
      'In Partner import, all app servers must look up the same short-code keyspace, whether it uses one primary or a shared partition map.'],
    'zh-HK': ['Keyspace · 鍵空間', '屬於同一個邏輯資料庫嘅一組 Key。',
      '合作夥伴匯入要求所有 App Server 都查到同一批短碼，可以用同一個 Primary 或者共用同一套分區表。'],
    aliases: 'key space namespace partition map 短碼空間 資料範圍',
  },
  shortCode: {
    en: ['Short code', 'The compact identifier in a short link that resolves to the destination URL.',
      'Two apps starting the same local counter can generate the same code. Disjoint ID ranges keep their codes unique.'],
    'zh-HK': ['Short code · 短碼', '短網址入面用嚟查返目標網址嘅簡短識別碼。',
      '兩部 App 如果由同一個本機計數器起點開始，可能生成相同短碼。分配互不重疊嘅 ID 區間就可以避免碰撞。'],
    aliases: 'short link url id range collision 短鏈 短網址 ID區間 碰撞',
  },
  redirect: {
    en: ['Redirect', 'A response telling a client to visit a different URL. HTTP 302 describes a temporary redirect.',
      'GET /r/{code} looks up the destination. POST /links creates a mapping and needs a write.'],
    'zh-HK': ['Redirect · 轉址', '叫客戶端改去另一個網址嘅回應。HTTP 302 代表暫時轉址。',
      'GET /r/{code} 查目標網址；POST /links 建立短碼對應，需要寫入。'],
    aliases: 'http 302 轉向 重定向 讀取 建立連結 post get', source: sources.redirects,
  },
  warmup: {
    en: ['Warm-up', 'An initial period that lets a system settle before measurements are scored.',
      'The first eight seconds let caches populate. The report grades requests arriving between 8 and 30 seconds.'],
    'zh-HK': ['Warm-up · 預熱', '正式評測之前畀系統進入穩定狀態嘅一段時間。',
      '頭八秒讓 Cache 慢慢填入資料，報告評測第 8 至 30 秒到達嘅請求。'],
    aliases: 'warmup cache warming 預熱 暖機',
  },
  signedUpload: {
    en: ['Signed upload', 'A limited authorization for uploading a specific object.',
      'In Media freight, the API grants permission and the client sends the file to object storage. File bytes avoid the API bandwidth budget.'],
    'zh-HK': ['Signed upload · 簽署直傳', '只容許上載指定物件嘅授權。',
      '媒體貨運入面，API 批出授權，客戶端再將檔案送去物件儲存。檔案內容唔會佔用 API 頻寬。'],
    aliases: 'presigned object storage large blobs upload 上載 檔案 物件儲存 直傳',
    source: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html',
  },
  fileRevision: {
    en: ['File revision', 'An identifier for a particular published version of a file.',
      'Chunk relay checks whether your revision is still current before accepting a publish. If it changed, fetch the latest copy and resolve overlapping edits.'],
    'zh-HK': ['File revision · 檔案版本', '用來辨認一個已發佈檔案版本嘅識別碼。',
      '分塊接力會先檢查你個版本仲係咪最新。版本改咗就要攞返雲端副本，再處理重疊嘅編輯。'],
    aliases: 'revision conflict sync compare and set file chunk 版本 同步 衝突 分塊', source: 'https://docs.dropboxapi.com/dropbox-api/docs/file-access',
  },
  cap: {
    en: ['CAP theorem', 'During a network partition, a distributed read/write service cannot guarantee both linearizable consistency and availability.',
      'In Signal bridge, the isolated region can reject operations that require a majority, or serve locally and risk stale reads.'],
    'zh-HK': ['CAP theorem · CAP 定理', '網路分隔期間，分散式讀寫服務無法同時保證線性一致性同可用性。',
      '訊號橋入面，孤立嘅機房可以拒絕需要過半數副本嘅請求，亦可以用本區副本服務，但可能讀到舊值。'],
    aliases: 'cap network split partition quorum consistency availability 一致性 可用性 網路分隔 多數派',
    source: 'https://www.comp.nus.edu.sg/~gilbert/pubs/BrewersConjecture-SigAct.pdf',
  },
  acknowledgement: {
    en: ['Acknowledgement', 'A signal that tells a queue it can remove a delivery.',
      'In Job rescue, an unacknowledged delivery goes back on the belt after a worker faults. A completed job ID lets a worker skip a duplicate effect.'],
    'zh-HK': ['Acknowledgement · 確認', '通知佇列可以移除一筆已派送任務嘅訊號。',
      '任務救援入面，工位停機會令未確認嘅任務重新排隊。記住已完成嘅 ID 就可以略過重複操作。'],
    aliases: 'ack job redelivery retry queue idempotency 任務 重試 冪等 工位', source: 'https://www.rabbitmq.com/docs/confirms',
  },
  consistentHashing: {
    en: ['Consistent hashing', 'A placement scheme that limits which keys move as servers join or leave.',
      'On the cache carousel, each key goes to the next cache clockwise. Adding a cache takes over one neighbouring range.'],
    'zh-HK': ['Consistent hashing · 一致性雜湊', '伺服器加入或者離開時，盡量減少要重新分配嘅 key。',
      '快取轉盤將每個 key 送去順時針遇到嘅第一部快取。加機只會接手相鄰嘅一段範圍。'],
    aliases: 'hash ring modulo hash cache 一致性 哈希 環 取餘數', source: 'https://people.csail.mit.edu/karger/Papers/web.pdf',
  },
  databaseIndex: {
    en: ['Database index', 'An auxiliary structure that helps the database find rows matching a query.',
      'In Index sprint, an order index uses fewer probes for order lookups. Inserts also update the index and its entries take space.'],
    'zh-HK': ['Database index · 資料庫索引', '用嚟幫資料庫搵符合查詢條件嘅資料行嘅結構。',
      '索引衝刺用訂單索引可以減少探測。新增行時要更新索引，索引項目亦佔空間。'],
    aliases: 'index search lookup probes 資料庫 索引 搜尋 探測', source: 'https://www.postgresql.org/docs/17/indexes-intro.html',
  },
  tokenBucket: {
    en: ['Token bucket', 'A rate limiter that adds credits over time up to a fixed depth. A request spends one credit in Traffic gate.',
      'Unused credits can cover a burst. Separate buckets keep one client’s surge from spending another client’s credits.'],
    'zh-HK': ['Token bucket · 權杖桶', '一種限流方法，會定時補充 tokens，最多儲到指定容量。喺流量閘口，每個請求用一個 token。',
      '剩低嘅 tokens 可以應付短暫高峰。分開 bucket 就唔會畀一個客戶用晒其他客戶嘅配額。'],
    aliases: 'rate limiter quota throttle burst 限流 令牌桶 配額', source: 'https://www.rfc-editor.org/rfc/rfc3290.html#appendix-A',
  },
  retention: {
    en: ['Retention period', 'The time a record remains accessible before it can be removed.',
      'Archive shelf adds 500,000 records a day at 2,000 bytes each. Keeping 90 days requires 90 GB across the primary disks, with enough room on each shard.'],
    'zh-HK': ['Retention period · 保留期', '紀錄需要保留幾耐，之後先可以移除。',
      '封存倉每日新增 50 萬筆，每筆 2,000 bytes，保留 90 日就需要 90 GB。每個 shard 都要有足夠空間放分配到嘅紀錄。'],
    aliases: 'disk storage gB capacity sizing 磁碟 硬碟 儲存 容量 估算',
  },
  batch: {
    en: ['Write batching', 'Grouping several writes so they can share overhead.',
      'In Batch window, a grouped primary handles up to three creates in one capacity unit. The simulation adds 65 ms to each grouped create.'],
    'zh-HK': ['Write batching · 批次寫入', '將多個寫入合埋一組，分攤處理開支。',
      '喺批次寫入關卡，primary 每個容量單位最多處理三個建立請求。模擬會為批次內每個請求加 65 ms。'],
    aliases: 'batching grouped commit throughput 批次 提交 合併 寫入',
  },
  seed: {
    en: ['Seed', 'A starting value that makes the simulated traffic sequence repeatable.',
      'Test before and after a change on the same seed to compare the architecture under the same demand.'],
    'zh-HK': ['Seed · 隨機種子', '令模擬流量可以重現嘅起始值。',
      '用同一個 Seed 比較改動前後，就可以喺同一組需求下評估架構差異。'],
    aliases: 'random seed reproducibility 種子 重現',
  },
  firstToken: {
    en: ['Time to first token (TTFT)', 'How long a caller waits before receiving the first part of a streamed reply.',
      'In Model lab, waiting in the queue and reading the prompt both count toward TTFT.'],
    'zh-HK': ['TTFT · 首個 token 等候時間', '由發出請求到收到串流回覆第一部分嘅時間。',
      '喺模型實驗室，排隊同處理提示詞嘅時間都計入 TTFT。'],
    aliases: 'first token inference prefill 首字延遲 首字 推理 預填',
    source: 'https://docs.vllm.ai/en/stable/benchmarking/cli/',
  },
  vectorRecall: {
    en: ['Recall', 'The share of true matches returned by a search.',
      'If an exact search finds A, B and C, results A, C and D have recall of 2/3.'],
    'zh-HK': ['Recall · 召回率', '搜尋結果搵返幾多真正配對。',
      '精確搜尋得出 A、B、C。如果你搵到 A、C、D，召回率就係三分之二。'],
    aliases: 'top-k nearest neighbors vector probes 向量 近鄰 召回',
    source: 'https://github.com/facebookresearch/faiss/wiki/FAQ',
  },
  idempotency: {
    en: ['Idempotency', 'Repeating an operation has the same intended effect as performing it once.',
      'Order recovery uses a stable operation key so replaying a checkout step won’t repeat the charge.'],
    'zh-HK': ['Idempotency · 冪等性', '同一個操作重做幾次，效果同做一次一樣。',
      '訂單救援用固定操作鍵，等重播結帳步驟時只扣一次錢。'],
    aliases: 'idempotent operation key deduplicate retry 冪等 去重 重試',
  },
  watermark: {
    en: ['Watermark', 'A stream’s estimate that most events up to a given event time have arrived.',
      'In Stream clock, a later watermark can catch more late events before the window closes.'],
    'zh-HK': ['Watermark · 水位線', '估計某個事件時間之前嘅資料大部分已經到達。',
      '喺串流時鐘，推遲推進水位線，截數前就可以接收多啲遲到事件。'],
    aliases: 'stream event time late arrival window 水位 遲到 串流 事件時間',
    source: 'https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/debugging/debugging_event_time/',
  },
  fencing: {
    en: ['Fencing token', 'A rising ownership number that a resource can use to reject an old owner’s request.',
      'After Ledger hall hands over ownership to token 2, the resource rejects a late write carrying token 1.'],
    'zh-HK': ['Fencing token · 遞增令牌', '資源用一路遞增嘅擁有權編號去擋住舊持有人嘅請求。',
      '交易結算所交接到令牌 2 後，資源會拒絕帶住令牌 1 嘅遲到寫入。'],
    aliases: 'lease owner token 租約 令牌 拒絕過期寫入',
  },
};

export function localizedTerm(id, locale) {
  const definition = terms[id];
  const [title, meaning, example] = definition[locale] ?? definition.en;
  return { title, meaning, example, source: definition.source };
}

const normalize = (query) => query.normalize('NFKC').toLowerCase().trim();

export function searchTerms(query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return Object.entries(terms).filter(([, entry]) => {
    const searchable = normalize([entry.en[0], entry['zh-HK'][0], entry.aliases].join(' '));
    return words.every((word) => searchable.includes(word));
  }).map(([id]) => id);
}

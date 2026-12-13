---
title: ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल
slug: ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
category: concurrency
kind: pattern
summary: लेन-देनों को बिना locks के आगे बढ़ने दें, फिर commit के समय जाँचें कि उनका पढ़ा कुछ भी नहीं बदला, और टकराने वालों को फिर से प्रयास या अस्वीकार करें।
aliases:
  - आशावादी समवर्तिता नियंत्रण
  - ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल
  - ओसीसी
  - आशावादी लॉकिंग
  - आशावादी समवर्तिता
  - Optimistic Concurrency Control
  - OCC
  - Optimistic locking
  - Optimistic concurrency
tags:
  - concurrency
  - transactions
  - databases
  - versioning
related:
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी
  - वर्ज़न्ड-वैल्यू
  - कंडीशनल-रिक्वेस्ट
  - रीट्राई
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - यूनिट-ऑफ़-वर्क
---
# ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल

## सारांश

आशावादी समवर्तिता नियंत्रण (OCC) मानता है कि टकराव दुर्लभ हैं और काम चलते समय कुछ भी lock नहीं करता। हर लेन-देन जो चाहिए वह पढ़ता है, अपने बदलावों की निजी रूप से गणना करता है, और commit पर जाँचता है कि उसका पढ़ा डेटा अभी भी वही version है जो उसने देखा। अगर है, तो बदलाव लिखे जाते हैं; अगर नहीं, तो लेन-देन रद्द होता है और या तो फिर से प्रयास किया जाता है या एक टकराव के रूप में रिपोर्ट किया जाता है।

## अन्य नाम

ओसीसी (OCC), आशावादी लॉकिंग (optimistic locking; भले ही कोई lock नहीं रखा जाता), और आशावादी समवर्तिता (optimistic concurrency)। HTTP APIs में वही विचार entity tags (ETags) के साथ सशर्त requests के रूप में दिखता है।

## उद्देश्य

टकरावों को पहले से रोकने के बजाय commit के समय पहचानकर, पाठकों और लेखकों को एक-दूसरे की प्रतीक्षा कराए बिना खोए अपडेट और असंगत writes रोकें।

## समस्या

एक inventory सर्विस प्रति product एक पंक्ति रखती है: हाथ में इकाइयाँ, आरक्षित इकाइयाँ, इत्यादि। अंतिम तीन keyboards के लिए दो checkout requests कुछ milliseconds के अंतर पर आते हैं। हर एक पंक्ति पढ़ता है, तीन उपलब्ध देखता है, दो आरक्षित करता है, और वापस `reserved = 2` लिखता है। दोनों सफल होते हैं। गोदाम ने अब चार इकाइयों का वादा किया है और shelf पर तीन हैं। यह एक [lost update](https://en.wikipedia.org/wiki/Lost_update) है: दूसरे write ने चुपचाप पहले को अधिलेखित कर दिया, उस डेटा के आधार पर जो पहले से बासी था।

स्पष्ट सुधार एक lock है: `SELECT ... FOR UPDATE`, या read-modify-write के चारों ओर एक mutex। यह काम करता है, लेकिन एक लोकप्रिय product के लिए हर checkout अब दूसरों के पीछे कतार में लगता है, lock प्रतीक्षा समय tail latency में दिखता है, और एक lock पकड़े मरने वाला request एक timeout तक सबको रोकता है। अधिकांश समय, दो checkouts अलग products छूते हैं, इसलिए वह सारी प्रतीक्षा कुछ नहीं ख़रीदती।

वही समस्या लोगों के साथ दिखती है। एक support agent एक ग्राहक का पता form खोलता है, कॉफ़ी के लिए जाता है, और बीस मिनट बाद save करता है, उस बीच ग्राहक द्वारा किए एक सुधार को अधिलेखित करते हुए। आप बीस मिनट तक एक डेटाबेस lock नहीं रख सकते।

## संदर्भ और प्रभावी कारक

- **टकराव असामान्य हैं।** अधिकांश समवर्ती लेन-देन अलग records छूते हैं।
- **प्रतीक्षा महँगी है।** locks latency जोड़ते हैं, throughput घटाते हैं, और [deadlock](https://en.wikipedia.org/wiki/Deadlock) और अटके locks का जोखिम रखते हैं।
- **खोए अपडेट अस्वीकार्य हैं।** चुपचाप अधिलेखन inventory, शेष, और दस्तावेज़ों को दूषित करते हैं।
- **कुछ काम लंबी अवधियों तक फैला है।** उपयोगकर्ता संपादन और बहु-request workflows locks नहीं रख सकते।
- **पुनः काम वहन योग्य होना चाहिए।** एक रद्द लेन-देन अपने reads और गणना फिर से करता है, जो ठीक है अगर वह सस्ता और दुष्प्रभावों से मुक्त हो।
- **कॉलरों को एक स्पष्ट संकेत चाहिए।** एक टकराव को दूसरी त्रुटियों से अलग पहचानने योग्य होना चाहिए ताकि उसे फिर से प्रयास किया जा सके या एक उपयोगकर्ता को दिखाया जा सके।

## समाधान

एच. टी. कुंग और जॉन टी. रॉबिन्सन ने 1981 में योजना को तीन चरणों के रूप में वर्णित किया:

1. **Read चरण।** लेन-देन डेटा पढ़ता है, हर item का version नोट करते हुए, और अपने writes की निजी रूप से गणना करता है।
2. **सत्यापन चरण।** commit पर, सिस्टम जाँचता है कि क्या लेन-देन द्वारा पढ़ा कोई item read के बाद commit हुए एक लेन-देन द्वारा बदला गया है।
3. **Write चरण।** अगर सत्यापन पास होता है, तो निजी writes दृश्यमान होते हैं। अगर नहीं, तो लेन-देन रद्द होता है।

application कोड में, सबसे सामान्य रूप एक सशर्त write के साथ संयोजित एक **version column** है। हर पंक्ति एक version संख्या (या एक timestamp, hash, या ETag) रखती है। अपडेट कहता है “ये मान सेट करें, और version बढ़ाएँ, केवल जहाँ version अभी भी वही है जो मैंने पढ़ा”। डेटाबेस सत्यापन और write को एक परमाणु statement के रूप में करता है। अगर शून्य पंक्तियाँ प्रभावित हुईं, तो कोई और पहले वहाँ पहुँच गया।

प्रतिभागी हैं:

- **Versioned record**: डेटा और एक version जो हर write पर बदलता है।
- **लेन-देन**: records पढ़ता है और उनके versions याद रखता है।
- **सत्यापक**: सशर्त write, compare-and-swap ऑपरेशन, या commit-समय जाँच।
- **टकराव handler**: पूरे read-compute-write चक्र को फिर से प्रयास करता है, merge करता है, या कॉलर को टकराव की रिपोर्ट करता है।

पुनः प्रयास एक ताज़ा read से शुरू होना चाहिए। उन्हीं बासी मानों के साथ केवल write को फिर से प्रयास करना बस फिर से विफल होगा, या इससे बुरा, आपके छोड़े एक version जाँच के विरुद्ध सफल होगा।

OCC कई catalog प्रविष्टियों के बगल में बैठता है। [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) मार्टिन फ़ाउलर के catalog से enterprise application version है, जो कई requests और एक उपयोगकर्ता के सोचने के समय तक फैले व्यावसायिक लेन-देनों पर केंद्रित है। [सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी](../सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी/) OCC को in-memory चरों पर लागू करती है। एक [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) `If-Match` के साथ HTTP के पार version जाँच ले जाता है। [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) विपरीत रणनीति है: पहले lock करें, ताकि टकराव न हो सकें।

## संरचना

```mermaid
sequenceDiagram
    participant A as Checkout A
    participant B as Checkout B
    participant DB as Inventory table
    A->>DB: read KB-101 (reserved 0, version 7)
    B->>DB: read KB-101 (reserved 0, version 7)
    A->>DB: update reserved = 2 where version = 7
    DB-->>A: 1 row updated (now version 8)
    B->>DB: update reserved = 2 where version = 7
    DB-->>B: 0 rows updated (conflict)
    B->>DB: re-read KB-101 (reserved 2, version 8)
    B-->>B: only 1 available, reject or reserve less
```

दोनों checkouts version 7 पढ़ते हैं और एक-दूसरे को रोके बिना आगे बढ़ते हैं। A पहले commit करता है और version 8 बनता है। B का सशर्त अपडेट किसी पंक्ति से मेल नहीं खाता, इसलिए B जानता है कि उसका दृश्य बासी था। वह फिर से पढ़ता है, वर्तमान स्थिति के विरुद्ध अपना व्यावसायिक नियम फिर से लागू करता है, और इस बार सही ढंग से पता लगाता है कि पर्याप्त stock नहीं है।

## उदाहरण

नीचे का repository एक version column और एक सशर्त `UPDATE` उपयोग करता है। `Db` इंटरफ़ेस सामान्य PostgreSQL clients के आकार से मेल खाता है, जहाँ `rowCount` बताता है कि कितनी पंक्तियाँ बदलीं।

```typescript
interface QueryResult<Row> { rows: Row[]; rowCount: number | null }
interface Db { query<Row = unknown>(sql: string, params: unknown[]): Promise<QueryResult<Row>> }

export class ConcurrencyConflictError extends Error {
  constructor(public readonly entity: string, public readonly id: string, public readonly expectedVersion: number) {
    super(`${entity} ${id} changed since version ${expectedVersion}`);
    this.name = "ConcurrencyConflictError";
  }
}

export interface InventoryItem { sku: string; onHand: number; reserved: number; version: number }

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  async get(sku: string): Promise<InventoryItem> {
    const { rows } = await this.db.query<InventoryItem>(
      `SELECT sku, on_hand AS "onHand", reserved, version FROM inventory WHERE sku = $1`,
      [sku],
    );
    const item = rows[0];
    if (!item) throw new Error(`unknown sku ${sku}`);
    return item;
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const result = await this.db.query(
      `UPDATE inventory
          SET on_hand = $2, reserved = $3, version = version + 1
        WHERE sku = $1 AND version = $4`,
      [item.sku, item.onHand, item.reserved, item.version],
    );
    if (result.rowCount !== 1) throw new ConcurrencyConflictError("inventory", item.sku, item.version);
    return { ...item, version: item.version + 1 };
  }
}
```

एक छोटा सहायक टकराव पर पूरे read-validate-write चक्र को फिर से चलाता है, सीमित exponential backoff और पूर्ण jitter के साथ ताकि टकराने वाले requests फिर से टकराने के बजाय फैल जाएँ।

```typescript
export async function withOptimisticRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 5, baseDelayMs = 10, maxDelayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof ConcurrencyConflictError) || attempt >= maxAttempts) throw error;
      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
    }
  }
}

export class InsufficientStockError extends Error {}

export function reserveStock(repo: InventoryRepository, sku: string, quantity: number): Promise<InventoryItem> {
  return withOptimisticRetry(async () => {
    const item = await repo.get(sku); // read phase: always fresh on each attempt
    const available = item.onHand - item.reserved;
    if (available < quantity) throw new InsufficientStockError(`${sku}: ${available} available`);
    return repo.save({ ...item, reserved: item.reserved + quantity }); // validate and write
  });
}
```

स्वचालित पुनः प्रयास तब सही है जब एक मशीन बदलाव की सुरक्षित रूप से फिर से गणना कर सके। जब एक व्यक्ति ने बदलाव किया, तो पुनः प्रयास उनके निर्णय को त्याग देगा, इसलिए टकराव इसके बजाय उनके पास वापस जाता है। यह handler version को एक ETag के रूप में उजागर करता है और अपडेट पर `If-Match` माँगता है, बेमेल पर `412 Precondition Failed` लौटाते हुए।

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }

export function createAddressHandler(db: Db) {
  return async function updateCustomerAddress(request: Request, customerId: string): Promise<Response> {
    const ifMatch = request.headers.get("if-match");
    const expected = ifMatch?.match(/^"v(\d+)"$/)?.[1];
    if (expected === undefined) return new Response("If-Match header required", { status: 428 });

    const address = (await request.json()) as Address;
    const result = await db.query<{ version: number }>(
      `UPDATE customers SET address = $2, version = version + 1
        WHERE id = $1 AND version = $3 RETURNING version`,
      [customerId, JSON.stringify(address), Number(expected)],
    );
    const updated = result.rows[0];
    if (!updated) {
      return new Response("Customer changed since you loaded it; reload and reapply", { status: 412 });
    }
    return new Response(null, { status: 204, headers: { etag: `"v${updated.version}"` } });
  };
}
```

एक production handler “ऐसा कोई ग्राहक नहीं” (404) को “version बेमेल” (412) से भी अलग करेगा, उदाहरण के लिए जब कोई पंक्ति न लौटे तो अस्तित्व जाँचकर।

## कब उपयोग करें

- लेन-देनों की संख्या के सापेक्ष टकराव दुर्लभ हैं, जैसे अधिकांश व्यावसायिक records, उपयोगकर्ता profiles, दस्तावेज़, और कॉन्फ़िगरेशन।
- काम उपयोगकर्ता के सोचने के समय या कई requests तक फैला है, जहाँ locks रखना असंभव है।
- आप चाहते हैं कि पाठक कभी न रुकें, और लेखक केवल डेटाबेस के परमाणु सशर्त write में थोड़ी देर रुकें।
- भंडार एक सशर्त लेखन या तुलना-और-अदला-बदली (compare-and-swap) देता है, जैसे: SQL `WHERE version = ?`, DynamoDB condition expressions, etcd और ZooKeeper versions, HTTP `If-Match`।
- एक पुनः चलाना सस्ता है और उसके कोई बाहरी दुष्प्रभाव नहीं।

## कब उपयोग न करें

- कुछ records अत्यधिक गर्म हैं, जैसे एक वैश्विक counter या एक बिक चुके concert की अंतिम seat। भारी विवाद के तहत अधिकांश प्रयास विफल होते हैं और पुनः प्रयास क्षमता बर्बाद करते हैं; इसके बजाय pessimistic locking, एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/), या एक परमाणु वृद्धि उपयोग करें।
- लेन-देन के commit बिंदु से पहले ऐसे दुष्प्रभाव हैं जिन्हें आप फिर से नहीं कर सकते, जैसे एक card से शुल्क लेना या एक email भेजना। उन्हें commit के बाद या एक outbox में ले जाएँ।
- लंबे लेन-देन कई items पढ़ते हैं। कम से कम एक के बदलने की संभावना read set के साथ बढ़ती है, इसलिए लंबे लेन-देन भूखे रहते हैं।
- उपयोगकर्ताओं को गारंटी चाहिए कि उनका काम, एक बार शुरू होने पर, save होगा। pessimistic locking उन्हें दूसरों को प्रतीक्षा कराने की क़ीमत पर वह वादा देती है।
- डेटाबेस पहले से आपको ज़रूरी गारंटी देता है, उदाहरण के लिए एक अकेला परमाणु `UPDATE ... SET reserved = reserved + 2 WHERE on_hand - reserved >= 2`। वह एक version जाँच के साथ read-modify-write से सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| काम के दौरान कोई locks नहीं रखे जाते, इसलिए कोई lock प्रतीक्षा या deadlocks नहीं | टकराने वाले लेन-देन रद्द होते हैं और अपना काम फिर से करते हैं |
| टकराव दुर्लभ होने पर उच्च throughput | उच्च विवाद के तहत throughput ढह जाता है |
| requests और उपयोगकर्ता के सोचने के समय के पार काम करता है | हर लेखक को version जाँच का सम्मान करना होगा, वरना यह अर्थहीन है |
| एक version column के साथ लागू करना सरल | टकराव संभालने होंगे: पुनः प्रयास, merge, या उपयोगकर्ता को दिखाना |
| HTTP ETags और सशर्त writes पर साफ़ मैप होता है | लंबे या बड़े लेन-देन भूखे रह सकते हैं |

केंद्रीय तनाव प्रतीक्षा और फिर से करने के बीच है। pessimistic locking एक टकराव की स्थिति में सबको प्रतीक्षा कराती है; आशावादी नियंत्रण सबको आगे बढ़ने देता है और हारने वालों से उनका काम फिर से करवाता है। कौन सस्ता है यह लगभग पूरी तरह टकराव दर और फिर से करने की लागत पर निर्भर करता है। प्रति entity प्रकार टकराव दरें मापें: आशावादी आमतौर पर साधारण records की लंबी पूँछ के लिए सही है, और मुट्ठी भर वास्तव में गर्म records एक अलग डिज़ाइन के योग्य हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जब हो सके, timestamp नहीं, version।** एक एकदिष्ट रूप से बढ़ता integer असंदिग्ध है। timestamps घड़ी resolution के भीतर टकरा सकते हैं और servers के बीच खिसक सकते हैं।
- **हर write पथ को जाँचना होगा।** एक admin script जो version predicate के बिना पंक्तियाँ अपडेट करती है खोए अपडेट फिर से लाती है। कई object-relational mappers (Hibernate का `@Version`, Entity Framework concurrency tokens) जाँच स्वचालित रूप से जोड़ते हैं।
- **पुनः प्रयास पर फिर से पढ़ें और फिर से तय करें।** व्यावसायिक नियम का ताज़ा स्थिति के विरुद्ध फिर से मूल्यांकन होना चाहिए, जैसा `reserveStock` करता है।
- **पुनः प्रयास सीमित करें और jitter जोड़ें।** पुनः प्रयास लूप को [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के साथ जोड़ें और कुछ प्रयासों के बाद एक स्पष्ट त्रुटि के साथ हार मानें।
- **जब मायने रखे तो पूरे read set को मान्य करें।** आपके लिखे पंक्ति पर एक version जाँच आपके पढ़े दूसरी पंक्तियों पर आधारित निर्णयों की रक्षा नहीं करती। उन versions को जाँच में शामिल करें, या डेटाबेस का serializable isolation उपयोग करें।
- **अपना isolation स्तर जानें।** कई डेटाबेस [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) और [snapshot isolation](https://en.wikipedia.org/wiki/Snapshot_isolation) लागू करते हैं, जो स्वयं आशावादी हैं। PostgreSQL का serializable स्तर टकराने वाले लेन-देनों को एक serialization failure के साथ रद्द करता है जिसे आपको फिर से प्रयास करना होगा।
- **टकरावों को अवलोकनीय बनाएँ।** प्रति entity टकराव त्रुटियाँ गिनें; एक बढ़ती दर आपका संकेत है कि एक record गर्म हो गया है।

## ज्ञात उपयोग

- हाइबरनेट और Jakarta Persistence API एक `@Version` attribute के ज़रिए आशावादी locking का समर्थन करते हैं।
- एंटिटी फ़्रेमवर्क Core concurrency tokens और row versions का समर्थन करता है।
- अमेज़न DynamoDB सशर्त writes का समर्थन करता है, और उसका Java object mapper एक version attribute के साथ आशावादी locking देता है।
- एज़्योर Cosmos DB आशावादी समवर्तिता के लिए `If-Match` के साथ ETags उपयोग करता है।
- कुबेरनेटीज़ उन अपडेटों को अस्वीकार करता है जिनका `resourceVersion` बासी है, और etcd revisions पर compare-and-swap लेन-देन देता है।
- एचटीटीपी सशर्त requests `ETag` और `If-Match` के साथ, RFC 9110 में परिभाषित, REST APIs में खोए अपडेट रोकते हैं।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): कई सिस्टम लेन-देनों और उपयोगकर्ता के सोचने के समय तक फैले व्यावसायिक लेन-देनों पर लागू वही विचार।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): विपरीत रणनीति, काम शुरू होने से पहले lock करके टकराव रोकती है।
- [सॉफ़्टवेयर ट्रांज़ैक्शनल मेमोरी](../सॉफ़्टवेयर-ट्रांज़ैक्शनल-मेमोरी/): संयोजन योग्य लेन-देनों के साथ in-memory चरों के लिए OCC।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): मानों के साथ versions संग्रहीत करता है, जिसे OCC अपनी जाँच के लिए उपयोग करता है।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): ETags के साथ HTTP पर version जाँच ले जाता है।
- [रीट्राई](../रीट्राई/): एक टकराव की सामान्य प्रतिक्रिया, पूरे read-validate-write चक्र को फिर से चलाना।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): फिर से प्रयास किए लेन-देनों को फिर से टकराने से रोकता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): बदले objects को ट्रैक करता है और commit करते समय हर एक पर version जाँच लागू कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- H. T. Kung और John T. Robinson, “On Optimistic Methods for Concurrency Control”, *ACM Transactions on Database Systems*, 6(2), 1981। <https://doi.org/10.1145/319566.319567>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Optimistic Offline Lock” (David Rice के साथ)। <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 7 खोए अपडेट, compare-and-set, और snapshot isolation को शामिल करता है।
- Philip A. Bernstein, Vassos Hadzilacos, और Nathan Goodman, *Concurrency Control and Recovery in Database Systems*, Addison-Wesley, 1987।
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, 2022, खंड 13, “Conditional Requests”। <https://www.rfc-editor.org/rfc/rfc9110>
- Microsoft, “Database transactions and optimistic concurrency control”, Azure Cosmos DB दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/database-transactions-optimistic-concurrency>
- Amazon Web Services, “DynamoDB and optimistic locking with version number”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.OptimisticLocking.html>
- Wikipedia, “Optimistic concurrency control”। <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>

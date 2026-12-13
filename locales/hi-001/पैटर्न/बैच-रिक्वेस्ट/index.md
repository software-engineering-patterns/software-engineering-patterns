---
title: बैच रिक्वेस्ट
slug: बैच-रिक्वेस्ट
category: api-design
kind: pattern
summary: एक client को एक API कॉल में एक ही प्रकार के कई operations भेजने दें और प्रति operation एक परिणाम वापस पाने दें।
aliases:
  - बैच रिक्वेस्ट
  - बैच अनुरोध
  - बैच ऑपरेशन
  - थोक अनुरोध
  - अनुरोध बंडल
  - Batch Request
  - Batch Operation
  - Bulk Request
  - Request Bundle
tags:
  - http
  - rest
  - performance
  - latency
related:
  - रिक्वेस्ट-बैच
  - गेटवे-एग्रीगेशन
  - चैटी-i-o
  - आइडेम्पोटेंसी-की
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - प्रॉब्लम-डिटेल्स
  - रेट-लिमिटिंग
---
# बैच रिक्वेस्ट

## सारांश

एक batch request एक client को एक API से एक ही प्रकार के कई operations करने देता है, जैसे 50 orders fetch करना या 200 stock स्तर समायोजित करना, एक अकेली कॉल में। server items को संसाधित करता है, या तो सब-या-कुछ-नहीं या स्वतंत्र रूप से, और एक पूर्वानुमेय क्रम में प्रति item एक परिणाम लौटाता है। आप एक सरल प्रति-संसाधन-एक-कॉल interface का व्यापार कहीं कम round trips और आंशिक सफलता के लिए एक स्पष्ट अनुबंध के लिए करते हैं।

## अन्य नाम

बैच ऑपरेशन (Batch Operation), थोक अनुरोध (Bulk Request), और अनुरोध बंडल (Request Bundle, *Patterns for API Design* में Zimmermann और सहयोगियों द्वारा उपयोग किया नाम)। Google के API Improvement Proposals व्यक्तिगत methods को `BatchGet`, `BatchCreate`, `BatchUpdate`, और `BatchDelete` कहते हैं।

## उद्देश्य

कई संसाधनों पर कार्य करने के लिए एक client को ज़रूरी network round trips की संख्या घटाएँ, जबकि प्रति-item परिणामों को स्पष्ट और विफलता के semantics (परमाणु या आंशिक) को एक दुर्घटना के बजाय अनुबंध का हिस्सा रखें।

## समस्या

एक गोदाम प्रबंधन app हर cycle count के बाद एक inventory API के साथ stock गिनतियाँ sync करता है। एक सामान्य गिनती 300 SKUs (stock keeping units) को छूती है। API `PATCH /v1/stock-levels/{sku}` देता है, इसलिए app 300 कॉलें करता है। 150 ms की [round-trip delay](https://en.wikipedia.org/wiki/Round-trip_delay) वाले एक mobile connection पर, मुट्ठी भर समानांतर connections के साथ भी sync में कई सेकंड लगते हैं, battery जलती है, और आधे रास्ते में API की प्रति-client दर सीमा ट्रिप होती है। जब यह बीच में विफल होता है, कोई नहीं जानता कि कौन से समायोजन उतरे: app के पास 180 सफलताएँ, 3 सत्यापन त्रुटियाँ, और 117 अनुरोध हैं जो कभी device से नहीं निकले।

server पक्ष भी पीड़ित है। हर कॉल authentication, routing, logging, और एक डेटाबेस transaction के लिए भुगतान करती है। तीन सौ छोटे transactions 300 पंक्तियों को छूने वाले एक transaction से कहीं अधिक महँगे हैं।

यह API सीमा पर [चैटी I/O](../चैटी-i-o/) है। सुधार है client को एक संदेश में “ये सब करें” कहने देना, और सटीक रूप से परिभाषित करना कि जब उनमें से कुछ नहीं किए जा सकते तो क्या वापस आता है।

## संदर्भ और प्रभावी कारक

- **latency छोटी कॉलों पर हावी है।** छोटे payloads के लिए, round trip काम से कहीं अधिक महँगा है। कम कॉलों का मतलब तेज़ clients।
- **प्रति-अनुरोध overhead वास्तविक है।** authentication, नए connections पर TLS (Transport Layer Security) handshakes, logging, और quota जाँचें प्रति कॉल एक बार चुकाई जाती हैं।
- **clients को जानना है कि हर item के साथ क्या हुआ।** 300 के एक batch के लिए एक अकेला “500 Internal Server Error” बेकार है।
- **परमाणुता कभी आवश्यक और कभी हानिकारक है।** एक bank transfer के दोनों पैरों को एक साथ सफल होना चाहिए; 300 स्वतंत्र stock समायोजनों को शायद इसलिए एक साथ विफल नहीं होना चाहिए क्योंकि एक SKU अज्ञात है।
- **असीमित batches ख़तरनाक हैं।** एक million items का एक batch एक denial-of-service वाहक, एक अनुरोध timeout, और एक memory उछाल बन जाता है।
- **retries सुरक्षित होने चाहिए।** एक batch पर time out होने वाला client नहीं जानता कि कौन से items लागू हुए।
- **HTTP semantics धुंधले होते हैं।** एक status code 300 परिणामों का वर्णन नहीं कर सकता, और caches एक `POST` batch को उस तरह cache नहीं कर सकते जैसे वे व्यक्तिगत `GET` responses को करते हैं।

## समाधान

हर उस operation के लिए एक समर्पित batch method जोड़ें जिसे clients वास्तव में थोक में करते हैं। अनुरोध उप-अनुरोधों का एक array वहन करता है; response उसी क्रम में परिणामों का एक array वहन करता है। अनुबंध में तीन निर्णय स्पष्ट करें:

1. **परमाणुता।** या तो पूरा batch एक [atomic](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) इकाई है (सभी items सफल होते हैं या कोई लागू नहीं होता), या items स्वतंत्र हैं और response हर परिणाम रिपोर्ट करता है। Google का AIP-231 batch get methods को परमाणु होने की माँग करता है, और AIP-233 synchronous batch create को परमाणु होने की माँग करता है, आंशिक सफलता केवल उन asynchronous batches के लिए अनुमत करते हुए जो स्पष्ट रूप से opt in करते हैं। दूसरे APIs, जैसे Elasticsearch का bulk API, डिज़ाइन से गैर-परमाणु हैं। प्रति method एक व्यवहार चुनें, या एक flag दें, और इसे दस्तावेज़ित करें।
2. **सीमाएँ।** items की संख्या (उदाहरण के लिए, 100 या 1,000) और payload आकार सीमित करें। बड़े batches को एक `400` या `413` से अस्वीकार करें और client को सीमा बताएँ।
3. **परिणाम आकार।** परमाणु batches के लिए, या तो सभी परिणाम या एक अकेली त्रुटि लौटाएँ। गैर-परमाणु batches के लिए, प्रति item एक प्रविष्टि के साथ एक `200` (या अगर आप WebDAV परंपराएँ अपनाते हैं तो `207 Multi-Status`) लौटाएँ जिसमें या तो परिणाम या एक त्रुटि हो, आदर्श रूप से [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/) प्रारूप में।

प्रतिभागी हैं:

- **Client**: operations इकट्ठा करता है और उन्हें सीमा से बड़े नहीं batches में बाँटता है।
- **Batch endpoint**: envelope (आकार, duplicates, authorization) सत्यापित करता है, फिर items भेजता है।
- **Item processor**: वही domain तर्क जो single-item endpoint उपयोग करता है, ताकि दोनों अलग न भटक सकें।
- **Result assembler**: हर item को इसके परिणाम पर map करता है, क्रम बनाए रखते हुए।

दो शैलियाँ हैं। एक **एकरूप** batch कई संसाधनों पर एक operation प्रकार लागू करता है (`POST /v1/stock-levels:batchUpdate`)। एक **विषमरूप** या envelope batch मनमाने HTTP अनुरोधों को एक कॉल में लपेटता है, जैसा Microsoft Graph का `$batch` endpoint और OData के batch अनुरोध करते हैं। एकरूप batches सत्यापित, अधिकृत, और एक डेटाबेस transaction में चलाने में सरल हैं; उन्हें प्राथमिकता दें जब तक clients को वास्तव में operations मिलाने की ज़रूरत न हो।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Batch endpoint
    participant P as Item processor
    participant DB as Database
    C->>B: POST /stock-levels:batchUpdate (items 1..n)
    B->>B: validate size, duplicates, auth
    alt atomic
        B->>DB: begin transaction
        loop each item
            B->>P: apply(item)
            P->>DB: update row
        end
        B->>DB: commit (or roll back on first error)
        B-->>C: 200 all results, or one error
    else non-atomic
        loop each item
            B->>P: apply(item)
            P-->>B: result or error
        end
        B-->>C: 200 results[i] = ok or problem
    end
```

client एक envelope भेजता है। endpoint पूरे envelope को जल्दी अस्वीकार करता है जब envelope स्वयं अमान्य हो (बहुत अधिक items, duplicate keys, अनुपस्थित अनुमति)। वरना यह हर item को उसी processor से चलाता है जो single-item endpoint उपयोग करता है। परमाणु mode में, पहली विफलता सब कुछ पलट देती है और response विफल होने वाले index का नाम देता है। गैर-परमाणु mode में, हर item को उसी index पर अपना परिणाम मिलता है जो इसका अनुरोध में था।

## उदाहरण

एक inventory सर्विस एक opt-in परमाणु mode के साथ एक गैर-परमाणु batch समायोजन उजागर करती है। हर item single-item सत्यापन और domain तर्क फिर से उपयोग करता है।

```typescript
interface StockAdjustment {
  sku: string;
  delta: number; // positive to receive stock, negative to pick
  reason: "cycle-count" | "damage" | "receipt";
}

interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

type ItemResult =
  | { ok: true; sku: string; onHand: number }
  | { ok: false; sku: string; problem: Problem };

interface BatchAdjustRequest {
  requestId: string; // idempotency key for the whole batch
  atomic?: boolean;
  items: StockAdjustment[];
}

interface BatchAdjustResponse {
  results: ItemResult[];
}

const MAX_BATCH = 100;

class DomainError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

class BatchRejected extends Error {
  constructor(public readonly problem: Problem & { failedIndex?: number }) {
    super(problem.title);
  }
}

interface StockRepository {
  transaction<T>(work: (tx: StockRepository) => Promise<T>): Promise<T>;
  adjust(sku: string, delta: number): Promise<number>; // returns new on-hand
  exists(sku: string): Promise<boolean>;
}

interface ResultStore {
  get(requestId: string): Promise<BatchAdjustResponse | undefined>;
  put(requestId: string, response: BatchAdjustResponse): Promise<void>;
}

export class StockBatchService {
  constructor(
    private readonly repo: StockRepository,
    private readonly results: ResultStore,
  ) {}

  async batchAdjust(request: BatchAdjustRequest): Promise<BatchAdjustResponse> {
    this.validateEnvelope(request);

    const previous = await this.results.get(request.requestId);
    if (previous) return previous; // safe replay after a client timeout

    const response = request.atomic
      ? await this.runAtomic(request.items)
      : await this.runIndependent(request.items);

    await this.results.put(request.requestId, response);
    return response;
  }

  private validateEnvelope({ items }: BatchAdjustRequest): void {
    if (items.length === 0 || items.length > MAX_BATCH) {
      throw new BatchRejected({
        type: "https://api.example.com/problems/batch-size",
        title: "Batch size out of range",
        status: 400,
        detail: `Send between 1 and ${MAX_BATCH} items; got ${items.length}.`,
      });
    }
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.sku)) {
        throw new BatchRejected({
          type: "https://api.example.com/problems/duplicate-item",
          title: "Duplicate SKU in batch",
          status: 400,
          detail: `SKU ${item.sku} appears more than once.`,
          failedIndex: index,
        });
      }
      seen.add(item.sku);
    });
  }

  private async applyOne(repo: StockRepository, item: StockAdjustment): Promise<ItemResult> {
    if (!Number.isInteger(item.delta) || item.delta === 0) {
      throw new DomainError({
        type: "https://api.example.com/problems/invalid-delta",
        title: "Delta must be a non-zero integer",
        status: 400,
      });
    }
    if (!(await repo.exists(item.sku))) {
      throw new DomainError({
        type: "https://api.example.com/problems/unknown-sku",
        title: "Unknown SKU",
        status: 404,
        detail: item.sku,
      });
    }
    const onHand = await repo.adjust(item.sku, item.delta);
    return { ok: true, sku: item.sku, onHand };
  }

  private async runIndependent(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    const results: ItemResult[] = [];
    for (const item of items) {
      try {
        results.push(await this.repo.transaction((tx) => this.applyOne(tx, item)));
      } catch (error) {
        if (!(error instanceof DomainError)) throw error; // infrastructure failure: fail the call
        results.push({ ok: false, sku: item.sku, problem: error.problem });
      }
    }
    return { results };
  }

  private async runAtomic(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    return this.repo.transaction(async (tx) => {
      const results: ItemResult[] = [];
      for (const [index, item] of items.entries()) {
        try {
          results.push(await this.applyOne(tx, item));
        } catch (error) {
          if (error instanceof DomainError) {
            throw new BatchRejected({ ...error.problem, failedIndex: index });
          }
          throw error;
        }
      }
      return { results };
    });
  }
}
```

client पर, app एक cycle count को server की सीमा से बड़े नहीं टुकड़ों में बाँटता है, उपयोगकर्ता की समीक्षा के लिए प्रति-item विफलताएँ रखता है, और अगर इसे एक टुकड़ा फिर से भेजना हो तो वही `requestId` फिर से उपयोग करता है।

```typescript
async function syncCycleCount(adjustments: StockAdjustment[], countId: string): Promise<ItemResult[]> {
  const failures: ItemResult[] = [];
  for (let start = 0; start < adjustments.length; start += MAX_BATCH) {
    const chunk = adjustments.slice(start, start + MAX_BATCH);
    const body: BatchAdjustRequest = { requestId: `${countId}:${start}`, items: chunk };

    const response = await fetch("https://inventory.example.com/v1/stock-levels:batchAdjust", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Batch starting at ${start} rejected: ${response.status}`);

    const { results } = (await response.json()) as BatchAdjustResponse;
    failures.push(...results.filter((r) => !r.ok));
  }
  return failures; // show these to the warehouse supervisor
}
```

तीन विवरण मायने रखते हैं। envelope त्रुटियाँ (बहुत अधिक items, duplicate SKUs) पूरी कॉल अस्वीकार करती हैं, क्योंकि उनका मतलब है कि client ने batch ग़लत बनाया। एक item पर domain त्रुटियाँ गैर-परमाणु mode में `results` में एक प्रविष्टि बनती हैं और परमाणु mode में transaction को निरस्त करती हैं। infrastructure त्रुटियाँ, जैसे एक खोया डेटाबेस connection, दोनों modes में पूरी कॉल विफल करती हैं, क्योंकि server किसी परिणाम की गारंटी नहीं दे सकता; `requestId` के तहत संग्रहीत परिणाम फिर client को दोहरा लागू किए बिना retry करने देता है ([आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें)।

## कब उपयोग करें

- clients नियमित रूप से एक साथ एक ही प्रकार के कई संसाधनों पर कार्य करते हैं: थोक imports, sync jobs, एक user interface में multi-select actions।
- round-trip latency या प्रति-अनुरोध overhead हर operation की लागत पर हावी है।
- प्रति-client अनुरोध दर सीमा, डेटा मात्रा के बजाय, वह है जो clients को धीमा करती है।
- आपको कई बदलावों को एक साथ commit करना है, और संसाधन एक data store में रहते हैं जो एक transaction चला सकता है।
- mobile या उच्च-latency clients कई छोटी कॉलों से संघर्ष करते हैं।

## कब उपयोग न करें

- operations दुर्लभ हैं या हमेशा एक अकेले संसाधन पर हैं। एक batch endpoint सुरक्षित, दस्तावेज़ित, और परखने के लिए अतिरिक्त सतह क्षेत्र है।
- प्रति item काम धीमा है या batch विशाल हो सकता है। मिनटों तक एक HTTP अनुरोध खुला रखने के बजाय एक [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/) या एक file-आधारित import उपयोग करें।
- आपको cross-service परमाणुता चाहिए। एक batch endpoint तीन अलग सर्विसों में writes को परमाणु नहीं बना सकता; उसके लिए एक [सागा](../सागा/) या एक redesign चाहिए।
- HTTP/2 या HTTP/3 multiplexing पहले से आपके clients के लिए कई छोटे अनुरोधों को सस्ता बनाता है, और reads को batch करके आप व्यक्तिगत `GET` responses की HTTP caching खो देंगे।
- “batch” अलग backends में असंबंधित operations मिलाता है। वह [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) है, एक domain batch method नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कहीं कम round trips और कम प्रति-अनुरोध overhead | बड़े, अधिक जटिल अनुरोध और response अनुबंध |
| एक store में कई items पर वैकल्पिक परमाणुता | आंशिक-सफलता semantics दोनों पक्षों पर ग़लत करना आसान है |
| स्पष्ट प्रति-item परिणाम sync jobs को उबरने योग्य बनाते हैं | एक धीमा item पूरे response को देर कर सकता है |
| server थोक काम को अनुकूलित कर सकता है (एक transaction, एक query) | HTTP caching और एक अकेले status code के अर्थ को दरकिनार करता है |
| अनुरोध-गिनती दर सीमाओं पर दबाव कम करता है | दर सीमा और authorization को कॉलें नहीं, items गिनने होंगे |

केंद्रीय तनाव दक्षता और स्पष्टता के बीच है। एक अकेला संसाधन-प्रति-कॉल interface तर्क करने में आसान है: एक अनुरोध, एक status code, एक cache प्रविष्टि। एक batch method clients को तेज़ और servers को कुशल बनाता है, लेकिन कई परिणामों को एक response में समेटता है और दोनों पक्षों को आंशिक विफलता संभालने पर मजबूर करता है। batches को एकरूप, सीमित, और परमाणुता के बारे में स्पष्ट रखें, single-item तर्क फिर से उपयोग करें, और स्पष्टता ज़्यादातर बची रहती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्रम बनाए रखें।** परिणाम अनुरोध क्रम में, समान लंबाई के साथ लौटाएँ, ताकि clients बिना अनुमान के अनुरोधों और परिणामों को zip कर सकें।
- **कोई काम करने से पहले envelope सत्यापित करें।** आकार सीमाएँ, duplicate keys, और हर संदर्भित संसाधन के लिए authorization शुरू में जाँचे जाने चाहिए।
- **quotas के लिए items गिनें।** अगर एक कॉल 100 writes कर सकती है, तो कॉलें गिनने वाली एक [रेट लिमिटिंग](../रेट-लिमिटिंग/) नीति 100 गुना बहुत उदार है।
- **retries को सुरक्षित बनाएँ।** batch के लिए एक idempotency key स्वीकार करें, या हर item को idempotent बनाएँ (deltas के बजाय निरपेक्ष मान सेट करें, या प्रति-item keys वहन करें)।
- **एक दूसरा कोड पथ न गढ़ें।** batch endpoint को single-item endpoint जैसा ही domain तर्क बुलाना चाहिए। दोनों के बीच विचलन bugs का एक classic स्रोत है।
- **batch reads के लिए, तय करें कि एक अनुपस्थित item का क्या मतलब है।** AIP-231 किसी भी संसाधन के अनुपस्थित होने पर पूरे `BatchGet` को विफल करता है, जो response आकार को सरल रखता है; प्रति-item “not found” लौटाना विकल्प है।
- **किनारों को परखें।** ख़ाली batch, अधिकतम-आकार batch, अधिकतम और एक, duplicates, हर स्थिति में एक विफल item, और आधे रास्ते में एक crash।
- **client-पक्ष batching से अलग करें।** distributed-systems साहित्य से [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/) पैटर्न एक client library का वर्णन करता है जो throughput के लिए कई स्वतंत्र अनुरोधों को एक server node को एक network संदेश में मिलाती है। यह एक protocol के अंदर एक कार्यान्वयन तकनीक है; Batch Request एक सार्वजनिक API अनुबंध में एक method है।

## ज्ञात उपयोग

- गूगल क्लाउड एपीआई `BatchGet`, `BatchCreate`, `BatchUpdate`, और `BatchDelete` methods के लिए AIP-231 और AIP-233 से AIP-235 का पालन करते हैं।
- माइक्रोसॉफ़्ट ग्राफ़ JSON batching का समर्थन करता है: एक `POST /$batch` कॉल में 20 तक मनमाने अनुरोध, वैकल्पिक `dependsOn` क्रम के साथ।
- गूगल वर्कस्पेस APIs जैसे Gmail multipart batch अनुरोध स्वीकार करते हैं जो कई API कॉलें लपेटते हैं।
- ओडेटा change sets के साथ `$batch` अनुरोध परिभाषित करता है जो परमाणु रूप से लागू होते हैं।
- इलास्टिकसर्च का `_bulk` API एक अनुरोध में कई दस्तावेज़ों को index, अद्यतन, और हटाता है और प्रति-item परिणाम रिपोर्ट करता है।

## संबंधित पैटर्न

- [चैटी I/O](../चैटी-i-o/): वह anti-pattern जिसे एक batch method API सीमा पर हटाता है।
- [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/): तार पर अनुरोधों का client-पक्ष संयोजन; एक API method के बजाय एक कार्यान्वयन तकनीक।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): कई अलग सर्विसों में फैली एक कॉल; एक batch कई items के साथ एक सर्विस पर पहुँचता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): एक timeout के बाद एक batch को retry करना सुरक्षित बनाता है।
- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): सही आकार जब एक batch एक HTTP अनुरोध के लिए बहुत लंबा लेता है।
- [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/): हर प्रति-item त्रुटि के लिए एक मानक प्रारूप।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): batches मौजूद होने के बाद केवल कॉलों का नहीं, items का हिसाब रखना होगा।

## संदर्भ और आगे पढ़ने के लिए

- Google, “AIP-231: Batch methods: Get”, API Improvement Proposals। <https://google.aip.dev/231>
- Google, “AIP-233: Batch methods: Create”, API Improvement Proposals। <https://google.aip.dev/233>
- JJ Geewax, *API Design Patterns*, Manning, 2021। दूसरे मानक और custom methods के साथ batch operations को कवर करती है। <https://www.manning.com/books/api-design-patterns>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022। Request Bundle पैटर्न का वर्णन करती है। <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Microsoft, “Combine multiple HTTP requests using JSON batching”, Microsoft Graph दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/graph/json-batching>
- Google, “Batching requests”, Gmail API guides। <https://developers.google.com/workspace/gmail/api/guides/batch>
- Microsoft, “Chatty I/O antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। client-पक्ष समकक्ष Request Batch का वर्णन करती है।
- Wikipedia, “Batch processing”। <https://en.wikipedia.org/wiki/Batch_processing>

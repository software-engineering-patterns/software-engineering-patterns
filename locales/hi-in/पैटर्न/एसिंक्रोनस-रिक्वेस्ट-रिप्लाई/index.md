---
title: एसिंक्रोनस रिक्वेस्ट-रिप्लाई
slug: एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
category: cloud
kind: pattern
summary: एक लंबे चलने वाले request को एक स्थिति location के साथ तुरंत स्वीकार करें, काम पृष्ठभूमि में करें, और client को उस location को तब तक poll करने दें जब तक परिणाम तैयार न हो।
aliases:
  - अतुल्यकालिक अनुरोध-उत्तर
  - एसिंक्रोनस रिक्वेस्ट-रिप्लाई
  - Asynchronous Request-Reply
  - Async Request-Reply
  - HTTP polling with 202 Accepted
tags:
  - http
  - asynchronous-messaging
  - api
  - long-running-work
related:
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - वेबहुक
  - क्यू-आधारित-लोड-लेवलिंग
  - रिक्वेस्ट-रिप्लाई
  - पोलिंग-कंज़्यूमर
  - आइडेम्पोटेंसी-की
  - प्रतिस्पर्धी-कंज़्यूमर
  - ट्रांज़ैक्शनल-आउटबॉक्स
---
# एसिंक्रोनस रिक्वेस्ट-रिप्लाई

## सारांश

जब एक request एक HTTP connection के खुले रहने के उचित समय से अधिक लेता है, तो सर्वर तुरंत `202 Accepted` और एक URL के साथ उत्तर देता है जहाँ client प्रगति जाँच सकता है। काम पृष्ठभूमि में होता है, आमतौर पर एक कतार के पीछे। client स्थिति URL को poll करता है, जाँचों के बीच उतनी देर प्रतीक्षा करते हुए जितनी सर्वर सुझाता है, जब तक स्थिति यह न कहे कि परिणाम तैयार है और यह न बताए कि वह कहाँ रहता है।

## अन्य नाम

async अनुरोध-उत्तर (async request-reply), 202 Accepted के साथ HTTP polling। API शैली मार्गदर्शिकाएँ client-सामने अनुबंध को एक [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/) के रूप में वर्णित करती हैं।

## उद्देश्य

एक back end को एक request प्रोसेस करने में लगने वाले समय को उस समय से अलग करें जितना एक client एक connection पर प्रतीक्षा कर सकता है, फिर भी client को यह जानने का एक स्पष्ट, poll करने योग्य तरीक़ा देते हुए कि काम कब पूरा हुआ और परिणाम कहाँ मिलेगा।

## समस्या

आपका लेखा प्लेटफ़ॉर्म ग्राहकों को एक वर्षांत statement PDF के रूप में download करने देता है। एक छोटे खाते के लिए statement बनाने में दो सेकंड लगते हैं। 400,000 लेन-देनों वाले एक थोक ग्राहक के लिए चार मिनट लगते हैं: बही से query करना, मिलान करना, render करना, और upload करना।

पहला कार्यान्वयन यह सब `POST` handler के अंदर करता है। छोटे खाते ठीक हैं। बड़े वाले load balancer के 60-सेकंड निष्क्रिय timeout से टकराते हैं, और ग्राहक एक `504 Gateway Timeout` देखता है जबकि सर्वर एक ऐसा PDF render करता रहता है जिसे कोई प्राप्त नहीं करेगा। ग्राहक फिर क्लिक करता है, एक दूसरा चार-मिनट का job शुरू करते हुए। वित्तीय वर्ष के अंतिम दिन सैकड़ों ग्राहक यह एक साथ करते हैं, web परत के worker slots ख़त्म होते हैं, और सामान्य पेज loads भी विफल होने लगते हैं।

web परत से ऐसे काम के लिए एक connection खुला रखने को कहा जा रहा है जिसकी अवधि वह नियंत्रित नहीं करती। हर timeout को दस मिनट तक बढ़ाना समस्या को ठीक किए बिना स्थानांतरित करता है: proxies, mobile नेटवर्क, और browsers सबकी अपनी सीमाएँ हैं, और लंबे पकड़े connections फिर भी सर्वर संसाधन जकड़ते हैं।

## संदर्भ और प्रभावी कारक

- **कुछ काम प्रकृति से धीमा है।** रिपोर्ट निर्माण, media प्रोसेसिंग, थोक imports, और प्रावधान मिनटों या घंटों ले सकते हैं।
- **HTTP मध्यस्थों के timeouts हैं।** load balancers, gateways, और client libraries धीमे काम के पूरा होने से बहुत पहले निष्क्रिय connections बंद करते हैं।
- **clients तक पहुँचा न जा सके।** एक browser या एक firewall के पीछे का client हमेशा एक callback प्राप्त नहीं कर सकता, इसलिए सर्वर बाद में परिणाम बस धकेल नहीं सकता।
- **संसाधन जल्दी मुक्त होने चाहिए।** प्रति उड़ान-में job एक connection पकड़ना front end पर समवर्तिता सीमित करता है।
- **clients को प्रगति और एक परिणाम चाहिए।** “स्वीकृत” पर्याप्त नहीं; client को अंततः जानना होगा कि job सफल हुआ या नहीं और परिणाम कहाँ है।
- **polling की लागत है।** हर स्थिति जाँच एक request है। बहुत बार poll करना क्षमता बर्बाद करता है; बहुत कम latency जोड़ता है।
- **पुनःप्रयास होते हैं।** clients और नेटवर्क requests दोहराते हैं, इसलिए एक ही job दो बार जमा करने से दो jobs नहीं बनने चाहिए।

## समाधान

अंतःक्रिया को तीन संसाधनों और दो चरणों में बाँटें।

1. **जमा करें।** client request भेजता है। API उसे सत्यापित करता है, एक job रिकॉर्ड करता है, काम एक पृष्ठभूमि प्रोसेसर को सौंपता है (आमतौर पर एक कतार के ज़रिए), और एक स्थिति endpoint की ओर इंगित करने वाले एक `Location` header और पहली जाँच से पहले कितनी देर प्रतीक्षा करनी है सुझाने वाले एक `Retry-After` header के साथ `202 Accepted` लौटाता है।
2. **Poll करें।** client स्थिति endpoint पर `GET` requests जारी करता है। जब तक job लंबित है, endpoint स्थिति का वर्णन करने वाली एक body के साथ `200 OK` उत्तर देता है। जब job पूरा होता है, तो यह परिणाम की ओर इंगित करने वाले एक `Location` header के साथ `303 See Other` उत्तर देता है। अगर job विफल हुआ, तो स्थिति विफलता को एक संरचित रूप में रिपोर्ट करती है।

प्रतिभागी हैं:

- **Client**: job जमा करता है, स्थिति poll करता है, और परिणाम लाता है।
- **API endpoint**: सत्यापित करता है, रिकॉर्ड करता है, कतार में डालता है, और तेज़ी से `202` उत्तर देता है।
- **स्थिति endpoint**: टिकाऊ भंडारण से job की स्थिति रिपोर्ट करता है।
- **Job भंडार**: हर job की स्थिति का टिकाऊ record, जिसे स्थिति endpoint पढ़ता है और worker अपडेट करता है।
- **कतार और worker**: धीमा काम करते हैं, फिर job भंडार अपडेट करते हैं।
- **परिणाम संसाधन**: जहाँ पूरा output रहता है, अक्सर एक समय-सीमित भंडारण URL।

यह messaging पैटर्न [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) से भिन्न है, जहाँ एक अनुरोधकर्ता एक चैनल पर एक संदेश भेजता है और एक reply चैनल पर उत्तर प्राप्त करता है। अतुल्यकालिक अनुरोध-उत्तर उन clients के लिए है जो HTTP बोलते हैं और उत्तरों के लिए सुन नहीं सकते, इसलिए उत्तर एक संसाधन बनता है जिसे वे लाते हैं। जब client कॉलें *प्राप्त कर सकता* है, तो एक [वेबहुक](../वेबहुक/) callback polling को बदलता है और आमतौर पर अधिक कुशल है। कई APIs दोनों देते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API endpoint
    participant Q as Queue
    participant W as Worker
    participant S as Status endpoint
    C->>A: POST /accounts/42/statement-exports
    A->>Q: enqueue job 7f3c
    A-->>C: 202 Accepted, Location: /statement-exports/7f3c/status, Retry-After: 5
    Q->>W: deliver job 7f3c
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 200 OK {state: "running"}, Retry-After: 5
    W->>W: build and upload PDF
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 303 See Other, Location: result URL
    C->>C: GET result URL, download PDF
```

front end केवल त्वरित काम करता है: validation, एक डेटाबेस insert, और एक कतार send। worker मिनटों ले सकता है, अलग से scale हो सकता है, और client के नोटिस किए बिना पुनःप्रयास कर सकता है। स्थिति endpoint सस्ता है, क्योंकि यह केवल एक row पढ़ता है। 303 redirect client को `GET` से एक अलग संसाधन लाने को कहता है, जो यहाँ सही अर्थ है: client एक परिणाम प्राप्त कर रहा है, मूल request फिर से जमा नहीं कर रहा।

## उदाहरण

नीचे के API handlers web-मानक `Request` और `Response` types उपयोग करते हैं, इसलिए वे Node.js 18 या बाद में, Deno, Bun, या एक edge runtime में चलते हैं। भंडारण और कतार interfaces हैं ताकि आप उन्हें अपने डेटाबेस और broker से समर्थित कर सकें।

```typescript
// statement-exports.ts
import { randomUUID } from "node:crypto";

export type ExportState = "queued" | "running" | "succeeded" | "failed";

export interface ExportJob {
  id: string;
  accountId: string;
  year: number;
  state: ExportState;
  idempotencyKey: string;
  resultUrl?: string;
  failureReason?: string;
}

export interface ExportJobStore {
  insert(job: ExportJob): Promise<void>; // unique on (accountId, idempotencyKey)
  get(id: string): Promise<ExportJob | undefined>;
  findByIdempotencyKey(accountId: string, key: string): Promise<ExportJob | undefined>;
  update(id: string, changes: Partial<Pick<ExportJob, "state" | "resultUrl" | "failureReason">>): Promise<void>;
}

export interface ExportQueue {
  send(message: { jobId: string }): Promise<void>;
}

const RETRY_AFTER_SECONDS = "5";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export function statementExportApi(store: ExportJobStore, queue: ExportQueue) {
  return {
    // POST /accounts/:accountId/statement-exports
    async submit(request: Request, accountId: string): Promise<Response> {
      const key = request.headers.get("idempotency-key");
      if (!key) return json(400, { title: "Idempotency-Key header is required" });
      const { year } = (await request.json()) as { year?: unknown };
      if (typeof year !== "number" || !Number.isInteger(year)) return json(400, { title: "year must be an integer" });

      let job = await store.findByIdempotencyKey(accountId, key);
      if (!job) {
        job = { id: randomUUID(), accountId, year, state: "queued", idempotencyKey: key };
        await store.insert(job);
        await queue.send({ jobId: job.id });
      }
      const statusUrl = `/statement-exports/${job.id}/status`;
      return json(202, { id: job.id, state: job.state }, { location: statusUrl, "retry-after": RETRY_AFTER_SECONDS });
    },

    // GET /statement-exports/:id/status
    async status(id: string): Promise<Response> {
      const job = await store.get(id);
      if (!job) return json(404, { title: "Unknown export" });
      switch (job.state) {
        case "queued":
        case "running":
          return json(200, { id, state: job.state }, { "retry-after": RETRY_AFTER_SECONDS });
        case "succeeded":
          return new Response(null, { status: 303, headers: { location: job.resultUrl ?? "" } });
        case "failed":
          return json(200, { id, state: job.state, reason: job.failureReason });
      }
    },
  };
}

// The worker, fed by the queue. Transient errors are rethrown so the broker redelivers.
export async function processStatementExport(
  message: { jobId: string },
  deliveryCount: number,
  store: ExportJobStore,
  renderStatementPdf: (accountId: string, year: number) => Promise<Uint8Array>,
  uploadForDownload: (jobId: string, pdf: Uint8Array) => Promise<string>, // returns a time-limited URL
): Promise<void> {
  const job = await store.get(message.jobId);
  if (!job || job.state === "succeeded" || job.state === "failed") return; // duplicate delivery
  await store.update(job.id, { state: "running" });
  try {
    const pdf = await renderStatementPdf(job.accountId, job.year);
    await store.update(job.id, { state: "succeeded", resultUrl: await uploadForDownload(job.id, pdf) });
  } catch (error) {
    if (deliveryCount < 5) throw error;
    await store.update(job.id, { state: "failed", failureReason: error instanceof Error ? error.message : String(error) });
  }
}
```

client एक idempotency key के साथ एक बार जमा करता है, `Retry-After` का सम्मान करता है, अपनी प्रतीक्षा सीमित करता है, और एक समय-सीमा पर हार मानता है। यह Node.js में सर्वर-पक्ष चलता है, जहाँ `redirect: "manual"` 303 उजागर करता है ताकि client उसे “पूर्ण” मान सके। एक browser client `fetch` को redirect का अनुसरण करने देगा और इसके बजाय `response.redirected` जाँचेगा।

```typescript
// export-client.ts
import { randomUUID } from "node:crypto";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header); // Retry-After may also be an HTTP date
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - Date.now());
}

export async function downloadYearEndStatement(baseUrl: string, accountId: string, year: number): Promise<string> {
  const deadline = Date.now() + 15 * 60_000;
  const submit = await fetch(new URL(`/accounts/${accountId}/statement-exports`, baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
    body: JSON.stringify({ year }),
  });
  if (submit.status !== 202) throw new Error(`Export rejected with ${submit.status}`);
  const statusUrl = new URL(submit.headers.get("location") ?? "", baseUrl);
  let waitMs = retryAfterMs(submit.headers.get("retry-after"), 5_000);

  while (Date.now() + waitMs < deadline) {
    await sleep(Math.min(waitMs, 60_000));
    const response = await fetch(statusUrl, { redirect: "manual" });
    if (response.status === 303) return response.headers.get("location") ?? "";
    if (!response.ok) throw new Error(`Status check failed with ${response.status}`);
    const body = (await response.json()) as { state: string; reason?: string };
    if (body.state === "failed") throw new Error(`Export failed: ${body.reason ?? "unknown reason"}`);
    waitMs = retryAfterMs(response.headers.get("retry-after"), waitMs);
  }
  throw new Error("Gave up waiting for the statement export");
}

const downloadUrl = await downloadYearEndStatement("https://api.ledger.example.com", "42", 2025);
console.log(`Statement ready: ${downloadUrl}`);
```

infrastructure पक्ष पर, कतार एक टिकाऊ broker है, workers [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) का एक अलग से scaled pool हैं, और परिणाम एक अल्पकालिक हस्ताक्षरित URL के पीछे object भंडारण में रहता है, ताकि API परत कभी बड़ी फ़ाइलें stream न करे।

## कब उपयोग करें

- प्रोसेसिंग नियमित रूप से पथ में proxies, gateways, या clients के timeouts से अधिक समय लेती है।
- clients callbacks प्राप्त नहीं कर सकते: browsers, mobile apps, या firewalls के पीछे callers।
- आप चाहते हैं कि front end उत्तरदायी रहे जबकि धीमा काम buffer होता है और back end की अपनी गति से प्रोसेस होता है।
- clients को अपने शुरू किए काम का परिणाम जानना है, केवल यह नहीं कि वह स्वीकार हुआ।
- आप API को शैली में synchronous (सादा HTTP) रखना चाहते हैं जबकि कार्यान्वयन संदेश-चालित है।

## कब उपयोग न करें

- काम एक या दो सेकंड में पूरा होता है; एक synchronous response सबके लिए सरल है।
- client विश्वसनीय रूप से callbacks प्राप्त कर सकता है। एक [वेबहुक](../वेबहुक/) polling ट्रैफ़िक से बचता है।
- client को अपडेट की एक निरंतर धारा चाहिए; server-sent events या WebSockets बेहतर फ़िट हैं।
- caller को परिणाम की बिल्कुल ज़रूरत नहीं; fire-and-forget messaging पर्याप्त है।
- आपको पूर्णता पर वास्तविक-समय उत्तरदायित्व चाहिए। polling एक अंतराल तक latency जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| front end job लंबाई की परवाह किए बिना मिलीसेकंडों में उत्तर देता है | clients को polling, समय-सीमाएँ, और redirect संचालन लागू करना होगा |
| धीमे काम के दौरान कोई connections खुले नहीं रखे जाते | polling ट्रैफ़िक पैदा करता है और एक अंतराल तक latency जोड़ता है |
| back-end प्रोसेसिंग स्वतंत्र रूप से scale और पुनःप्रयास करती है | अधिक चलते हिस्से: job भंडार, कतार, workers, स्थिति endpoint |
| browsers सहित किसी भी HTTP client के साथ काम करता है | job स्थिति टिकाऊ रूप से संग्रहित और साफ़ करनी होगी |
| idempotent जमा करने और दोहराए delivery के लिए स्वाभाविक फ़िट | विफलताएँ बाद में और उन्हें पैदा करने वाले request से दूर सामने आती हैं |

केंद्रीय तनाव उत्तरदायित्व और सरलता के बीच है। आप सबसे सरल संभव API (एक कॉल, एक उत्तर) छोड़ते हैं ताकि एक front end पाएँ जो तेज़ रहे और एक back end जो अपना समय ले सके। polling अंतराल वह जगह है जहाँ यह तनाव हर दिन दिखता है: `Retry-After` को job की वास्तविक अवधि वितरण से समायोजित करें, और स्पष्ट रूप से लंबे jobs के लिए एक घंटे तक हर सेकंड poll करने के बजाय इसे बढ़ने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जमा करना idempotent बनाएँ।** एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) आवश्यक करें और उसे एक अद्वितीय बाधा से समर्थित करें, ताकि एक पुनःप्रयास किया `POST` एक और शुरू करने के बजाय मौजूदा job लौटाए।
- **atomically रिकॉर्ड करें और कतार में डालें।** job डालना और फिर संदेश भेजना send विफल होने पर एक job को `queued` में अटका छोड़ सकता है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या एक भंडार उपयोग करें जो डाली row से प्रोसेसिंग ट्रिगर करे।
- **स्थिति endpoint को अधिकृत करें।** job IDs logs और browser इतिहास के ज़रिए लीक होते हैं। जाँचें कि caller job का मालिक है, या एक अनुमान न लगाने योग्य हस्ताक्षरित स्थिति URL उपयोग करें।
- **jobs समाप्त करें।** पूरे jobs और परिणाम एक परिभाषित अवधि तक रखें, फिर उन्हें हटाएँ, और उसके बाद `404` या `410 Gone` लौटाएँ।
- **विफलता स्पष्ट रूप से रिपोर्ट करें।** स्थिति या परिणाम संसाधन पर एक संरचित त्रुटि body, जैसे Problem Details (RFC 9457), उपयोग करें।
- **जब मायने रखे तो रद्दीकरण का समर्थन करें।** job संसाधन पर एक `DELETE` clients को वह काम रोकने देता है जिसकी उन्हें अब ज़रूरत नहीं।
- **302 नहीं, 303 लौटाएँ।** एक `303 See Other` clients को `GET` से परिणाम लाने को कहता है; कुछ clients एक `302` पर मूल method दोहराते हैं।

## ज्ञात उपयोग

- एज़्योर Resource Manager और कई Azure REST APIs लंबे चलने वाले ऑपरेशनों के लिए `Location` या `Azure-AsyncOperation` headers के साथ `202 Accepted` लौटाते हैं।
- गूगल के API Improvement Proposals लंबे चलने वाले ऑपरेशन (AIP-151) परिभाषित करते हैं, जहाँ एक method एक ऑपरेशन संसाधन लौटाता है जिसे client poll करता है।
- प्रावधान, media transcoding, और थोक डेटा export के लिए कई cloud प्रदाता APIs जमा-फिर-poll model का पालन करते हैं।

## संबंधित पैटर्न

- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): उसी अंतःक्रिया का API डिज़ाइन दृश्य, अनुबंध में ऑपरेशन संसाधन को कैसे model करें इस पर केंद्रित।
- [वेबहुक](../वेबहुक/): push विकल्प; job पूरा होने पर सर्वर client को कॉल करता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): API और workers के बीच की कतार जो उछाल सोखती है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): messaging पैटर्न जहाँ उत्तर polling के बजाय एक reply चैनल पर आता है।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): client के loop का सामान्य आकार।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): worker pool कैसे scale होता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): दोहराया जमा करना सुरक्षित बनाता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): job record और कतार वाले संदेश को सुसंगत रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Asynchronous Request-Reply pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022, 202 Accepted, 303 See Other, और Retry-After पर खंड। <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham, E. Wilde, और S. Dalal, “Problem Details for HTTP APIs”, RFC 9457, IETF, 2023। <https://www.rfc-editor.org/rfc/rfc9457>
- Google, “AIP-151: Long-running operations”, API Improvement Proposals। <https://google.aip.dev/151>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003, “Request-Reply” और “Polling Consumer”। <https://www.enterpriseintegrationpatterns.com/>
- Wikipedia, “Polling (computer science)”। <https://en.wikipedia.org/wiki/Polling_(computer_science)>
- Wikipedia, “List of HTTP status codes”। <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>

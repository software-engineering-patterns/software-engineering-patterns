---
title: लंबे समय तक चलने वाला ऑपरेशन
slug: लंबे-समय-तक-चलने-वाला-ऑपरेशन
category: api-design
kind: pattern
summary: जब एक अनुरोध ऐसा काम शुरू करे जो एक उचित HTTP कॉल से अधिक समय ले, तो तुरंत एक operation संसाधन लौटाएँ और client को इसे poll करने, इस पर प्रतीक्षा करने, या इसे रद्द करने दें जब तक यह एक परिणाम या एक त्रुटि रिपोर्ट न करे।
aliases:
  - लॉन्ग-रनिंग ऑपरेशन
  - लंबे समय तक चलने वाला ऑपरेशन
  - एलआरओ
  - ऑपरेशन संसाधन
  - एसिंक जॉब संसाधन
  - Long-Running Operation
  - LRO
  - Operation resource
  - Async job resource
tags:
  - api
  - asynchronous
  - http
  - polling
related:
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - वेबहुक
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
  - आइडेम्पोटेंसी-की
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - फ़्यूचर-और-प्रॉमिस
  - hateoas
  - टाइमआउट
---
# लंबे समय तक चलने वाला ऑपरेशन

## सारांश

एक long-running operation (LRO) धीमे काम को एक संसाधन में बदलता है। काम शुरू करने वाला method तुरंत एक operation object के साथ लौटता है जिसमें एक नाम, एक `done` flag, प्रगति metadata, और अंततः या तो एक परिणाम या एक त्रुटि होती है। clients operation को poll करते हैं, इस पर प्रतीक्षा करते हैं, इसे list करते हैं, या इसे रद्द करते हैं, उन्हीं मानक methods का उपयोग करते हुए जो वे किसी दूसरे संसाधन के लिए करते हैं।

## अन्य नाम

एलआरओ (LRO); operation संसाधन; async job संसाधन। Microsoft के Azure दिशानिर्देश उसी विचार को एक status monitor या operation status संसाधन के रूप में वर्णित करते हैं, और इसके पीछे की infrastructure-स्तर messaging इस catalog में [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) के रूप में दिखती है।

## उद्देश्य

clients को उस काम पर एक एकसमान, टिकाऊ handle दें जो एक अकेले HTTP अनुरोध से अधिक जीता है, ताकि वे प्रगति ट्रैक कर सकें, परिणाम प्राप्त कर सकें, और रद्द कर सकें, बिना एक connection खुला रखे या प्रति सुविधा एक status endpoint गढ़े।

## समस्या

एक business intelligence product ग्राहकों को एक वर्ष का sales डेटा एक Parquet file के रूप में export करने देता है। एक छोटे tenant के export में चार सेकंड लगते हैं। एक बड़े tenant के में ग्यारह मिनट। पहले संस्करण ने `POST /v1/exports` को synchronously serve किया: अनुरोध file तैयार होने तक एक connection रखता था, फिर download URL लौटाता था।

बड़े tenants कभी अपने exports नहीं पा सके। load balancer 60 सेकंड के बाद निष्क्रिय connections बंद करता है, mobile client 30 के बाद हार मानता है, और corporate proxies की अपनी सीमाएँ हैं। जब एक connection गिरता, server एक ऐसे export पर काम करता रहता जिसे कोई प्राप्त नहीं करेगा, और client retry करता, एक दूसरा ग्यारह-मिनट export शुरू करते हुए। deployments उड़ान में अनुरोधों को मार देते थे, इसलिए हर release चुपचाप exports त्याग देती थी। support एक ग्राहक को नहीं बता सकता था कि उनका export चल रहा है, विफल हुआ, या पूरा हुआ, क्योंकि काम की इसे शुरू करने वाले अनुरोध के बाहर कोई पहचान नहीं थी।

फिर टीम ने एक “एक समर्पित डेटाबेस provision करें” सुविधा जोड़ी, फिर “contacts थोक में import करें”, फिर “search index फिर से बनाएँ”। हर एक को अपने field नामों के साथ अपना गढ़ा status endpoint मिला: `state`, `status`, `phase`, `isComplete`। client टीमों ने चार अलग polling loops लिखे।

## संदर्भ और प्रभावी कारक

- **HTTP अनुरोध छोटे होने चाहिए।** load balancers, proxies, और clients सभी timeouts लगाते हैं, और लंबे अनुरोध connections और threads बाँधते हैं।
- **कुछ काम स्वाभाविक रूप से धीमा है।** exports, provisioning, media transcoding, और machine learning प्रशिक्षण मिनट या घंटे लेते हैं।
- **clients को अंततः एक उत्तर चाहिए।** “स्वीकृत” पर्याप्त नहीं; उन्हें परिणाम या एक सटीक त्रुटि चाहिए।
- **काम को विफलताओं से बचना चाहिए।** deployments, crashes, और गिरे connections को काम खोना या दोहराना नहीं चाहिए।
- **उपयोगकर्ता प्रगति और नियंत्रण चाहते हैं।** एक progress bar और एक cancel बटन धीमे operations के लिए न्यूनतम अपेक्षा हैं।
- **API में संगति मायने रखती है।** हर धीमे method के लिए एक operation आकार और एक polling loop clients के लिए प्रति सुविधा एक से कहीं सस्ता है।

## समाधान

काम को दो चरणों में बाँटें। आरंभिक method अनुरोध सत्यापित करता है, काम को टिकाऊ रूप से दर्ज करता है, इसे एक पृष्ठभूमि worker को सौंपता है, और तुरंत एक operation संसाधन लौटाता है। operation फिर मानक methods वाला एक प्रथम-श्रेणी संसाधन है, और worker इसे पूरा होने तक अद्यतन करता है।

operation संसाधन (Google के AIP-151 का पालन करते हुए) में ये fields हैं:

- `name`: `operations/exp-5f2a` जैसा एक अद्वितीय संसाधन नाम, इसे get करने, इस पर प्रतीक्षा करने, या इसे रद्द करने के लिए उपयोग होता है।
- `done`: काम चलने तक `false`, एक बार समाप्त होने पर `true`, सफलतापूर्वक हो या नहीं।
- `metadata`: method-विशिष्ट प्रगति जानकारी, जैसे प्रतिशत पूर्ण, संसाधित पंक्तियाँ, या वर्तमान चरण।
- `response` या `error`: `done` के `true` होने पर ठीक एक सेट होता है। response का वही type है जो method synchronously लौटाता।

प्रतिभागी हैं:

- **Starting method**: इनपुट सत्यापित करता है, job बनाए रखता है, इसे enqueue करता है, और operation लौटाता है। इसे एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) या एक client-चुनी ID स्वीकार करनी चाहिए ताकि retries duplicate काम शुरू न करें।
- **Operation store**: operation state के लिए टिकाऊ storage, worker प्रक्रिया से अलग।
- **Worker**: काम करता है, metadata अद्यतन करता है, और अंतिम response या त्रुटि लिखता है। workers आमतौर पर एक queue से उपभोग करते हैं।
- **Operations service**: operations पर Get, List, Cancel, Delete, और वैकल्पिक रूप से Wait उजागर करती है।
- **Client poller**: बढ़ते अंतरालों के साथ poll करता है, `Retry-After` का सम्मान करता है, एक समय-सीमा का सम्मान करता है, और अंतिम response खोलता है।

परिणामी API एक [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) का दूरस्थ समकक्ष है: operation एक ऐसे मान का handle है जो अभी मौजूद नहीं।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Operation store
    participant Q as Work queue
    participant W as Worker
    C->>A: POST /v1/tenants/t1/exports (Idempotency-Key)
    A->>S: create operation (done=false)
    A->>Q: enqueue job
    A-->>C: 200 Operation {name, done: false}
    Q->>W: deliver job
    loop while running
        W->>S: update metadata (progress)
        C->>A: GET /v1/operations/{name}
        A-->>C: {done: false, metadata} + Retry-After
    end
    W->>S: done=true, response={downloadUri}
    C->>A: GET /v1/operations/{name}
    A-->>C: {done: true, response}
```

client कभी सीधे धीमे काम पर प्रतीक्षा नहीं करता; यह operation के सस्ते reads पर प्रतीक्षा करता है। worker और API केवल operation store और queue साझा करते हैं, इसलिए काम जारी रहते API को स्वतंत्र रूप से फिर से deploy किया जा सकता है, और एक crashed worker का job queue द्वारा फिर से पहुँचाया जा सकता है। एक `Retry-After` header server को clients को बताने देता है कि कितनी बार poll करना है, और server load के तहत इसे बढ़ा सकता है।

## उदाहरण

server पक्ष एक सामान्य operation type परिभाषित करता है, एक export शुरू करता है, और एक worker को इसे अद्यतन करने देता है।

```typescript
interface Status {
  code: number; // gRPC-style canonical code, for example 13 = INTERNAL
  message: string;
}

export interface Operation<TResponse, TMetadata> {
  name: string;
  done: boolean;
  metadata: TMetadata;
  response?: TResponse;
  error?: Status;
  createTime: string;
  updateTime: string;
}

interface ExportMetadata {
  state: "QUEUED" | "EXPORTING" | "UPLOADING" | "CANCELING";
  rowsExported: number;
  estimatedRows: number;
  cancelRequested: boolean;
}

interface ExportResponse {
  downloadUri: string;
  expireTime: string;
  sizeBytes: number;
}

type ExportOperation = Operation<ExportResponse, ExportMetadata>;

interface OperationStore {
  findByRequestId(requestId: string): Promise<ExportOperation | undefined>;
  insert(op: ExportOperation, requestId: string): Promise<void>;
  get(name: string): Promise<ExportOperation | undefined>;
  update(name: string, change: (op: ExportOperation) => ExportOperation): Promise<ExportOperation>;
}

interface JobQueue {
  enqueue(job: { operation: string; tenant: string; year: number }): Promise<void>;
}

export async function startExport(
  store: OperationStore,
  queue: JobQueue,
  tenant: string,
  year: number,
  requestId: string,
): Promise<ExportOperation> {
  // A retried start returns the original operation instead of starting new work.
  const existing = await store.findByRequestId(requestId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const op: ExportOperation = {
    name: `operations/exp-${crypto.randomUUID()}`,
    done: false,
    metadata: { state: "QUEUED", rowsExported: 0, estimatedRows: 0, cancelRequested: false },
    createTime: now,
    updateTime: now,
  };
  await store.insert(op, requestId);
  await queue.enqueue({ operation: op.name, tenant, year });
  return op;
}

export async function cancelOperation(store: OperationStore, name: string): Promise<ExportOperation> {
  // Cancellation is a request; the worker notices it at its next checkpoint.
  return store.update(name, (op) =>
    op.done ? op : { ...op, metadata: { ...op.metadata, state: "CANCELING", cancelRequested: true }, updateTime: new Date().toISOString() },
  );
}

// Worker: runs in a separate process that consumes the job queue.
interface ExportSource {
  countRows(tenant: string, year: number): Promise<number>;
  streamBatches(tenant: string, year: number, batchSize: number): AsyncIterable<unknown[]>;
}

interface FileSink {
  write(batch: unknown[]): Promise<void>;
  finish(): Promise<{ uri: string; sizeBytes: number; expireTime: string }>;
  abort(): Promise<void>;
}

export async function runExport(
  store: OperationStore,
  source: ExportSource,
  sink: FileSink,
  job: { operation: string; tenant: string; year: number },
): Promise<void> {
  const stamp = () => new Date().toISOString();
  try {
    const estimatedRows = await source.countRows(job.tenant, job.year);
    let rowsExported = 0;

    for await (const batch of source.streamBatches(job.tenant, job.year, 10_000)) {
      await sink.write(batch);
      rowsExported += batch.length;
      const op = await store.update(job.operation, (o) => ({
        ...o,
        metadata: { ...o.metadata, state: o.metadata.cancelRequested ? "CANCELING" : "EXPORTING", rowsExported, estimatedRows },
        updateTime: stamp(),
      }));
      if (op.metadata.cancelRequested) {
        await sink.abort();
        await store.update(job.operation, (o) => ({ ...o, done: true, error: { code: 1, message: "Canceled by user" }, updateTime: stamp() }));
        return;
      }
    }

    await store.update(job.operation, (o) => ({ ...o, metadata: { ...o.metadata, state: "UPLOADING" }, updateTime: stamp() }));
    const file = await sink.finish();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      response: { downloadUri: file.uri, expireTime: file.expireTime, sizeBytes: file.sizeBytes },
      updateTime: stamp(),
    }));
  } catch (error) {
    await sink.abort();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      error: { code: 13, message: error instanceof Error ? error.message : "Export failed" },
      updateTime: stamp(),
    }));
  }
}
```

client helper बढ़ते अंतराल के साथ poll करता है, server के `Retry-After` का सम्मान करता है, एक समय-सीमा पर हार मानता है, और अंतिम state को या तो एक मान या एक exception में बदलता है:

```typescript
export class OperationFailedError extends Error {
  constructor(public readonly operation: string, public readonly status: Status) {
    super(`${operation} failed: ${status.message}`);
    this.name = "OperationFailedError";
  }
}

interface WaitOptions<TMetadata> {
  signal?: AbortSignal;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onProgress?: (metadata: TMetadata) => void;
}

export async function waitForOperation<TResponse, TMetadata>(
  baseUrl: string,
  operation: Operation<TResponse, TMetadata>,
  options: WaitOptions<TMetadata> = {},
): Promise<TResponse> {
  const { signal, initialDelayMs = 1_000, maxDelayMs = 30_000, onProgress } = options;
  let current = operation;
  let delay = initialDelayMs;

  while (!current.done) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });

    const response = await fetch(`${baseUrl}/v1/${current.name}`, { signal });
    if (!response.ok) throw new Error(`Polling ${current.name} failed: ${response.status}`);
    current = (await response.json()) as Operation<TResponse, TMetadata>;
    onProgress?.(current.metadata);

    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    delay = retryAfterSeconds > 0 ? retryAfterSeconds * 1_000 : Math.min(delay * 1.5, maxDelayMs);
  }

  if (current.error) throw new OperationFailedError(current.name, current.error);
  if (!current.response) throw new Error(`${current.name} finished without a response`);
  return current.response;
}

// Usage: start an export, show progress, stop waiting after 20 minutes.
const api = "https://bi.example.com";
const started = await fetch(`${api}/v1/tenants/acme/exports`, {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": "export-acme-2025-req-42" },
  body: JSON.stringify({ year: 2025, format: "PARQUET" }),
});
const op = (await started.json()) as ExportOperation;

try {
  const result = await waitForOperation<ExportResponse, ExportMetadata>(api, op, {
    signal: AbortSignal.timeout(20 * 60 * 1000),
    onProgress: (m) => console.log(`${m.state}: ${m.rowsExported} of ${m.estimatedRows} rows`),
  });
  console.log(`Download: ${result.downloadUri} (${result.sizeBytes} bytes)`);
} catch (error) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.log(`Still running; check ${op.name} later.`); // the work continues on the server
  } else {
    throw error;
  }
}
```

ध्यान दें कि client की समय-सीमा केवल client को प्रतीक्षा करने से रोकती है। operation चलता रहता है, और इसका नाम ही वह सब है जिसकी किसी को इसे बाद में उठाने के लिए ज़रूरत है, दूसरी प्रक्रिया से या दूसरे दिन।

## कब उपयोग करें

- एक method का काम नियमित रूप से कुछ सेकंड से अधिक लेता है, या इसकी अवधि इनपुट आकार के अनुसार व्यापक रूप से भिन्न होती है।
- काम को deployments, crashes, और गिरे client connections से बचना चाहिए।
- उपयोगकर्ताओं को प्रगति रिपोर्टिंग या रद्द करने की क्षमता चाहिए।
- एक API में कई methods धीमे हैं, और आप उन सबके लिए एक सुसंगत आकार और एक client helper चाहते हैं।
- परिणाम बाद में उस प्रक्रिया से अलग प्रक्रिया द्वारा प्राप्त करने योग्य होना चाहिए जिसने काम शुरू किया।

## कब उपयोग न करें

- काम विश्वसनीय रूप से एक या दो सेकंड से काफ़ी कम में समाप्त होता है। एक synchronous response सबके लिए सरल है।
- client को polling के बिना पूर्णता के बारे में बताया जाना है और यह आने वाली HTTP कॉलें प्राप्त कर सकता है; पूर्णता पर एक [वेबहुक](../वेबहुक/) अधिक कुशल है, हालाँकि कई APIs दोनों देते हैं।
- “operation” वास्तव में अपने जीवनचक्र वाला एक लंबे समय तक जीने वाला domain object है, जैसे एक subscription या एक प्रशिक्षण run जिसे उपयोगकर्ता सीधे प्रबंधित करते हैं। इसे एक `state` field वाले एक नियमित संसाधन के रूप में मॉडल करें।
- client एक browser है जिसे उत्पन्न होते ही परिणामों की एक निरंतर धारा चाहिए। streaming responses या server-sent events बेहतर फिट होते हैं।
- fire-and-forget काम जहाँ किसी को परिणाम की ज़रूरत नहीं, जैसे cache warming। इसे enqueue करें और एक operation के बिना `202 Accepted` लौटाएँ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई लंबे समय तक रखे connections नहीं; किसी भी proxy या load balancer से होकर काम करता है | clients को poll करना होता है, जो latency और अनुरोध जोड़ता है |
| काम deployments और client disconnects से बचता है | टिकाऊ operation storage, एक queue, और workers चाहिए |
| सभी धीमे methods में एकसमान प्रगति, परिणाम, और रद्दीकरण | operation records जमा होते हैं और retention नीतियाँ चाहिए |
| शुरुआतें idempotent होने पर retries सुरक्षित हैं | polling अंतराल प्रतिक्रियाशीलता का load के विरुद्ध व्यापार करते हैं |
| operation नाम कहीं से भी बाद में प्राप्ति की अनुमति देते हैं | रद्दीकरण सहयोगी है और मायने रखने के लिए बहुत देर से आ सकता है |

केंद्रीय तनाव प्रतिक्रियाशीलता और लागत के बीच है। छोटे polling अंतराल clients को जल्दी बताते हैं कि काम कब समाप्त होता है, लेकिन read load गुणा करते हैं; लंबे अंतराल सस्ते हैं लेकिन एक चार-सेकंड export को तीस-सेकंड वाले जैसा महसूस कराते हैं। तेज़ polling से शुरू करें और पीछे हटें (जैसा उदाहरण करता है), server को `Retry-After` से clients को दिशा देने दें, और उन clients के लिए एक server-पक्ष Wait method या एक पूर्णता [वेबहुक](../वेबहुक/) दें जो API पर हथौड़ा चलाए बिना कम latency चाहते हैं। उन methods के लिए जो आमतौर पर तेज़ और केवल कभी-कभी धीमे होते हैं, अंतिम परिणाम सीधे लौटाने पर विचार करें जब काम एक छोटी खिड़की में समाप्त हो और वरना एक operation; RFC 7240 का `Prefer: respond-async` clients को व्यक्त करने देता है कि वे कौन सा व्यवहार चाहते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शुरुआतों को idempotent बनाएँ।** एक idempotency key या client-चुनी operation ID स्वीकार करें; आरंभ कॉल पर time out होने वाला एक client इसे retry करेगा।
- **response type को synchronous वाले के समान रखें।** अगर एक method सीधे एक `ExportResponse` लौटा सकता था, तो operation का `response` ठीक वही type होना चाहिए।
- **metadata को type करें।** दस्तावेज़ित करें कि हर method कौन से प्रगति fields रिपोर्ट करता है। सामान्य “प्रतिशत पूर्ण” अक्सर export की गई पंक्तियों जैसी domain प्रगति से कम उपयोगी है।
- **रद्दीकरण को सर्वोत्तम प्रयास मानें।** cancel कॉल एक अनुरोध दर्ज करती है; worker इसे सुरक्षित बिंदुओं पर जाँचता है। एक रद्द operation को एक रद्दीकरण त्रुटि के साथ done के रूप में रिपोर्ट करें, ताकि clients इसे सफलता से अलग कर सकें।
- **retention सेट करें।** समाप्त operations को एक दस्तावेज़ित अवधि (दिन, हमेशा नहीं) के लिए रखें और उसके बाद `404` लौटाएँ। समाप्त होने वाले download URLs response में होते हैं, जैसा उदाहरण में `expireTime` करता है।
- **अटके काम के लिए heartbeats उपयोग करें।** अगर एक worker समाप्त किए बिना मर जाता है, तो कुछ भी operation को done चिह्नित नहीं करता। एक heartbeat समय दर्ज करें और एक sweeper को उन operations को विफल या फिर से queue करने दें जिनका heartbeat पुराना है।
- **filters के साथ List उजागर करें।** “मेरे चलते exports दिखाएँ” एक आम support और UI ज़रूरत है; `done` पर एक filter के साथ operations list करें और उन्हें paginate करें।
- **परिणाम से link करें।** आरंभिक response से operation तक एक [HATEOAS](../hateoas/) link, या Azure शैली में एक HTTP `Operation-Location` header, clients को URL बनाने से बचाता है।
- **एक नकली घड़ी और एक in-memory store के साथ परखें।** worker को क़दम दर क़दम चलाएँ और उन operation states के अनुक्रम को assert करें जो client देखेगा।

## ज्ञात उपयोग

- गूगल क्लाउड एपीआई धीमे methods से `google.longrunning.Operation` लौटाते हैं और `GetOperation`, `ListOperations`, `CancelOperation`, `DeleteOperation`, और `WaitOperation` उजागर करते हैं, जैसा AIP-151 में निर्दिष्ट है।
- एज़्योर रिसोर्स मैनेजर एक status संसाधन की ओर इशारा करते `Azure-AsyncOperation` या `Location` headers के साथ `202 Accepted` या `201 Created` लौटाता है जिसे clients poll करते हैं।
- एडब्ल्यूएस सर्विसें धीमे काम के लिए task और job संसाधन उजागर करती हैं, उदाहरण के लिए Amazon Transcribe transcription jobs और AWS CloudFormation stack events, ID द्वारा poll किए।
- कुबेरनेटीज़ API एक अलग रास्ता लेता है: clients एक इच्छित-state संसाधन बनाते हैं और इसके `status` को अभिसरित होते देखते हैं, जो ऊपर वर्णित नियमित-संसाधन विकल्प है।

## संबंधित पैटर्न

- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): सामान्य HTTP तंत्र (स्वीकार करें, फिर एक status endpoint poll करें) जिसे यह पैटर्न मानक methods वाले एक typed operation संसाधन में मानकीकृत करता है।
- [वेबहुक](../वेबहुक/): client को poll कराने के बजाय पूर्णता को इस तक धकेलता है; अक्सर operations के साथ दिया जाता है।
- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/): operations मानक Get, List, और Delete methods और एक Cancel custom method वाले संसाधन हैं।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): आरंभिक कॉल को retry करने के लिए सुरक्षित बनाता है।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): एक साथ कई clients के लिए polling schedule फैलना चाहिए, synchronize नहीं।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): in-process समकक्ष, एक ऐसे परिणाम का handle जो अभी उपलब्ध नहीं।
- [टाइमआउट](../टाइमआउट/): client की प्रतीक्षा समय-सीमा operation के अपने जीवनकाल से अलग है।
- [HATEOAS](../hateoas/): links clients को operation की ओर और, पूरा होने पर, इसके परिणाम की ओर इशारा कर सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Google, “AIP-151: Long-running operations”, API Improvement Proposals। <https://google.aip.dev/151>
- Microsoft, “Asynchronous Request-Reply pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Microsoft, “Microsoft REST API Guidelines”, long-running operations पर Azure मार्गदर्शन सहित। <https://github.com/microsoft/api-guidelines>
- JJ Geewax, *API Design Patterns*, Manning, 2021। long-running operations पर एक अध्याय है। <https://www.manning.com/books/api-design-patterns>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022। `202 Accepted` और `Retry-After` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc9110>
- James M. Snell, “Prefer Header for HTTP”, RFC 7240, IETF, 2014। `respond-async` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc7240>
- Microsoft, “Web API design best practices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, “Polling (computer science)”। <https://en.wikipedia.org/wiki/Polling_(computer_science)>

---
title: हैंडशेकिंग
slug: हैंडशेकिंग
category: resilience
kind: pattern
summary: एक सर्वर को अपने clients को, काम भेजने से पहले, बताने दें कि क्या वह उस काम को ले सकता है, ताकि callers एक व्यस्त सर्वर पर ढेर लगाने के बजाय प्रतीक्षा करें या कहीं और जाएँ।
aliases:
  - हैंडशेकिंग
  - क्षमता हैंडशेक
  - प्रवेश हैंडशेक
  - Handshaking
  - Capacity Handshake
  - Admission Handshake
tags:
  - flow-control
  - overload
  - distributed-systems
  - stability
related:
  - बैकप्रेशर
  - लोड-शेडिंग
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - सर्किट-ब्रेकर
  - क्यू-आधारित-लोड-लेवलिंग
  - रीट्राई
---
# हैंडशेकिंग

## सारांश

हैंडशेकिंग client और सर्वर के बीच एक छोटा आदान-प्रदान जोड़ता है जिसमें सर्वर संकेत देता है कि वह अधिक काम के लिए तैयार है या नहीं। एक व्यस्त सर्वर सस्ते में “अभी नहीं” कहता है, इससे पहले कि client ने ऐसे request पर संसाधन लगाए हों जिसे सर्वर धीरे या बिल्कुल नहीं परोसेगा। Michael Nygard इसे *Release It!* में एक स्थिरता पैटर्न के रूप में वर्णित करते हैं जो एक सर्वर को अपने callers के सहयोग से अपना कार्यभार throttle करके स्वयं की रक्षा करने देता है।

## अन्य नाम

क्षमता हैंडशेक (capacity handshake) या प्रवेश हैंडशेक (admission handshake)। protocols में एक [handshake](https://en.wikipedia.org/wiki/Handshake_(computing)) का सामान्य विचार कहीं पुराना है: serial लाइनों ने ठीक इसी उद्देश्य के लिए hardware handshaking (RTS/CTS) उपयोग किया, ताकि एक प्रेषक एक प्राप्तकर्ता को न दबाए।

## उद्देश्य

एक सर्वर को काम जल्दी और सस्ते में अस्वीकार करने या टालने का एक तरीक़ा दें, और clients को एक विश्वसनीय संकेत दें जिस पर वे कार्य कर सकें, ताकि एक अस्थायी रूप से संतृप्त सर्वर दबने के बजाय बचा रहे, और callers अपना समय उन सर्वरों पर लगाएँ जो वास्तव में उनकी मदद कर सकते हैं।

## समस्या

एक दस्तावेज़ रूपांतरण सर्विस अपलोड की गई office फ़ाइलों को PDFs में बदलती है। हर रूपांतरण बहुत memory उपयोग करता है, इसलिए हर worker सुरक्षित रूप से एक साथ चार रूपांतरण चला सकता है। छह workers का एक pool एक load balancer के पीछे बैठता है जो requests को round robin बाँटता है।

एक ग्राहक 3,000 दस्तावेज़ों का एक थोक import शुरू करता है। load balancer ख़ुशी से हर worker को uploads भेजता रहता है, चाहे वह कितना भी व्यस्त हो। हर upload एक 20 MB फ़ाइल है। पहले से चार रूपांतरण चला रहा एक worker पाँचवाँ upload स्वीकार करता है, उसे memory में buffer करता है, कतार में लगाता है, फिर छठा, फिर दसवाँ। इसकी memory चढ़ती है, garbage collection विराम लंबे होते हैं, रूपांतरण धीमे होते हैं, और अंततः प्रक्रिया memory ख़त्म होने के कारण मारी जाती है, अपना प्रगति-में काम साथ लेकर। load balancer worker को अस्वस्थ चिह्नित करता है, और उसका ट्रैफ़िक हिस्सा बचे पाँच पर पड़ता है, जो अब और भी व्यस्त हैं।

सर्वर के पास 20 MB प्राप्त करने से पहले “मैं भरा हूँ” कहने का कोई तरीक़ा नहीं था। client के पास पूछने का कोई तरीक़ा नहीं था। उपलब्ध एकमात्र संकेत timeouts और crashes थे, जो देर से और महँगे आते हैं। चूँकि अधिकांश सर्विसें HTTP उपयोग करती हैं, कोई अंतर्निहित handshake नहीं है: एक सर्वर एक request को उसे प्राप्त करना शुरू करने के बाद ही अस्वीकार कर सकता है।

## संदर्भ और प्रभावी कारक

- **क्षमता सीमित है और बदलती है।** एक सर्वर की वास्तविक क्षमता वर्तमान काम, memory, और निर्भरताओं पर निर्भर है, केवल एक स्थैतिक कॉन्फ़िगरेशन पर नहीं।
- **देर से अस्वीकार करना महँगा है।** जब तक एक सर्वर एक request अस्वीकार करता है, वह पहले से connection स्वीकार कर चुका, headers और शायद body पढ़ चुका, और उस पर memory ख़र्च कर चुका।
- **clients के पास अक्सर विकल्प होते हैं।** एक और worker, एक और region, या बस कुछ सेकंड प्रतीक्षा ठीक हो सकती है, काश client जानता।
- **अतिरिक्त round trips latency ख़र्च करते हैं।** हर छोटे request से पहले एक handshake एक protocol की बातूनीपन दोगुनी करता है।
- **संकेत बासी हो सकते हैं।** सर्वर के “हाँ” कहने और client के काम भेजने के बीच, सर्वर भर सकता है।
- **clients को सहयोग करना होगा।** एक संकेत केवल तभी उपयोगी है जब callers उसका सम्मान करें; एक असहयोगी client उसे अनदेखा कर सकता है।

## समाधान

सर्वर को तत्परता व्यक्त करने का एक सस्ता तरीक़ा दें, और clients को उससे परामर्श करना और उसका सम्मान करना सिखाएँ। handshake कई रूप ले सकता है, सबसे मज़बूत से सबसे कमज़ोर तक:

- **स्पष्ट आरक्षण।** client एक slot माँगता है (“क्या मैं एक 20 MB रूपांतरण job भेज सकता हूँ?”)। सर्वर एक अल्पकालिक आरक्षण token देता है या एक पुनःप्रयास संकेत के साथ अस्वीकार करता है। फिर client token के साथ काम भेजता है।
- **Protocol-स्तर वार्ता।** HTTP का `Expect: 100-continue` header एक client को केवल headers भेजने, सर्वर के अंतरिम `100 Continue` की प्रतीक्षा करने, और केवल सर्वर के सहमत होने पर body भेजने देता है। अन्यथा सर्वर कोई body स्थानांतरित होने से पहले एक त्रुटि स्थिति, जैसे `503`, से उत्तर दे सकता है।
- **तत्परता संकेतन।** सर्वर अपनी स्थिति एक readiness endpoint के ज़रिए प्रकाशित करता है जिसे load balancers और orchestrators poll करते हैं, संतृप्त रहने के दौरान उसे rotation से हटाते हुए।
- **मार्गदर्शन के साथ अस्वीकृति।** जब उसे अस्वीकार करना ही हो, तो सर्वर `503 Service Unavailable` या `429 Too Many Requests` के साथ तेज़ी से उत्तर देता है, साथ में एक `Retry-After` header जो client को बताता है कि फिर कब कोशिश करनी है।

प्रतिभागी हैं:

- **सर्वर (प्रदाता)**: अपनी क्षमता जानता है और तय करता है कि काम स्वीकार करना है या नहीं।
- **प्रवेश नियंत्रक**: सर्वर के अंदर, वर्तमान भार और आरक्षण ट्रैक करता है, और handshake requests का उत्तर देता है।
- **Client (caller)**: महँगा काम भेजने से पहले पूछता है, और अस्वीकृतियों और पुनःप्रयास संकेतों का सम्मान करता है।
- **मध्यस्थ**: load balancers और orchestrators जो तत्परता संकेत पढ़ते हैं और उसके अनुसार route करते हैं।

हैंडशेकिंग एक सहयोगी अनुबंध है। यह [लोड शेडिंग](../लोड-शेडिंग/) जैसे सर्वर-पक्ष बचावों को नहीं बदलता, जो संकेत अनदेखा करने वाले clients के लिए फिर भी मौजूद होने चाहिए। इसका मूल्य यह है कि अच्छे व्यवहार वाले clients वह काम भेजना बंद करते हैं जो गिराया जाता, इसलिए सर्वर कम गिराता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Import client
    participant W1 as Worker 1 (full)
    participant W2 as Worker 2
    C->>W1: POST /v1/slots {sizeBytes}
    W1-->>C: 503 Retry-After: 5
    C->>W2: POST /v1/slots {sizeBytes}
    W2-->>C: 201 {slotId, expiresInMs: 10000}
    C->>W2: PUT /v1/jobs/{slotId} (20 MB body)
    W2-->>C: 202 Accepted
    Note over W1: readiness probe returns 503 while full
```

client worker 1 से एक slot माँगता है, और worker 1 पाँच सेकंड में वापस आने के संकेत के साथ तुरंत अस्वीकार करता है। कोई फ़ाइल upload नहीं हुई, इसलिए अस्वीकृति की लागत लगभग कुछ नहीं थी। client worker 2 को आज़माता है, जो दस सेकंड में समाप्त होने वाला एक slot देता है, और client slot पहचानकर्ता के साथ उस worker पर दस्तावेज़ upload करता है। इस बीच, worker 1 का readiness endpoint भी “तैयार नहीं” रिपोर्ट करता है, इसलिए load balancer उसके ख़ाली होने तक उसे नया ट्रैफ़िक भेजना बंद करता है।

## उदाहरण

सर्वर पक्ष एक प्रवेश नियंत्रक रखता है जो चल रहे jobs और बकाया आरक्षण गिनता है। आरक्षण समाप्त होते हैं, इसलिए एक client जो पूछता है और कभी आगे नहीं बढ़ता क्षमता को बंधक नहीं रख सकता।

```typescript
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

class AdmissionController {
  private running = 0;
  private readonly reservations = new Map<string, number>(); // slotId -> expiresAt

  constructor(private readonly maxConcurrent: number, private readonly reservationTtlMs: number) {}

  private purgeExpired(now: number): void {
    for (const [id, expiresAt] of this.reservations) if (expiresAt <= now) this.reservations.delete(id);
  }

  get committed(): number {
    this.purgeExpired(Date.now());
    return this.running + this.reservations.size;
  }

  reserve(): string | undefined {
    if (this.committed >= this.maxConcurrent) return undefined;
    const id = randomUUID();
    this.reservations.set(id, Date.now() + this.reservationTtlMs);
    return id;
  }

  /** Converts a reservation into a running job; false if it expired or never existed. */
  claim(slotId: string): boolean {
    this.purgeExpired(Date.now());
    if (!this.reservations.delete(slotId)) return false;
    this.running++;
    return true;
  }

  release(): void {
    this.running = Math.max(0, this.running - 1);
  }

  /** Rough wait estimate for Retry-After, in seconds. */
  retryAfterSeconds(averageJobSeconds: number): number {
    return Math.max(1, Math.ceil(averageJobSeconds / this.maxConcurrent));
  }
}

const admission = new AdmissionController(4, 10_000);

function refuse(res: ServerResponse, retryAfter: number): void {
  res.writeHead(503, { "retry-after": String(retryAfter), "content-type": "application/json" });
  res.end(JSON.stringify({ error: "at_capacity" }));
}

createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health/ready") {
    const ready = admission.committed < 4;
    res.writeHead(ready ? 200 : 503).end(ready ? "ready" : "busy");
    return;
  }

  if (req.method === "POST" && url.pathname === "/v1/slots") {
    const slotId = admission.reserve();
    if (!slotId) return refuse(res, admission.retryAfterSeconds(12));
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ slotId, expiresInMs: 10_000 }));
    return;
  }

  const job = url.pathname.match(/^\/v1\/jobs\/([0-9a-f-]{36})$/);
  if (req.method === "PUT" && job) {
    if (!admission.claim(job[1])) return refuse(res, 1); // stale or missing slot: ask again
    try {
      const document = await readBody(req, 50 * 1024 * 1024);
      const jobId = await enqueueConversion(document); // conversion runs elsewhere and calls release()
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ jobId }));
    } catch (error) {
      admission.release();
      res.writeHead(400).end(String(error));
    }
    return;
  }

  res.writeHead(404).end();
}).listen(8080);

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("document too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

declare function enqueueConversion(document: Buffer): Promise<string>;
```

client हर upload से पहले handshake करता है। यह workers को यादृच्छिक क्रम में आज़माता है, सभी के व्यस्त होने पर `Retry-After` का सम्मान करता है, और अपनी समय-सीमा पार होने वाली हो तो हार मानता है।

```typescript
interface SlotGrant { slotId: string; expiresInMs: number }

export class ConversionClient {
  constructor(private readonly workers: readonly string[]) {}

  async submit(document: ArrayBuffer, deadlineMs = 60_000): Promise<string> {
    const giveUpAt = Date.now() + deadlineMs;

    while (Date.now() < giveUpAt) {
      let shortestWaitSeconds = Number.POSITIVE_INFINITY;

      for (const worker of shuffle(this.workers)) {
        const handshake = await fetch(`${worker}/v1/slots`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sizeBytes: document.byteLength }),
          signal: AbortSignal.timeout(500),
        }).catch(() => undefined); // unreachable worker: try the next

        if (handshake?.status === 201) {
          const { slotId } = (await handshake.json()) as SlotGrant;
          const upload = await fetch(`${worker}/v1/jobs/${slotId}`, {
            method: "PUT",
            body: document,
            signal: AbortSignal.timeout(30_000),
          });
          if (upload.status === 202) return ((await upload.json()) as { jobId: string }).jobId;
          if (upload.status !== 503) throw new Error(`upload to ${worker} failed: ${upload.status}`);
        }

        const retryAfter = Number(handshake?.headers.get("retry-after") ?? "1");
        shortestWaitSeconds = Math.min(shortestWaitSeconds, Number.isFinite(retryAfter) ? retryAfter : 1);
      }

      const waitMs = Math.min(shortestWaitSeconds * 1_000, giveUpAt - Date.now());
      if (waitMs <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs * (0.8 + Math.random() * 0.4)));
    }
    throw new Error("all conversion workers are at capacity; try again later");
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const client = new ConversionClient(["http://convert-1.internal:8080", "http://convert-2.internal:8080"]);
const report = await fetch("https://files.example.com/q3-report.docx");
const jobId = await client.submit(await report.arrayBuffer());
console.log(`queued conversion ${jobId}`);
```

आरक्षण की लागत एक छोटा request है। बदले में, एक भरा worker कभी ऐसी 20 MB body प्राप्त नहीं करता जिसे वह प्रोसेस नहीं कर सकता, client अपने uploads को जगह वाले workers में फैलाता है, और jitter वाली प्रतीक्षा कई clients को एक साथ पुनःप्रयास करने से रोकती है।

## कब उपयोग करें

- payload आकार या प्रोसेसिंग लागत में महँगे requests, जहाँ एक देर की अस्वीकृति दोनों पक्षों पर बहुत काम बर्बाद करती है।
- कठोर, ज्ञात समवर्तिता सीमाओं वाले सर्वर: रूपांतरण workers, GPU inference सर्वर, batch प्रोसेसर, डेटाबेस connection-बद्ध सर्विसें।
- समतुल्य workers के pools जहाँ पहला मना करे तो एक client दूसरा चुन सकता है।
- आंतरिक सिस्टम जहाँ आप client और सर्वर दोनों नियंत्रित करते हैं, इसलिए सहयोग की गारंटी हो सकती है।
- load balancer और orchestrator एकीकरण, वास्तविक संतृप्ति दर्शाने वाले readiness endpoints के ज़रिए।

## कब उपयोग न करें

- सस्ते, छोटे requests जहाँ handshake की लागत request जितनी ही होगी। इसके बजाय तेज़ `503` या `429` responses पर भरोसा करें।
- अविश्वसनीय clients वाले सार्वजनिक APIs जो संकेत अनदेखा कर सकते हैं। [रेट लिमिटिंग](../रेट-लिमिटिंग/) और [लोड शेडिंग](../लोड-शेडिंग/) से सर्वर-पक्ष सीमाएँ लागू करें; हैंडशेकिंग अधिक से अधिक सलाहकारी हो सकता है।
- निरंतर प्रवाह वाले streaming सिस्टम, जहाँ credits या माँग संकेतों के ज़रिए [बैकप्रेशर](../बैकप्रेशर/) प्रति-item वार्ता से बेहतर फ़िट है।
- latency-महत्वपूर्ण पथ जहाँ एक अतिरिक्त round trip बजट तोड़ता है।
- जब काम को बस टिकाऊ रूप से कतार में लगाकर बाद में प्रोसेस किया जा सकता है; [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) बिना वार्ता के दर को अलग करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्वर काम को सस्ते में अस्वीकार करते हैं, संसाधन ख़र्च होने से पहले | काम की प्रति इकाई एक अतिरिक्त round trip |
| clients जल्दी सीखते हैं कि प्रतीक्षा करें या कहीं और जाएँ | काम आने तक संकेत बासी हो सकते हैं |
| व्यस्त सर्वरों की रक्षा करता है ताकि वे ख़ाली होकर उबर सकें | client सहयोग चाहिए; दुष्ट clients इसे दरकिनार करते हैं |
| load balancers को एक अर्थपूर्ण तत्परता संकेत देता है | आरक्षण स्टेट जोड़ते हैं जिसे सही ढंग से समाप्त होना चाहिए |
| पुनःप्रयास संकेत पुनःप्रयासों को समय में फैलाते हैं | तत्परता का उतार-चढ़ाव ट्रैफ़िक को सर्वरों के बीच दोलन करा सकता है |

केंद्रीय तनाव सहयोग और प्रवर्तन के बीच है। हैंडशेकिंग इसलिए काम करता है क्योंकि दोनों पक्ष एक protocol पर सहमत हैं, और यह एक सर्वर को महँगा हिस्सा शुरू होने से पहले ना कहने देता है। लेकिन कोई भी संकेत बासी हो सकता है, और कोई भी client उसे अनदेखा कर सकता है। handshake को बचाव की विनम्र पहली पंक्ति मानें, और विनम्रता विफल होने के लिए सर्वर पर सीमाएँ लागू करते रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आरक्षण समाप्त करें।** एक दिया slot time out होना चाहिए, वरना handshake और upload के बीच crash होने वाला एक client क्षमता लीक करता है। TTL छोटा रखें, कुछ सेकंड से दसियों सेकंड।
- **आगमन पर फिर जाँचें।** एक आरक्षण के साथ भी, सर्वर को काम आने पर क्षमता सत्यापित करनी चाहिए और अस्वीकार करने को तैयार रहना चाहिए।
- **तत्परता के साथ सावधान रहें।** readiness जाँचों को संतृप्ति रिपोर्ट करनी चाहिए, downstream निर्भरताओं की विफलताएँ नहीं। अन्यथा एक धीमा डेटाबेस हर instance को एक साथ rotation से बाहर करता है।
- **हिस्टेरेसिस जोड़ें।** मान लीजिए, क्षमता के 100% पर “तैयार नहीं” और केवल 75% से नीचे फिर “तैयार” रिपोर्ट करें, ताकि instances rotation में अंदर-बाहर न झूलें।
- **jitter के साथ `Retry-After` का सम्मान करें।** clients जो सभी ठीक संकेतित सेकंड पर पुनःप्रयास करते हैं एक नया उछाल बनाते हैं। [रीट्राई](../रीट्राई/) और [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) देखें।
- **`Expect: 100-continue` पर विचार करें।** HTTP uploads के लिए यह एक अलग endpoint के बिना एक हल्का handshake देता है, हालाँकि proxy और सर्वर समर्थन भिन्न है, इसलिए पूरा पथ टेस्ट करें।
- **पड़ोसियों में भेद करें।** [थ्रॉटलिंग](../थ्रॉटलिंग/) सीमित करता है कि एक उपभोक्ता समय के साथ कितना उपयोग कर सकता है; [रेट लिमिटिंग](../रेट-लिमिटिंग/) एक प्रति-client request दर लागू करता है; [बैकप्रेशर](../बैकप्रेशर/) एक stream के ज़रिए क्षमता संकेत निरंतर प्रसारित करता है; [लोड शेडिंग](../लोड-शेडिंग/) काम आने के बाद गिराता है। हैंडशेकिंग काम भेजे जाने से पहले का स्पष्ट “क्या मैं भेज सकता हूँ?” है।
- **इसे एक circuit breaker के साथ जोड़ें।** client पर एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) विफलताओं पर प्रतिक्रिया करता है; एक handshake क्षमता पर प्रतिक्रिया करता है। साथ में वे सर्वर के टूटे होने और सर्वर के केवल व्यस्त होने दोनों को ढकते हैं।

## ज्ञात उपयोग

- माइकल Nygard की *Release It!* हैंडशेकिंग को एक स्थिरता पैटर्न के रूप में वर्णित करती है और HTTP सर्विसों के लिए एक व्यावहारिक रूप के रूप में load balancers द्वारा परामर्शित health checks सुझाती है।
- एचटीटीपी का `Expect: 100-continue` तंत्र, RFC 9110 में परिभाषित, एक सर्वर को client के body भेजने से पहले एक request अस्वीकार करने देता है।
- टीसीपी और HTTP/2 protocol में प्राप्तकर्ता-चालित flow control बनाते हैं, विज्ञापित windows के साथ जो सीमित करते हैं कि एक प्रेषक कितना भेज सकता है।
- क्यूबरनेटीज़ readiness probes एक pod को सर्विस endpoints से हटाते हैं जब तक वह रिपोर्ट करता है कि वह तैयार नहीं।
- सीरियल संचार का RTS/CTS hardware handshaking प्राप्तकर्ता का buffer भरा होने पर एक प्रेषक को रोकता है।

## संबंधित पैटर्न

- [बैकप्रेशर](../बैकप्रेशर/): निरंतर, stream-उन्मुख क्षमता संकेतन; हैंडशेकिंग प्रति-request और स्पष्ट है।
- [लोड शेडिंग](../लोड-शेडिंग/): सर्वर-पक्ष प्रवर्तन जो clients के handshake अनदेखा करने पर ज़रूरी रहता है।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): समय के साथ संसाधन उपयोग सीमित करता है; एक handshake अभी की क्षमता के बारे में पूछता है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): वर्तमान सर्वर भार की परवाह किए बिना प्रति client एक निश्चित request दर लागू करता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): readiness endpoint एक तरीक़ा है जिससे एक सर्वर अपना handshake संकेत प्रकाशित करता है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): विफलता पर client-पक्ष प्रतिक्रिया, सर्वर के क्षमता संकेत का पूरक।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): एक विकल्प जो वार्ता के बजाय एक टिकाऊ कतार में उछाल सोखता है।
- [रीट्राई](../रीट्राई/): clients को `Retry-After` संकेतों पर कैसे कार्य करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018, अध्याय “Stability Patterns”, खंड “Handshaking”। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, 2022, `Expect`, `503 Service Unavailable`, और `Retry-After` पर खंड। <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham और R. Fielding, “Additional HTTP Status Codes”, RFC 6585, 2012, जो `429 Too Many Requests` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc6585>
- M. Thomson और C. Benfield (संपादक), “HTTP/2”, RFC 9113, 2022, flow control पर खंड। <https://www.rfc-editor.org/rfc/rfc9113>
- Kubernetes दस्तावेज़ीकरण, “Configure Liveness, Readiness and Startup Probes”। <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Microsoft, “Throttling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Wikipedia, “Flow control (data)”। <https://en.wikipedia.org/wiki/Flow_control_(data)>

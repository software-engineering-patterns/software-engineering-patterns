---
title: वेबहुक
slug: वेबहुक
category: api-design
kind: pattern
summary: clients को एक URL पंजीकृत करने दें, और जब भी उनकी परवाह वाली कोई घटना हो तो server को उस पर एक HTTP अनुरोध भेजने दें, ताकि वे polling के बिना बदलावों के बारे में जानें।
aliases:
  - वेबहुक
  - वेब हुक
  - एचटीटीपी कॉलबैक
  - रिवर्स एपीआई
  - Webhook
  - Web hook
  - HTTP callback
  - Reverse API
tags:
  - api
  - events
  - http
  - integration
  - security
related:
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - पब्लिश-सब्सक्राइब-चैनल
  - पोलिंग-कंज़्यूमर
  - आइडेम्पोटेंट-रिसीवर
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - डेड-लेटर-चैनल
  - api-वर्ज़निंग
---
# वेबहुक

## सारांश

एक webhook एक उपयोगकर्ता-परिभाषित HTTP callback है। एक client एक URL और वे event प्रकार पंजीकृत करता है जो यह चाहता है; जब उनमें से एक घटना होती है, server उस URL पर इसका वर्णन करता एक हस्ताक्षरित HTTP `POST` भेजता है। client polling के बिना सेकंडों में बदलावों के बारे में पता लगाता है, और server traffic केवल तब भेजता है जब वास्तव में कुछ हुआ।

## अन्य नाम

वेब हुक (Web hook); HTTP callback; HTTP पर push अधिसूचना। Standard Webhooks विनिर्देश webhooks को एक प्रकार के “reverse API” के रूप में वर्णित करता है, क्योंकि प्रदाता उपभोक्ता को बुलाता है न कि उल्टा।

## उद्देश्य

बाहरी सिस्टमों को घटनाओं के होते ही सूचित करें, संगठनात्मक सीमाओं के पार, उन HTTP endpoints से अधिक कुछ उपयोग किए बिना जिन्हें दोनों पक्ष पहले से चलाना जानते हैं।

## समस्या

एक online store एक भुगतान प्रदाता उपयोग करता है। जब एक ग्राहक bank transfer से भुगतान करता है, पैसा घंटों या दिनों बाद आता है। store को जानना है कि यह कब आता है, ताकि यह order ship कर सके।

पहला integration poll करता है। हर मिनट एक job store के 3,000 लंबित भुगतानों में से हर एक के लिए `GET /v1/payments?status=pending` बुलाता है। यह प्रति दिन 4.3 million अनुरोध हैं, जिनमें से लगभग सभी “अभी भी लंबित” लौटाते हैं। प्रदाता store की दर-सीमा करता है, इसलिए job पीछे रह जाता है, और ग्राहक भुगतान के बाद अपने order के ship होने के लिए एक घंटे तक प्रतीक्षा करते हैं। प्रदाता के 200,000 merchants से गुणा करें और प्रदाता अपनी API क्षमता का अधिकांश “कोई बदलाव नहीं” का उत्तर देने में ख़र्च कर रहा है।

[Polling](https://en.wikipedia.org/wiki/Polling_(computer_science)) बदलाव खोजने का बोझ उस पक्ष पर डालता है जो नहीं जानता कि बदलाव कब होता है। प्रदाता ठीक वह क्षण जानता है जब एक transfer निपटता है; store नहीं। प्रदाता को ऐसा कहना चाहिए।

## संदर्भ और प्रभावी कारक

- **polls की तुलना में घटनाएँ दुर्लभ हैं।** अधिकांश polling अनुरोध कुछ नया नहीं लौटाते, दोनों पक्षों पर क्षमता बर्बाद करते हुए।
- **latency मायने रखती है।** ग्राहक नोटिस करते हैं जब एक order भुगतान के एक मिनट के बजाय एक घंटे बाद ship होता है।
- **उपभोक्ता खुले internet पर है।** यह एक अलग संगठन है, अपने firewall के पीछे, अपने uptime के साथ, और प्रदाता के message broker तक कोई पहुँच नहीं।
- **HTTP सार्वभौमिक है।** हर platform एक HTTP अनुरोध प्राप्त कर सकता है; कम उपभोक्ता अपने उपयोग किए हर प्रदाता के लिए एक broker client चलाएँगे।
- **कोई भी एक HTTP अनुरोध भेज सकता है।** उपभोक्ता को एक वास्तविक घटना को एक जाली या दोहराई से अलग बताने में सक्षम होना चाहिए।
- **उपभोक्ता विफल होते हैं।** endpoints बंद होते हैं, deploy होते हैं, time out होते हैं, और त्रुटियाँ लौटाते हैं। delivery को घटनाएँ खोए बिना या लौटने पर उपभोक्ता को बाढ़ में डुबोए बिना उससे बचना चाहिए।

## समाधान

प्रदाता एक subscription API और एक delivery सिस्टम प्रदान करता है। उपभोक्ता एक endpoint URL पंजीकृत करते हैं, event प्रकार चुनते हैं, और एक signing secret प्राप्त करते हैं। जब एक घटना होती है, प्रदाता इसे टिकाऊ रूप से दर्ज करता है, फिर इसे एक HTTP `POST` के साथ हर मेल खाते endpoint पर पहुँचाता है, हर delivery पर हस्ताक्षर करता है, और एक backoff schedule पर विफलताओं को retry करता है। उपभोक्ता हस्ताक्षर सत्यापित करते हैं, event ID से deduplicate करते हैं, एक `2xx` status के साथ जल्दी स्वीकार करते हैं, और asynchronously संसाधित करते हैं।

प्रतिभागी हैं:

- **Webhook subscription**: endpoint URL, subscribed event प्रकार, signing secret, और status (सक्रिय, अक्षम)।
- **Event**: एक अद्वितीय ID, `payment.succeeded` जैसे एक प्रकार, एक timestamp, और एक payload वाला एक अपरिवर्तनीय record।
- **Dispatcher**: नई घटनाएँ पढ़ता है, उन्हें subscriptions में फैलाता है, और deliveries निर्धारित करता है।
- **Delivery attempt**: हस्ताक्षर headers के साथ एक HTTP अनुरोध, इसका response status, और अगले retry का समय।
- **Receiver**: उपभोक्ता का endpoint, जो सत्यापित, deduplicate, enqueue, और स्वीकार करता है।

Standard Webhooks विनिर्देश वर्तमान प्रथा को संहिताबद्ध करता है। हर delivery `webhook-id` (retries में स्थिर), `webhook-timestamp` (Unix सेकंड), और `webhook-signature` वहन करती है, जो `id.timestamp.body` पर एक [HMAC](https://en.wikipedia.org/wiki/HMAC)-SHA256 है, base64 में encoded और एक संस्करण के साथ prefixed, जैसे `v1,K5oZ...`। timestamp पर हस्ताक्षर करना receivers को पुराने अनुरोध अस्वीकार करने देता है और इस तरह [replay attacks](https://en.wikipedia.org/wiki/Replay_attack) को रोकता है।

Jeff Lindsay ने 2007 में यह शब्द गढ़ा, एक उपयोगकर्ता-प्रदत्त callback के programming विचार से “hook” उधार लेते हुए। एक webhook बस वह callback है, internet के पार बुलाया गया।

## संरचना

```mermaid
sequenceDiagram
    participant Co as Consumer
    participant P as Provider API
    participant O as Event outbox
    participant D as Dispatcher
    participant R as Consumer endpoint
    Co->>P: POST /webhookEndpoints {url, events}
    P-->>Co: {id, secret}
    Note over P,O: later, a payment settles
    P->>O: insert event (same transaction as state change)
    D->>O: read new events
    D->>R: POST signed event (attempt 1)
    R-->>D: 503
    D->>R: POST signed event (attempt 2, after backoff)
    R->>R: verify, dedupe, enqueue
    R-->>D: 204
```

प्रदाता घटना को state बदलाव के समान डेटाबेस transaction में लिखता है, [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) पैटर्न का उपयोग करते हुए, इसलिए एक घटना कभी नहीं खोती और कभी rollback हुए बदलाव के लिए नहीं भेजी जाती। dispatcher asynchronously पहुँचाता है और [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के साथ retry करता है। क्योंकि एक retry ऐसी delivery के बाद आ सकता है जो वास्तव में सफल हुई लेकिन time out हुई, उपभोक्ता कम से कम एक बार delivery देखता है और उसे एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) होना चाहिए।

## उदाहरण

प्रदाता पक्ष हस्ताक्षर करता है और पहुँचाता है, हर प्रयास दर्ज करते हुए और अगले retry की गणना करते हुए। secret प्रति endpoint संग्रहीत होता है, कभी उपभोक्ताओं में साझा नहीं।

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface WebhookEvent {
  id: string; // "evt_..." stable across retries
  type: string; // "payment.succeeded"
  createdAt: Date;
  data: Record<string, unknown>;
}

interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string; // "whsec_" + base64 key
  eventTypes: ReadonlySet<string>;
  disabled: boolean;
}

interface DeliveryResult {
  delivered: boolean;
  status?: number;
  nextAttemptAt?: Date;
  giveUp: boolean;
}

// Roughly 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 10 h: about 27 hours in total.
const RETRY_SCHEDULE_MS = [5_000, 300_000, 1_800_000, 7_200_000, 18_000_000, 36_000_000, 36_000_000];

function signingKey(secret: string): Buffer {
  return Buffer.from(secret.replace(/^whsec_/, ""), "base64");
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", signingKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

export async function deliver(endpoint: WebhookEndpoint, event: WebhookEvent, attempt: number): Promise<DeliveryResult> {
  const body = JSON.stringify({ type: event.type, timestamp: event.createdAt.toISOString(), data: event.data });
  const timestamp = Math.floor(Date.now() / 1000); // signed per attempt, so retries carry a fresh timestamp

  let status: number | undefined;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "webhook-id": event.id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": sign(endpoint.secret, event.id, timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to unvetted hosts
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) return { delivered: true, status, giveUp: false };
  } catch {
    // network error or timeout: fall through to retry
  }

  const baseDelay = RETRY_SCHEDULE_MS[attempt];
  if (baseDelay === undefined) return { delivered: false, status, giveUp: true };
  const jittered = baseDelay * (0.8 + Math.random() * 0.4);
  return { delivered: false, status, giveUp: false, nextAttemptAt: new Date(Date.now() + jittered) };
}
```

उपभोक्ता इसे parse करने से पहले raw body सत्यापित करता है, पुराने timestamps अस्वीकार करता है, duplicates अनदेखा करता है, और वास्तविक काम करने से पहले स्वीकार करता है:

```typescript
const TOLERANCE_SECONDS = 5 * 60;

export class WebhookVerificationError extends Error {}

export function verify(secret: string, headers: Headers, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)): void {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isInteger(timestamp) || !signatures) {
    throw new WebhookVerificationError("Missing webhook headers");
  }
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  const expected = Buffer.from(sign(secret, id, timestamp, rawBody).slice("v1,".length), "base64");
  // The header may carry several signatures during secret rotation: "v1,abc v1,def".
  const matches = signatures.split(" ").some((candidate) => {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!matches) throw new WebhookVerificationError("No matching signature");
}

interface ProcessedEvents {
  // Returns false if the ID was already recorded.
  recordIfNew(eventId: string): Promise<boolean>;
}

interface JobQueue {
  enqueue(job: { eventId: string; type: string; data: unknown }): Promise<void>;
}

export function createWebhookReceiver(secret: string, processed: ProcessedEvents, queue: JobQueue) {
  return async function receive(request: Request): Promise<Response> {
    const rawBody = await request.text(); // verify the exact bytes that were signed
    try {
      verify(secret, request.headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError) return new Response(error.message, { status: 401 });
      throw error;
    }

    const eventId = request.headers.get("webhook-id")!;
    if (!(await processed.recordIfNew(eventId))) return new Response(null, { status: 204 }); // duplicate

    const event = JSON.parse(rawBody) as { type: string; data: unknown };
    await queue.enqueue({ eventId, type: event.type, data: event.data });
    return new Response(null, { status: 204 }); // acknowledge fast; process asynchronously
  };
}

// Usage in the store: ship the order once payment is confirmed.
declare const processedEvents: ProcessedEvents;
declare const jobs: JobQueue;
export const handlePaymentWebhook = createWebhookReceiver(
  process.env.PAYMENTS_WEBHOOK_SECRET ?? "",
  processedEvents,
  jobs,
);
```

दो विवरण अधिकांश वास्तविक-दुनिया webhook bugs को रोकते हैं। receiver raw पाठ सत्यापित करता है, क्योंकि JSON को parse और फिर से serialize करना whitespace और key क्रम बदलता है और हस्ताक्षर तोड़ता है। और receiver घटना के सुरक्षित रूप से enqueue होते ही स्वीकार करता है; shipping काम inline करना timeouts का जोखिम उठाएगा, जो retries ट्रिगर करते हैं, जो deduplication अनुपस्थित होने पर duplicate काम का कारण बनते हैं।

एक वास्तविक सिस्टम में, event ID दर्ज करना और job को enqueue करना परमाणु रूप से होना चाहिए (या उपभोक्ता को worker में फिर से dedupe करना चाहिए), ताकि दो चरणों के बीच एक crash एक घटना न गिराए।

## कब उपयोग करें

- बाहरी उपभोक्ताओं को लगभग real time में घटनाओं पर प्रतिक्रिया करनी है: भुगतान निपटे, repositories push हुईं, tickets अद्यतन हुए, दस्तावेज़ हस्ताक्षरित हुए।
- घटनाएँ उस आवृत्ति की तुलना में कम हैं जिससे उपभोक्ता अन्यथा poll करेंगे।
- उपभोक्ता दूसरे संगठन हैं जो एक HTTPS endpoint चला सकते हैं लेकिन आपके message broker से नहीं जुड़ेंगे।
- आप clients के poll किए बिना एक [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/) की पूर्णता की घोषणा करना चाहते हैं।
- आप एक platform चलाते हैं जहाँ integrations और automation (chat अधिसूचनाएँ, CI builds) एक बिक्री बिंदु हैं।

## कब उपयोग न करें

- उपभोक्ता आने वाला HTTP स्वीकार नहीं कर सकते, जैसे mobile apps, browser clients, और सख़्त firewalls के पीछे के सिस्टम। push अधिसूचनाएँ, server-sent events उपयोग करें, या उन्हें poll करने दें।
- दोनों पक्ष उसी infrastructure पर आपकी अपनी सर्विसें हैं। आपके broker पर एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) क्रम, replay, और back-pressure देता है जिनकी webhooks में कमी है।
- उपभोक्ताओं को सख़्त क्रम या एक पूर्ण, फिर से चलाने योग्य इतिहास चाहिए। webhooks क्रम से बाहर आते हैं और retries समाप्त होने के बाद समाप्त होते हैं; इसके बजाय, या साथ में, एक events API दें जिससे उपभोक्ता page कर सकें।
- event मात्रा बहुत ऊँची है (प्रति उपभोक्ता प्रति सेकंड हज़ारों)। एक streaming connection या batch feed प्रति घटना एक HTTP अनुरोध से दोनों पक्षों के लिए सस्ता है।
- उपभोक्ता वैसे भी केवल संसाधन फिर से fetch करेगा और latency मायने नहीं रखती; सशर्त अनुरोधों के साथ एक [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) संचालित करने में सरल हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिना बर्बाद polling के लगभग real-time अधिसूचना | उपभोक्ताओं को एक सार्वजनिक endpoint चलाना, सुरक्षित करना, और निगरानी करना होता है |
| किसी भी HTTP stack के साथ, संगठनों के पार काम करता है | कम से कम एक बार delivery उपभोक्ता पर deduplication मजबूर करती है |
| प्रदाता load घटनाओं के साथ बढ़ता है, उपभोक्ता गुणा poll दर के साथ नहीं | कोई क्रम गारंटी नहीं; घटनाएँ देर से या क्रम से बाहर आती हैं |
| उपभोग शुरू करना सरल | प्रदाताओं को retries, signing, logging, और endpoint प्रबंधन बनाना होता है |
| integrations और automation के लिए स्वाभाविक फिट | उपयोगकर्ता-प्रदत्त URLs पर बाहर जाने वाले अनुरोध प्रदाता के लिए एक सुरक्षा जोखिम हैं |

केंद्रीय तनाव transport की सरलता और गारंटियों की मज़बूती के बीच है। webhooks आकर्षक हैं क्योंकि वे बस HTTP हैं, लेकिन सादा HTTP आपको कोई क्रम, कोई replay, और कोई back-pressure नहीं देता। एक अच्छे webhook सिस्टम के बारे में सब कुछ विश्वसनीय ऊपर बना है: टिकाऊ outboxes, retries, हस्ताक्षर, idempotent receivers, और छूटी घटनाओं से उबरने के लिए एक events API। एक webhook को देखने का एक संकेत मानें, सत्य का स्रोत नहीं। कई मज़बूत उपभोक्ता एक पतला payload (event प्रकार और संसाधन ID) उपयोग करते हैं, फिर API के ज़रिए वर्तमान संसाधन state fetch करते हैं, जो क्रम और पुरानेपन दोनों से बचता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **server-side request forgery से बचाव करें।** एक उपभोक्ता-प्रदत्त URL आपके आंतरिक network की ओर इशारा कर सकता है। HTTPS की माँग करें, host को resolve करें और delivery समय पर (केवल पंजीकरण पर नहीं) निजी, loopback, और link-local पतों को अस्वीकार करें, और redirects का पालन न करें। [server-side request forgery](https://en.wikipedia.org/wiki/Server-side_request_forgery) देखें।
- **प्रति endpoint एक अद्वितीय secret उपयोग करें और rotation का समर्थन करें।** एक rotation खिड़की के दौरान पुराने और नए दोनों secrets से हस्ताक्षर करें, यही कारण है कि हस्ताक्षर header में कई मान हो सकते हैं।
- **हस्ताक्षरों की तुलना स्थिर समय में करें।** `timingSafeEqual` यह लीक करने से बचाता है कि कितने bytes मेल खाए।
- **retry करें, फिर अक्षम करें।** retry schedule समाप्त होने के बाद, घटना को पार्क करें (deliveries के लिए एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/)), endpoint मालिक को सूचित करें, और दिनों तक विफल होने वाले endpoints को अक्षम करें।
- **उपभोक्ताओं को उबरने का एक तरीक़ा दें।** एक delivery log, एक “फिर से भेजें” बटन, और एक events List endpoint उपभोक्ताओं को एक outage के बाद अंतराल भरने देते हैं।
- **payloads को version करें।** webhook payloads आपके अनुबंध का हिस्सा हैं; उन्हें उपभोक्ता के API संस्करण पर पिन करें, जैसा [API वर्ज़निंग](../api-वर्ज़निंग/) में वर्णित है।
- **payloads को छोटा रखें।** Standard Webhooks छोटे payloads की सिफ़ारिश करता है; बड़ा डेटा एक link के रूप में भेजें।
- **स्थानीय परीक्षण आसान बनाएँ।** एक test-event बटन, एक CLI जो घटनाओं को localhost पर आगे भेजता है, और एक प्रकाशित सत्यापन library दें, क्योंकि हस्ताक्षर bugs सबसे आम integration विफलता हैं।
- **मानक विकल्पों को जानें।** W3C WebSub सिफ़ारिश उसी callback विचार का उपयोग करते हुए सामग्री feeds के लिए subscription और सत्यापन को मानकीकृत करती है।

## ज्ञात उपयोग

- स्ट्राइप पंजीकृत endpoints पर `payment_intent.succeeded` जैसी हस्ताक्षरित घटनाएँ भेजता है, तीन दिनों तक retries और एक `Stripe-Signature` header के साथ।
- गिटहब webhooks repository, issue, और pull request घटनाएँ पहुँचाते हैं, `X-Hub-Signature-256` header में HMAC-SHA256 से हस्ताक्षरित।
- स्लैक के आने वाले और बाहर जाने वाले webhooks chat channels को बाहरी सिस्टमों से जोड़ते हैं।
- शॉपिफ़ाई, ट्विलियो, और कई दूसरे platforms order, संदेश, और call status घटनाओं के लिए webhooks उपयोग करते हैं।
- स्टैंडर्ड वेबहुक्स विनिर्देश उन प्रदाताओं द्वारा उपयोग होता है जो इसके headers और हस्ताक्षर योजना अपनाते हैं, और कई भाषाओं में सत्यापन के लिए open source libraries ship करता है।

## संबंधित पैटर्न

- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): webhooks घोषणा कर सकते हैं कि एक operation समाप्त हुआ, polling को बदलते या पूरक करते हुए।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): in-house messaging समकक्ष, सार्वजनिक HTTP endpoints के बजाय एक broker के साथ।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): pull-आधारित विकल्प जिसे webhooks बदलते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उपभोक्ता पक्ष पर आवश्यक क्योंकि delivery कम से कम एक बार है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): प्रदाता state बदलावों के साथ घटनाओं को विश्वसनीय रूप से कैसे दर्ज करता है।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): विफल deliveries के लिए retry schedule।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): retries समाप्त होने के बाद deliveries कहाँ जाती हैं।
- [API वर्ज़निंग](../api-वर्ज़निंग/): payload आकारों को responses की तरह ही versioning चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Jeff Lindsay, “Web hooks to revolutionize the web”, blog post, 2007। वह post जिसने यह शब्द प्रस्तुत किया।
- Standard Webhooks, “Standard Webhooks specification”। <https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md>
- Standard Webhooks website। <https://www.standardwebhooks.com/>
- Julien Genestoux और Aaron Parecki (संपादक), “WebSub”, W3C Recommendation, 2018। <https://www.w3.org/TR/websub/>
- H. Krawczyk, M. Bellare, और R. Canetti, “HMAC: Keyed-Hashing for Message Authentication”, RFC 2104, IETF, 1997। <https://www.rfc-editor.org/rfc/rfc2104>
- Stripe Documentation, “Webhooks”। <https://docs.stripe.com/webhooks>
- GitHub Docs, “Webhooks documentation”। <https://docs.github.com/en/webhooks>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। publish-subscribe, idempotent receivers, और गारंटीकृत delivery पर पृष्ठभूमि।
- Wikipedia, “Webhook”। <https://en.wikipedia.org/wiki/Webhook>

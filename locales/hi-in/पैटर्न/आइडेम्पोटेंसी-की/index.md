---
title: आइडेम्पोटेंसी की
slug: आइडेम्पोटेंसी-की
category: resilience
kind: pattern
summary: client हर तार्किक request के साथ एक अद्वितीय key जोड़ता है ताकि सर्वर एक पुनःप्रयास पहचान सके और ऑपरेशन दो बार करने के बजाय मूल परिणाम लौटाए।
aliases:
  - आइडेम्पोटेंसी की
  - निष्क्रिय-पुनरावृत्ति कुंजी
  - Idempotency Key
  - Idempotent Request
  - Request Deduplication Key
tags:
  - idempotence
  - retries
  - http-api
  - distributed-systems
  - payments
related:
  - रीट्राई
  - आइडेम्पोटेंट-रिसीवर
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - टाइमआउट
  - कोरिलेशन-आइडेंटिफ़ायर
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - सर्किट-ब्रेकर
  - रीट्राई-स्टॉर्म
---
# आइडेम्पोटेंसी की

## सारांश

एक idempotency key एक अद्वितीय मान है जिसे client प्रति तार्किक ऑपरेशन एक बार बनाता है और उस ऑपरेशन के हर प्रयास के साथ भेजता है, आमतौर पर एक `Idempotency-Key` HTTP header में। सर्वर हर key को पहले प्रयास के परिणाम के साथ याद रखता है, और जब वही key फिर आती है तो वह card से शुल्क लेने, ऑर्डर बनाने, या email दूसरी बार भेजने के बजाय उस परिणाम को दोहराता है। पैटर्न एक असुरक्षित, गैर-idempotent ऑपरेशन को ऐसे में बदलता है जिसका clients स्वतंत्र रूप से पुनःप्रयास कर सकें।

## अन्य नाम

idempotent अनुरोध (idempotent request), अनुरोध दोहराव-निवारण कुंजी (request deduplication key)। कुछ APIs इस मान को एक “request ID” या “client token” कहते हैं (उदाहरण के लिए, कई AWS APIs पर `ClientToken` पैरामीटर), हालाँकि “request ID” tracing के लिए भी व्यापक रूप से उपयोग होता है, जो एक अलग काम है।

## उद्देश्य

एक अस्पष्ट विफलता के बाद एक client के लिए एक स्टेट-बदलने वाले request का पुनःप्रयास सुरक्षित बनाएँ, सर्वर को एक तार्किक ऑपरेशन के दोहराव पहचानने और पहले से हो चुके ऑपरेशन के परिणाम से उनका उत्तर देने देकर।

## समस्या

आपका mobile app एक ग्राहक से $42.00 शुल्क लेने के लिए `POST /payments` भेजता है। request सर्वर तक पहुँचता है, सर्वर भुगतान प्रदाता के ज़रिए card से शुल्क लेता है, भुगतान row लिखता है, और `201 Created` response भेजना शुरू करता है। उस क्षण फ़ोन एक सुरंग में जाता है। connection गिरता है, और app एक नेटवर्क त्रुटि देखता है।

app को क्या करना चाहिए? यह नहीं बता सकता कि तीन में से कौन सी चीज़ हुई:

1. request कभी सर्वर तक नहीं पहुँचा। पुनःप्रयास सही है।
2. सर्वर बीच में विफल हुआ। पुनःप्रयास सही हो भी सकता है और नहीं भी।
3. सर्वर सफल हुआ और केवल response खोया। पुनःप्रयास ग्राहक से दो बार शुल्क लेता है।

यह किसी भी remote कॉल की मूल अस्पष्टता है, जिसे [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem) ने प्रसिद्ध किया: एक प्रेषक जो कोई acknowledgment नहीं देखता नहीं जान सकता कि कार्रवाई प्रभावी हुई या नहीं। एक `GET` या एक मान सेट करने वाला `PUT` [idempotent](https://en.wikipedia.org/wiki/Idempotence) है, इसलिए उसे दोहराना हानिरहित है। एक भुगतान बनाने वाला `POST` नहीं। सर्वर की मदद के बिना, client “शायद ग्राहक से कभी शुल्क नहीं लिया गया” और “शायद ग्राहक से दो बार शुल्क लिया गया” के बीच चुनने में फँसा है, और दोनों तरह support tickets आते हैं।

यही समस्या किसी उपयोगकर्ता के शामिल हुए बिना भी दिखती है: एक load balancer एक timeout के बाद एक upstream request का पुनःप्रयास करता है, एक job runner एक worker crash के बाद एक task फिर से निष्पादित करता है, या एक service mesh में एक [रीट्राई](../रीट्राई/) नीति एक धीमे पहले प्रयास से ओवरलैप करता एक दूसरा प्रयास fire करती है।

## संदर्भ और प्रभावी कारक

- **नेटवर्क केवल requests नहीं, responses भी खोते हैं।** timeouts और गिरे connections client को परिणाम के बारे में अनिश्चित छोड़ते हैं।
- **विश्वसनीयता के लिए पुनःप्रयास आवश्यक हैं।** क्षणिक दोष सामान्य हैं, और पुनःप्रयास से इनकार सिस्टम को नाज़ुक बनाता है।
- **कुछ ऑपरेशन अधिकतम एक बार होने चाहिए।** पैसा लेना, माल भेजना, refunds जारी करना, और सूचनाएँ भेजना दोहराने पर स्पष्ट रूप से ग़लत हैं।
- **स्वाभाविक दोहराव-निवारण keys दुर्लभ हैं।** एक ही ग्राहक से एक मिनट के अंतर पर दो समान $42.00 भुगतान दोनों वैध हो सकते हैं, इसलिए सर्वर केवल payload से दोहराव-निवारण नहीं कर सकता।
- **सर्वर को कुछ संग्रहित करना होगा।** परिणाम याद रखना भंडारण ख़र्च करता है और गर्म पथ पर एक write जोड़ता है।
- **समवर्तिता वास्तविक है।** एक पुनःप्रयास तब आ सकता है जब पहला प्रयास अभी भी चल रहा है, इसलिए एक सरल “क्या मैंने इसे देखा है?” जाँच पर्याप्त नहीं।
- **दुष्प्रभाव हमेशा स्थानीय नहीं होते।** अगर ऑपरेशन एक तृतीय पक्ष को कॉल करता है, तो सर्वर का अपना डेटाबेस ट्रांज़ैक्शन उसे ढक नहीं सकता।

## समाधान

“क्या यह वही ऑपरेशन है?” का ज्ञान उस एकमात्र पक्ष को सौंपें जिसके पास वह है: client। client एक key बनाता है, आमतौर पर एक यादृच्छिक [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier), जब उपयोगकर्ता भुगतान करने का निर्णय लेता है, और उस भुगतान के हर पुनःप्रयास के लिए ठीक वही key फिर से उपयोग करता है। सर्वर keys की एक table रखता है। हर request पर यह निम्नलिखित करता है:

1. **key खोजें** caller के दायरे के भीतर (उदाहरण के लिए, प्रति खाता या प्रति API credential, ताकि दो tenants टकरा न सकें)।
2. **अगर key नई है**, तो उसे request के एक fingerprint (method, path, और body का एक hash) के साथ “प्रगति में” के रूप में रिकॉर्ड करें, ऑपरेशन करें, फिर response संग्रहित करें और key को “पूर्ण” चिह्नित करें।
3. **अगर key मौजूद है और पूर्ण है**, तो जाँचें कि fingerprint मेल खाता है और ऑपरेशन फिर से चलाए बिना संग्रहित response लौटाएँ।
4. **अगर key मौजूद है और अभी भी प्रगति में है**, तो दोहराव को एक conflict त्रुटि से अस्वीकार करें ताकि client पीछे हटे और बाद में कोशिश करे।
5. **अगर key एक अलग fingerprint के साथ मौजूद है**, तो request अस्वीकार करें: client ने एक अलग ऑपरेशन के लिए एक key फिर से उपयोग की, जो एक bug है।
6. **keys समाप्त करें** हर यथार्थवादी पुनःप्रयास को ढकने के लिए पर्याप्त लंबी एक प्रतिधारण खिड़की के बाद (अक्सर 24 घंटे)।

प्रतिभागी हैं:

- **Client**: प्रति तार्किक ऑपरेशन एक बार key बनाता है और पुनःप्रयासों पर उसे फिर भेजता है।
- **Idempotency भंडार**: keys, fingerprints, स्थितियों, और रिकॉर्ड responses की एक टिकाऊ table, दायरे वाली key पर एक अद्वितीयता बाधा के साथ।
- **Idempotent handler**: बिज़नेस ऑपरेशन को लपेटता है, भंडार से परामर्श करता है, और या तो निष्पादित करता है या दोहराता है।
- **बिज़नेस ऑपरेशन**: स्वयं गैर-idempotent काम, जैसे एक card से शुल्क लेना।
- **Downstream सर्विसें**: आदर्श रूप से वे भी एक idempotency key स्वीकार करती हैं, ताकि सर्वर उनका पुनःप्रयास करते समय अपनी key आगे भेज सके।

IETF HTTPAPI कार्य समूह का Internet-Draft, “The Idempotency-Key HTTP Header Field”, header नाम मानकीकृत करता है और स्थिति codes सुझाता है: एक ज़रूरी key अनुपस्थित होने पर `400 Bad Request`, उसी key वाला एक request अभी भी प्रोसेस हो रहा होने पर `409 Conflict`, और एक key के अलग payload के साथ फिर से उपयोग होने पर `422 Unprocessable Content`।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Idempotent handler
    participant S as Idempotency store
    participant P as Payment provider
    C->>H: POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress (unique)
    S-->>H: inserted
    H->>P: charge (idempotency key k1)
    P-->>H: charge ch_123
    H->>S: save response for k1, mark completed
    H--xC: 201 Created (response lost)
    C->>H: retry POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress
    S-->>H: already exists, completed
    H-->>C: 201 Created (replayed, same body)
```

पहला प्रयास key को atomically दावा करता है, काम करता है, और परिणाम रिकॉर्ड करता है। response वापसी में खो जाता है। पुनःप्रयास वही key ढोता है, पूर्ण record पाता है, और समान response पाता है, इसलिए client नहीं बता सकता (और जानने की ज़रूरत नहीं) कि उसने पहला उत्तर देखा या एक दोहराव। handler key को भुगतान प्रदाता को भी अग्रेषित करता है, ताकि अगर handler स्वयं प्रदाता कॉल का पुनःप्रयास करे, तो प्रदाता भी दोहराव-निवारण करे।

## उदाहरण

नीचे का सर्वर पक्ष framework-स्वतंत्र है: एक `IdempotencyStore` interface, एक PostgreSQL-शैली कार्यान्वयन रूपरेखा, और बिज़नेस ऑपरेशन के चारों ओर एक `withIdempotency` wrapper।

```typescript
import { createHash } from "node:crypto";

type RecordState = "in_progress" | "completed";

interface StoredResponse {
  status: number;
  body: unknown;
}

interface IdempotencyRecord {
  scope: string;          // for example the API account id
  key: string;
  fingerprint: string;
  state: RecordState;
  response?: StoredResponse;
  lockedUntil: number;    // epoch ms; lets a crashed attempt be taken over
}

interface IdempotencyStore {
  /** Inserts a new in-progress record, or returns the existing one. Must be atomic. */
  claim(record: IdempotencyRecord): Promise<{ claimed: true } | { claimed: false; existing: IdempotencyRecord }>;
  /** Takes over an in-progress record whose lock has expired. Returns false if someone else won. */
  reclaim(scope: string, key: string, expectedLockedUntil: number, newLockedUntil: number): Promise<boolean>;
  complete(scope: string, key: string, response: StoredResponse): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export class IdempotencyError extends Error {
  constructor(public readonly status: 400 | 409 | 422, message: string) {
    super(message);
    this.name = "IdempotencyError";
  }
}

export interface IncomingRequest {
  method: string;
  path: string;
  scope: string;
  idempotencyKey: string | undefined;
  body: unknown;
}

const LOCK_MS = 30_000;

function fingerprint(req: IncomingRequest): string {
  return createHash("sha256")
    .update(`${req.method} ${req.path}\n${JSON.stringify(req.body)}`)
    .digest("hex");
}

export async function withIdempotency(
  store: IdempotencyStore,
  req: IncomingRequest,
  operation: (key: string) => Promise<StoredResponse>,
  now: () => number = Date.now,
): Promise<StoredResponse & { replayed: boolean }> {
  const key = req.idempotencyKey?.trim();
  if (!key || key.length > 255) {
    throw new IdempotencyError(400, "A valid Idempotency-Key header is required");
  }

  const fp = fingerprint(req);
  const lockedUntil = now() + LOCK_MS;
  const result = await store.claim({ scope: req.scope, key, fingerprint: fp, state: "in_progress", lockedUntil });

  if (!result.claimed) {
    const existing = result.existing;
    if (existing.fingerprint !== fp) {
      throw new IdempotencyError(422, "Idempotency-Key was already used with a different request");
    }
    if (existing.state === "completed" && existing.response) {
      return { ...existing.response, replayed: true };
    }
    const stale = existing.lockedUntil < now();
    if (!stale || !(await store.reclaim(req.scope, key, existing.lockedUntil, lockedUntil))) {
      throw new IdempotencyError(409, "A request with this Idempotency-Key is still in progress");
    }
  }

  try {
    const response = await operation(key);
    // Record 2xx and deterministic 4xx outcomes; retrying those would give the same answer.
    if (response.status < 500) {
      await store.complete(req.scope, key, response);
    } else {
      await store.release(req.scope, key);
    }
    return { ...response, replayed: false };
  } catch (error) {
    await store.release(req.scope, key); // unexpected failure: let the client retry
    throw error;
  }
}
```

भंडार का `claim` एक अद्वितीय बाधा पर निर्भर है, इसलिए दो समवर्ती प्रयास दोनों नहीं जीत सकते। PostgreSQL के साथ यह एक अकेला statement हो सकता है:

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
}

export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: Db) {}

  async claim(r: IdempotencyRecord) {
    const inserted = await this.db.query<{ key: string }>(
      `INSERT INTO idempotency_keys (scope, key, fingerprint, state, locked_until, created_at)
       VALUES ($1, $2, $3, 'in_progress', to_timestamp($4 / 1000.0), now())
       ON CONFLICT (scope, key) DO NOTHING
       RETURNING key`,
      [r.scope, r.key, r.fingerprint, r.lockedUntil],
    );
    if (inserted.rows.length === 1) return { claimed: true as const };

    const { rows } = await this.db.query<IdempotencyRecord>(
      `SELECT scope, key, fingerprint, state, response,
              (extract(epoch FROM locked_until) * 1000)::bigint AS "lockedUntil"
       FROM idempotency_keys WHERE scope = $1 AND key = $2`,
      [r.scope, r.key],
    );
    return { claimed: false as const, existing: rows[0]! };
  }

  async reclaim(scope: string, key: string, expected: number, next: number) {
    const { rows } = await this.db.query(
      `UPDATE idempotency_keys SET locked_until = to_timestamp($4 / 1000.0)
       WHERE scope = $1 AND key = $2 AND state = 'in_progress'
         AND (extract(epoch FROM locked_until) * 1000)::bigint = $3
       RETURNING key`,
      [scope, key, expected, next],
    );
    return rows.length === 1;
  }

  async complete(scope: string, key: string, response: StoredResponse) {
    await this.db.query(
      `UPDATE idempotency_keys SET state = 'completed', response = $3 WHERE scope = $1 AND key = $2`,
      [scope, key, JSON.stringify(response)],
    );
  }

  async release(scope: string, key: string) {
    await this.db.query(
      `DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND state = 'in_progress'`,
      [scope, key],
    );
  }
}
```

यहाँ wrapper उपयोग करने वाला भुगतान endpoint है। ध्यान दें कि यह अपनी key प्रदाता को देता है, इसलिए बाहरी शुल्क का भी दोहराव-निवारण होता है।

```typescript
interface PaymentRequest { orderId: string; amountCents: number; currency: string }

declare const store: IdempotencyStore;
declare const provider: {
  charge(p: PaymentRequest, opts: { idempotencyKey: string }): Promise<{ id: string }>;
};
declare const payments: { insert(orderId: string, chargeId: string): Promise<{ paymentId: string }> };

export async function handleCreatePayment(req: IncomingRequest): Promise<StoredResponse> {
  try {
    const result = await withIdempotency(store, req, async (key) => {
      const body = req.body as PaymentRequest;
      if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) {
        return { status: 422, body: { error: "amountCents must be a positive integer" } };
      }
      const charge = await provider.charge(body, { idempotencyKey: `${req.scope}:${key}` });
      const { paymentId } = await payments.insert(body.orderId, charge.id);
      return { status: 201, body: { paymentId, chargeId: charge.id } };
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    if (error instanceof IdempotencyError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}
```

और client पक्ष, जहाँ पैटर्न शुरू होता है। key एक बार बनाई जाती है, पुनःप्रयास loop के बाहर:

```typescript
export async function payForOrder(orderId: string, amountCents: number): Promise<{ paymentId: string }> {
  const idempotencyKey = crypto.randomUUID(); // one key per logical payment
  const body = JSON.stringify({ orderId, amountCents, currency: "USD" });

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.example.com/payments", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (res.status === 201) return (await res.json()) as { paymentId: string };
      if (res.status !== 409 && res.status < 500) throw new Error(`Payment rejected: ${res.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Payment rejected")) throw error;
      // network error or timeout: outcome unknown, so retrying with the same key is safe
    }
    if (attempt === 5) throw new Error("Payment outcome unknown after 5 attempts");
    const delay = Math.random() * Math.min(8_000, 250 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
```

कुछ विवरण मायने रखते हैं। key loop से पहले बनाई जाती है, कभी उसके अंदर नहीं; प्रति प्रयास एक ताज़ा key बनाना चुपचाप पूरे पैटर्न को विफल करता है। 409 response को “बाद में फिर कोशिश करो” माना जाता है, क्योंकि पहला प्रयास अभी भी चल रहा है। विलंब [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) उपयोग करता है ताकि एक साथ उबरते कई clients समकालिक न हों। और सर्वर-पक्ष 5xx परिणाम key मुक्त करते हैं, ताकि अगला प्रयास वास्तव में ऑपरेशन फिर से चलाए।

## कब उपयोग करें

- एक सार्वजनिक या आंतरिक API गैर-idempotent ऑपरेशन उजागर करता है (`POST` जो बनाता, स्थानांतरित करता, शुल्क लेता, भेजता है) और clients timeouts पर पुनःप्रयास करते हैं।
- दोहराव की वास्तविक लागत है: दो बार स्थानांतरित पैसा, दो shipments, दो स्वागत emails, दोहरी बुक इन्वेंटरी।
- clients अविश्वसनीय नेटवर्क पर बैठते हैं, जैसे mobile apps, browsers, या IoT devices।
- मध्यस्थ (gateways, service meshes, job schedulers) अर्थ जाने बिना आपकी ओर से पुनःप्रयास कर सकते हैं।
- आप एक ऐसे तृतीय पक्ष को कॉल करते हैं जो idempotency keys का समर्थन करता है और आप चाहते हैं कि आपके अपने पुनःप्रयास शुरू से अंत तक सुरक्षित हों।

## कब उपयोग न करें

- ऑपरेशन पहले से स्वाभाविक रूप से idempotent है, जैसे एक पूरे मान के साथ `PUT /users/42/email`, या `DELETE /carts/17`। एक key table जोड़ने के बजाय ऑपरेशन को डिज़ाइन से idempotent बनाएँ।
- एक स्वाभाविक बिज़नेस key पहले से ऑपरेशन की अद्वितीय पहचान करती है, जैसे “प्रति ऑर्डर और billing महीने एक invoice”। उस key पर एक अद्वितीय बाधा सरल और मज़बूत है।
- आप एक कतार से संदेश उपभोग कर रहे हैं। message ID पर keyed [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) उपयोग करें, जो उसी विचार का messaging-पक्ष रूप है।
- दोहराव सस्ते और हानिरहित हैं, जैसे एक analytics इवेंट जो वैसे भी लगभग गिना जाता है।
- Reads। `GET` requests पहले से सुरक्षित होने चाहिए; उन्हें cache करना एक अलग चिंता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients दोहराव के डर के बिना स्टेट-बदलने वाले requests का पुनःप्रयास कर सकते हैं | हर संरक्षित request पर एक टिकाऊ write, और अक्सर एक lock, जोड़ता है |
| पुनःप्रयास मूल परिणाम लौटाते हैं, इसलिए clients एक सुसंगत परिणाम देखते हैं | भंडारण ट्रैफ़िक के साथ बढ़ता है और एक प्रतिधारण और सफ़ाई नीति चाहिए |
| बिना स्वाभाविक दोहराव-निवारण key वाले ऑपरेशनों के लिए काम करता है | शुद्धता clients के keys सही ढंग से फिर से उपयोग करने पर निर्भर है, जिसे आप लागू नहीं कर सकते |
| downstream सर्विसों के भी keys स्वीकार करने पर शुरू से अंत तक जुड़ता है | key record और बाहरी दुष्प्रभावों के बीच atomicity कठिन है |
| मानक header और स्थिति codes उभर रहे हैं, इसलिए clients जानते हैं कि क्या अपेक्षा करें | पहली कॉल के बाद संसाधन बदलने पर दोहराए responses बासी हो सकते हैं |

केंद्रीय तनाव इस बीच है कि सर्वर क्या atomic बना सकता है और ऑपरेशन वास्तव में क्या छूता है। जब बिज़नेस बदलाव और key record एक ही डेटाबेस में रहते हैं, तो आप उन्हें एक ट्रांज़ैक्शन में commit कर सकते हैं और पैटर्न वायुरोधी है। जब ऑपरेशन एक भुगतान प्रदाता को कॉल करता है, एक email भेजता है, या एक इवेंट प्रकाशित करता है, तो एक खिड़की है जिसमें दुष्प्रभाव हुआ लेकिन key अभी पूर्ण चिह्नित नहीं हुई। आप उस खिड़की को idempotency को बाहर धकेलकर (प्रदाता को एक व्युत्पन्न key देकर), चरणों में प्रगति रिकॉर्ड करके ताकि एक फिर दावा किया प्रयास फिर शुरू करने के बजाय जारी रखे, या एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए दुष्प्रभाव टालकर बंद करते हैं। अकेले key कुछ गारंटी नहीं देती; यह वह खूँटी है जिस पर बाकी डिज़ाइन टँगता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **keys को caller तक सीमित करें।** key अद्वितीयता प्रति खाता या प्रति credential होनी चाहिए। एक वैश्विक namespace एक tenant के bug को दूसरे के request से टकराने देता है।
- **request का fingerprint लें।** method, path, और body का एक hash संग्रहित करना उन clients को पकड़ता है जो एक अलग ऑपरेशन के लिए एक key फिर से उपयोग करते हैं। एक अलग request से संबंधित response दोहराने के बजाय 422 लौटाएँ।
- **तय करें कि कौन से परिणाम रिकॉर्ड करने हैं।** सफलताएँ और नियतात्मक client त्रुटियाँ (validation विफलताएँ) दोहराने में सुरक्षित हैं। क्षणिक सर्वर त्रुटियाँ आमतौर पर नहीं: key मुक्त करें ताकि एक पुनःप्रयास फिर चले।
- **ऑपरेशन के बीच crashes संभालें।** एक समाप्ति वाला lock (उदाहरण में `lockedUntil`) एक बाद के पुनःप्रयास को एक ऐसे प्रयास को संभालने देता है जिसकी प्रक्रिया मर गई। Stripe-शैली keys पर Brandur Leach का लेख “atomic phases” और पुनर्प्राप्ति बिंदुओं के साथ आगे जाता है, ताकि एक फिर शुरू हुआ प्रयास पहले से commit हुए चरण छोड़े।
- **एक प्रतिधारण खिड़की चुनें।** Stripe दस्तावेज़ित करता है कि keys कम से कम 24 घंटे बाद छाँटी जा सकती हैं। आपकी खिड़की आपके clients के सबसे लंबे पुनःप्रयास क्षितिज से अधिक होनी चाहिए, offline mobile कतारों सहित।
- **दोहराव का संकेत दें।** कुछ APIs एक दोहराए परिणाम को इंगित करने वाला एक response header जोड़ते हैं। यह client लॉजिक बदले बिना debugging में मदद करता है।
- **इसे tracing से भ्रमित न करें।** एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) संबंधित संदेशों या log पंक्तियों को एक साथ बाँधता है और कई hops में दोहराने की अपेक्षा है; एक idempotency key एक तार्किक ऑपरेशन की पहचान करती है और जब भी उपयोगकर्ता एक नया इरादा रखता है बदलती है।
- **बदसूरत पथ टेस्ट करें।** commit के बाद एक गिरे response, एक ही key के साथ दो समवर्ती requests, एक अलग body के साथ फिर से उपयोग की key, और प्रदाता कॉल और `complete` के बीच एक प्रक्रिया crash का अनुकरण करें। एक inject करने योग्य घड़ी lock समाप्ति को sleep किए बिना परीक्षण योग्य बनाती है।

## ज्ञात उपयोग

- स्ट्राइप का API `POST` requests पर एक `Idempotency-Key` header स्वीकार करता है और उसी key वाले पुनःप्रयासों के लिए सहेजा परिणाम, त्रुटियों सहित, दोहराता है।
- कई भुगतान APIs, Adyen, PayPal, और Square के सहित, भुगतान-बनाने वाली कॉलों पर तुलनीय idempotency key तंत्र देते हैं।
- कई AWS APIs, जैसे Amazon EC2 `RunInstances`, निर्माण requests को idempotent बनाने के लिए एक `ClientToken` पैरामीटर स्वीकार करते हैं, जैसा Amazon Builders' Library में वर्णित है।
- आईईटीएफ HTTPAPI कार्य समूह एक Internet-Draft में `Idempotency-Key` request header मानकीकृत कर रहा है।

## संबंधित पैटर्न

- [रीट्राई](../रीट्राई/): इस पैटर्न के अस्तित्व का कारण; एक idempotency key ही वह है जो एक गैर-idempotent request का पुनःप्रयास सुरक्षित बनाती है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): messaging समकक्ष, जहाँ उपभोक्ता message ID से दोहराव-निवारण करता है; Idempotency Key एक client-चुनी key से चालित request/response रूप है।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): उन पुनःप्रयासों को फैलाता है जिन्हें key सुरक्षित बनाती है।
- [टाइमआउट](../टाइमआउट/): वे अस्पष्ट “क्या यह हुआ?” विफलताएँ पैदा करता है जिन्हें idempotency keys हल करती हैं।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): समान दिखता है (एक header में एक ID) लेकिन ऑपरेशनों का दोहराव-निवारण करने के बजाय संबंधित संदेशों को जोड़ता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): इवेंट प्रकाशन जैसे दुष्प्रभावों को key record के साथ atomically commit करवाता है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): निरंतर outages के दौरान पुनःप्रयास रोकता है; keys होने वाले पुनःप्रयासों को हानिरहित रखती हैं।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): अनियंत्रित पुनःप्रयासों का anti-pattern; keys दोहराए प्रभाव रोकती हैं लेकिन भार नहीं घटातीं।

## संदर्भ और आगे पढ़ने के लिए

- Jayadeba Jena और Sanjay Dalal, “The Idempotency-Key HTTP Header Field”, IETF Internet-Draft, HTTPAPI working group। <https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/>
- Stripe, “Idempotent requests”, Stripe API reference। <https://docs.stripe.com/api/idempotent_requests>
- Brandur Leach, “Designing robust and predictable APIs with idempotency”, Stripe blog, 2017। <https://stripe.com/blog/idempotency>
- Brandur Leach, “Implementing Stripe-like Idempotency Keys in Postgres”, brandur.org, 2017। <https://brandur.org/idempotency-keys>
- Malcolm Featonby, “Making retries safe with idempotent APIs”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9110, “HTTP Semantics”, IETF, 2022, खंड 9.2.2, “Idempotent Methods”। <https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2>
- Chris Richardson, “Pattern: Idempotent Consumer”, microservices.io। <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 12, जो exactly-once प्रभावों के लिए शुरू से अंत तक request पहचानकर्ताओं पर चर्चा करता है।
- Wikipedia, “Idempotence”। <https://en.wikipedia.org/wiki/Idempotence>

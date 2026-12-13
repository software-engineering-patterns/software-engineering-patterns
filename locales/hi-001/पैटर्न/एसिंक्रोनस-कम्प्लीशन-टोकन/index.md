---
title: एसिंक्रोनस कम्प्लीशन टोकन
slug: एसिंक्रोनस-कम्प्लीशन-टोकन
category: concurrency
kind: pattern
summary: हर asynchronous request के साथ एक अपारदर्शी token भेजें, सर्विस को उसे परिणाम के साथ अपरिवर्तित लौटाने दें, और उसका उपयोग उस सटीक स्थिति और handler को खोजने के लिए करें जिसे वह पूर्णता संसाधित करनी चाहिए।
aliases:
  - असिंक्रोनस कम्प्लीशन टोकन
  - अतुल्यकालिक पूर्णता टोकन
  - सक्रिय डीमल्टीप्लेक्सिंग
  - एसीटी
  - Asynchronous Completion Token
  - Active Demultiplexing
  - ACT
tags:
  - posa2
  - asynchronous-io
  - demultiplexing
  - request-response
related:
  - प्रोएक्टर
  - कोरिलेशन-आइडेंटिफ़ायर
  - फ़्यूचर-और-प्रॉमिस
  - रिटर्न-एड्रेस
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - रिएक्टर
  - रिक्वेस्ट-रिप्लाई
---
# एसिंक्रोनस कम्प्लीशन टोकन

## सारांश

जब एक client कई asynchronous requests भेजता है, तो परिणाम बाद में, किसी भी क्रम में, अक्सर एक साझा callback या channel के ज़रिए वापस आते हैं। एक अतुल्यकालिक पूर्णता टोकन (ACT) एक छोटा मान है जिसे client हर request से जोड़ता है और सर्विस परिणाम के साथ अछूता वापस सौंपती है। client ने token इस तरह चुना कि वह सीधे उस request की स्थिति और handler तक ले जाए, जो हर पूर्णता को संसाधित करना सस्ता और स्पष्ट बनाता है।

## अन्य नाम

सक्रिय डीमल्टीप्लेक्सिंग (Active Demultiplexing), एसीटी (ACT)। operating system APIs उसी विचार के लिए “completion key”, “user data”, या “cookie” जैसे नाम उपयोग करते हैं।

## उद्देश्य

एक client को एक asynchronous ऑपरेशन की पूर्णता को उस संदर्भ से जोड़ने दें जिसमें वह शुरू हुआ था, कुशलता से और सर्विस को उस संदर्भ को समझने की ज़रूरत के बिना।

## समस्या

एक online दुकान card से शुल्क लेने से पहले हर ऑर्डर को एक बाहरी fraud scoring सर्विस से जाँचती है। checkout को तेज़ रखने के लिए, ऑर्डर सर्विस scoring सर्विस से एक लंबे समय तक चलने वाला, multiplexed connection रखती है और पहले के उत्तरों की प्रतीक्षा किए बिना ऑर्डर आने पर requests भेजती है। scoring सर्विस अपने models समानांतर में चलाती है, इसलिए निर्णय क्रम से बाहर वापस आते हैं: एक सरल ऑर्डर 40 ms में score हो सकता है, जबकि एक जो device-fingerprint lookup ट्रिगर करता है 900 ms लेता है।

सभी निर्णय एक अकेले “संदेश प्राप्त” callback के ज़रिए आते हैं। callback को एक प्रश्न का जल्दी उत्तर देना है: *यह निर्णय किस ऑर्डर के लिए है, और आगे क्या होना चाहिए?* पहले प्रयास ने response में ऑर्डर कुल और card fingerprint की प्रतिध्वनि पर मिलान किया, जो उस दिन टूटा जब एक ही ग्राहक के दो ऑर्डरों का एक ही कुल था। दूसरे प्रयास ने ऑर्डर ID भेजी और उसे लंबित ऑर्डरों के एक map में खोजा, जो काम करता है लेकिन एक आंतरिक पहचानकर्ता को एक तीसरे पक्ष को लीक करता है, एक ही ऑर्डर के लिए दो जाँच प्रयासों (एक timeout के बाद पुनःप्रयास) में अंतर नहीं करता, और चुपचाप विफल होता है जब पहले प्रयास का एक देर से आया निर्णय दूसरे के उत्तर मिलने के बाद आता है।

client को एक ऐसा मान चाहिए जिसे वह पूरी तरह नियंत्रित करे, जो एक *प्रयास* को पहचाने, एक व्यावसायिक इकाई को नहीं, जिसे सर्विस बिना व्याख्या किए साथ ले जाए, और जो स्थिर समय में सही continuation तक ले जाए।

## संदर्भ और प्रभावी कारक

- **पूर्णताएँ आरंभों से अलग हैं।** परिणाम एक अलग कॉल stack पर आते हैं, अक्सर एक साझा handler के ज़रिए, और संभवतः एक अलग क्रम में।
- **हर request का अपना continuation है।** client को सही स्थानीय स्थिति के साथ सही काम का टुकड़ा फिर से शुरू करना होगा: ऑर्डर, ग्राहक का session, पुनःप्रयास गिनती।
- **सर्विस को client के आंतरिक विवरण नहीं जानने चाहिए।** आंतरिक पहचानकर्ता या डेटा संरचनाएँ उजागर करना सर्विस को client से युग्मित करता है और जानकारी लीक कर सकता है।
- **demultiplexing तेज़ होनी चाहिए।** एक व्यस्त client प्रति सेकंड हज़ारों पूर्णताएँ संभालता है; एक सूची खोजना या पहचानने के लिए response parse करना बहुत धीमा और नाज़ुक है।
- **बासी पूर्णताएँ होती हैं।** timeouts, रद्दीकरण, और पुनःप्रयास का मतलब है कि एक ऐसे request के लिए परिणाम आ सकता है जिस पर client पहले ही हार मान चुका है।
- **token एक सीमा पार यात्रा करता है।** client जो भी भेजता है, सर्विस, या एक हमलावर, कुछ और वापस भेज सकता है।

## समाधान

एक asynchronous ऑपरेशन आरंभ करने से पहले, client एक पूर्णता token बनाता है जो परिणाम संसाधित करने के लिए आवश्यक स्थिति और क्रिया की पहचान करता है। वह token को request के साथ देता है। सर्विस token को काम के साथ संग्रहीत करती है, कभी उसकी व्याख्या नहीं करती, और उसे परिणाम के साथ अपरिवर्तित लौटाती है। जब पूर्णता आती है, तो client स्थिति और क्रिया को सीधे खोजने के लिए token का उपयोग करता है और उन्हें चलाता है।

प्रतिभागी हैं:

- **सर्विस**: asynchronous ऑपरेशन देती है और हर पूर्णता के साथ token लौटाने का वादा करती है।
- **Client (initiator)**: ऑपरेशन शुरू करता है, प्रति ऑपरेशन एक token बनाता है, और पूर्णताएँ संसाधित करता है।
- **अतुल्यकालिक पूर्णता टोकन**: एक मान जो सर्विस के लिए अपारदर्शी है। यह एक pointer, एक तालिका में एक index, एक छोटी string, या एक अखंडता जाँच वाला एक संरचित मान हो सकता है।
- **Completion handler**: client-पक्ष की स्थिति और क्रिया जिस तक token ले जाता है।

token एक अनुबंध का [अपारदर्शी](https://en.wikipedia.org/wiki/Opaque_data_type) आधा हिस्सा है: client उसमें कुछ भी रख सकता है, और सर्विस उसे वापस देने के अलावा उसके साथ कुछ नहीं कर सकती। इसकी तुलना एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) से करें, जिसकी सर्विस डुप्लिकेट पहचानने के लिए व्याख्या *करती है*, और [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) के स्थिति URL से, जिसे *सर्विस* client के poll करने के लिए जारी करती है। एक ACT दूसरी ओर बहता है: client उसे अपने लाभ के लिए जारी करता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant T as Completion table
    participant S as Service
    C->>T: register(handler for order A) returns token "3.7"
    C->>S: request(payload A, token "3.7")
    C->>T: register(handler for order B) returns token "4.2"
    C->>S: request(payload B, token "4.2")
    S-->>C: result(verdict B, token "4.2")
    C->>T: complete("4.2") runs handler for B
    S-->>C: result(verdict A, token "3.7")
    C->>T: complete("3.7") runs handler for A
```

client हर request भेजने से पहले एक handler पंजीकृत करता है और एक token वापस पाता है। सर्विस A से पहले B का उत्तर देती है, लेकिन हर response अपना token रखता है, इसलिए client का अकेला प्राप्ति पथ हर एक को खोजकर सही handler चलाता है। सर्विस में कुछ भी इस पर निर्भर नहीं करता कि tokens का क्या मतलब है।

## उदाहरण

उदाहरण हर token को एक slot index और एक पीढ़ी संख्या के रूप में encode करता है। index स्थिर-समय lookup देता है, जो “सक्रिय डीमल्टीप्लेक्सिंग” का मतलब है। पीढ़ी एक token को एकल-उपयोग बनाती है, ताकि पहले ही timeout हो चुके एक प्रयास का देर से आया उत्तर उसी slot का पुनः उपयोग करने वाले एक नए request को पूरा न कर सके।

```typescript
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (outcome: Outcome<T>) => void;

interface Slot<T> {
  generation: number;
  handler: CompletionHandler<T> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class CompletionTable<T> {
  private readonly slots: Slot<T>[] = [];
  private readonly free: number[] = [];

  register(handler: CompletionHandler<T>, timeoutMs: number): string {
    const index = this.free.pop() ?? this.slots.push({ generation: 0, handler: null, timer: undefined }) - 1;
    const slot = this.slots[index]!;
    slot.generation++;
    slot.handler = handler;
    const token = `${index}.${slot.generation}`;
    slot.timer = setTimeout(
      () => this.complete(token, { ok: false, error: new Error(`no reply within ${timeoutMs} ms`) }),
      timeoutMs,
    );
    return token;
  }

  // Returns false for stale, duplicate, or malformed tokens.
  complete(token: string, outcome: Outcome<T>): boolean {
    const match = /^(\d+)\.(\d+)$/.exec(token);
    if (!match) return false;
    const slot = this.slots[Number(match[1])];
    if (!slot || slot.generation !== Number(match[2]) || !slot.handler) return false;

    const handler = slot.handler;
    slot.handler = null;
    clearTimeout(slot.timer);
    this.free.push(Number(match[1]));
    handler(outcome);
    return true;
  }

  get inFlight(): number {
    return this.slots.length - this.free.length;
  }
}
```

fraud जाँच client तालिका उपयोग करता है। सर्विस केवल token और scoring payload देखती है; ऑर्डर ID और client को जो कुछ भी चाहिए वह client पक्ष पर रहता है, handler में पकड़ा हुआ:

```typescript
interface ScoreRequest {
  clientToken: string; // opaque to the service, echoed back verbatim
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

interface ScoreResponse {
  clientToken: string;
  status: "scored" | "error";
  riskScore?: number; // 0..1
  reason?: string;
}

export interface ScoringChannel {
  send(request: ScoreRequest): void;
  onResponse(listener: (response: ScoreResponse) => void): void;
}

interface Order {
  id: string;
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

export type Verdict = { orderId: string; decision: "approve" | "review" | "decline"; riskScore: number };

export class FraudScreeningClient {
  private readonly pending = new CompletionTable<number>();

  constructor(private readonly channel: ScoringChannel, private readonly timeoutMs = 2_000) {
    channel.onResponse((response) => {
      const outcome: Outcome<number> =
        response.status === "scored" && typeof response.riskScore === "number"
          ? { ok: true, value: response.riskScore }
          : { ok: false, error: new Error(response.reason ?? "scoring failed") };
      if (!this.pending.complete(response.clientToken, outcome)) {
        console.warn(`ignored reply with stale or unknown token ${response.clientToken}`);
      }
    });
  }

  screen(order: Order): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      const token = this.pending.register((outcome) => {
        if (!outcome.ok) return reject(outcome.error);
        const riskScore = outcome.value;
        const decision = riskScore < 0.3 ? "approve" : riskScore < 0.8 ? "review" : "decline";
        resolve({ orderId: order.id, decision, riskScore });
      }, this.timeoutMs);

      this.channel.send({
        clientToken: token,
        amountCents: order.amountCents,
        currency: order.currency,
        cardFingerprint: order.cardFingerprint,
        ipAddress: order.ipAddress,
      });
    });
  }
}
```

इसे बिना नेटवर्क के काम करते देखने के लिए, यहाँ एक in-memory channel है जो एक यादृच्छिक देरी के बाद उत्तर देता है, इसलिए उत्तर क्रम से बाहर वापस आते हैं:

```typescript
class SimulatedScoringService implements ScoringChannel {
  private listener: ((response: ScoreResponse) => void) | null = null;

  send(request: ScoreRequest): void {
    const riskScore = Math.min(1, request.amountCents / 200_000);
    setTimeout(
      () => this.listener?.({ clientToken: request.clientToken, status: "scored", riskScore }),
      Math.random() * 300,
    );
  }

  onResponse(listener: (response: ScoreResponse) => void): void {
    this.listener = listener;
  }
}

const client = new FraudScreeningClient(new SimulatedScoringService());
const orders: Order[] = [
  { id: "ord-1001", amountCents: 4_500, currency: "USD", cardFingerprint: "fp-a", ipAddress: "203.0.113.7" },
  { id: "ord-1002", amountCents: 95_000, currency: "USD", cardFingerprint: "fp-b", ipAddress: "198.51.100.4" },
  { id: "ord-1003", amountCents: 180_000, currency: "USD", cardFingerprint: "fp-c", ipAddress: "192.0.2.15" },
];

const verdicts = await Promise.all(orders.map((order) => client.screen(order)));
console.table(verdicts); // each verdict carries the right orderId, whatever the reply order
```

public `screen` method एक promise लौटाता है, जो अधिकांश TypeScript कॉलर asynchronous काम का उपभोग करना चाहते हैं। promise के नीचे, ACT demultiplexing कर रहा है। वह परतबंदी सामान्य है: RPC libraries में [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) कार्यान्वयन लगभग हमेशा एक request ID से keyed एक तालिका रखते हैं जिसे सर्वर वापस प्रतिध्वनित करता है।

## कब उपयोग करें

- एक client कई समवर्ती asynchronous requests जारी करता है और एक साझा callback, कतार, या connection के ज़रिए पूर्णताएँ प्राप्त करता है।
- पूर्णताएँ क्रम से बाहर आ सकती हैं, या सर्विस एक अकेले channel पर कई requests multiplex करती है।
- हर पूर्णता को client स्थिति का एक विशिष्ट टुकड़ा फिर से शुरू करना होगा, और response का निरीक्षण करके उस स्थिति को खोजना धीमा या अस्पष्ट होगा।
- आप नहीं चाहते कि सर्विस आपके आंतरिक पहचानकर्ताओं और डेटा संरचनाओं पर निर्भर करे, या उन्हें देखे।
- देर से या डुप्लिकेट पूर्णताएँ संभव हैं और उन्हें पहचानकर सुरक्षित रूप से अनदेखा करना होगा।
- आप एक asynchronous API डिज़ाइन कर रहे हैं और चाहते हैं कि कॉलर requests से अपना संदर्भ जोड़ सकें।

## कब उपयोग न करें

- हर request का पहले से अपना समर्पित पूर्णता पथ है, जैसे अपने connection पर प्रति HTTP request एक promise। runtime आपके लिए demultiplexing कर रहा है।
- ऑपरेशन synchronously या कड़ाई से क्रम में पूरे होते हैं, इसलिए अगली पूर्णता हमेशा सबसे पुराने लंबित request की है।
- पहचानकर्ता कई सिस्टमों में सार्थक होना चाहिए, tracing, auditing, या संदेश routing के लिए। वह एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) है, जिसे कई पक्ष पढ़ते हैं, केवल initiator द्वारा व्याख्या किए जाने वाले एक निजी token के बजाय।
- सर्विस को मान की व्याख्या करनी है, उदाहरण के लिए पुनःप्रयासों को deduplicate करने के लिए। एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) उपयोग करें, एक ऐसे अनुबंध के साथ जिसे सर्विस समझती है।
- सर्विस अविश्वसनीय है और token memory की ओर इशारा करेगा। कभी एक कच्चे pointer या अनजाँचे index को एक विश्वास सीमा पार न करने दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पूर्णता स्थिति का स्थिर-समय lookup, कोई खोज या response parsing नहीं | client को timeouts और सफ़ाई सहित token जीवनकाल प्रबंधित करना होगा |
| सर्विस client डेटा संरचनाओं से अनजान रहती है | एक bug वाली या शत्रुतापूर्ण सर्विस ग़लत या जाली tokens लौटा सकती है |
| छोटे tokens मनमाने ढंग से समृद्ध client स्थिति तक ले जा सकते हैं | कच्चे pointers या indexes वाले tokens मान्य न किए जाने पर ख़तरनाक हैं |
| एक प्रयास, एक token: पुनःप्रयास और देर से उत्तर अलग पहचाने जा सकते हैं | debugging कठिन है क्योंकि tokens सर्विस logs में अर्थहीन हैं |
| किसी भी transport के साथ काम करता है: system calls, sockets, कतारें, काग़ज़ी फ़ॉर्म भी | in-memory स्थिति से बँधे tokens एक client restart से नहीं बचते |

केंद्रीय तनाव दक्षता और सुरक्षा के बीच है। सबसे तेज़ token सीधे handler की ओर एक pointer है, जिसे मूल C और C++ कार्यान्वयनों ने उपयोग किया। यह सबसे ख़तरनाक भी है: अगर सर्विस उसे दूषित करती है या स्थिति मुक्त होने के बाद एक उत्तर आता है, तो client एक लटकते pointer का पालन करता है। उदाहरण में पीढ़ी-काउंटर डिज़ाइन हर token को एकल-उपयोग और जाँचने योग्य बनाते हुए स्थिर-समय lookup रखता है। जब सर्विस आपकी विश्वास सीमा के बाहर हो, तो आगे जाएँ और tokens को अनुमान न लगाने योग्य बनाएँ या उन पर हस्ताक्षर करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विश्वास सीमा के लिए एक प्रतिनिधित्व चुनें।** एक प्रक्रिया के अंदर या kernel के साथ, एक pointer या index ठीक है। एक नेटवर्क पार, एक index और पीढ़ी, एक यादृच्छिक string, या एक हस्ताक्षरित मान उपयोग करें, और उपयोग से पहले उसे मान्य करें।
- **tokens को एकल-उपयोग बनाएँ।** पूर्णता संसाधित होने पर प्रविष्टि हटाएँ या अमान्य करें, ताकि डुप्लिकेट और देर से उत्तर ग़लत भेजे जाने के बजाय पहचाने जाएँ।
- **हर प्रविष्टि को timeout करें।** एक सर्विस जो कभी उत्तर नहीं देती हमेशा के लिए तालिका प्रविष्टियाँ लीक करती है। हर पंजीकरण को एक timeout के साथ जोड़ें, और timeout को एक पूर्णता मानें।
- **स्थिति को token में नहीं, handler में पकड़ें।** token को छोटा रखें और उसे एक closure या object तक ले जाने दें जो ऑर्डर, session, और पुनःप्रयास गिनती रखता है।
- **हर पथ पर संसाधन मुक्त करें।** सफलता, त्रुटि, timeout, और रद्दीकरण सभी को slot और ऑपरेशन से जुड़े किसी भी buffers को छोड़ना होगा।
- **दोनों पक्षों पर tokens log करें।** भले ही सर्विस token की व्याख्या नहीं करती, दोनों पक्षों पर उसे log करना क्रॉस-सिस्टम debugging संभव बनाता है।
- **पुनर्क्रम और हानि टेस्ट करें।** एक नक़ली सर्विस जो क्रम से बाहर, दो बार, देर से, या कभी नहीं उत्तर देती है अधिकांश token-संचालन bugs जल्दी पकड़ती है।

## ज्ञात उपयोग

- विंडोज़ I/O completion ports एक प्रति-handle completion key और ऑपरेशन शुरू होने पर दिया गया `OVERLAPPED` pointer लौटाते हैं; applications आमतौर पर `OVERLAPPED` संरचना को एक बड़े प्रति-ऑपरेशन object में embed करते हैं।
- लिनक्स io_uring हर submission कतार प्रविष्टि से उसकी completion कतार प्रविष्टि तक एक 64-bit `user_data` field ले जाता है, और `epoll` हर file descriptor के साथ पंजीकृत `epoll_data` मान लौटाता है।
- जेसन-आरपीसी 2.0 सर्वर से अपने response में एक request की client-चुनी `id` लौटाने की अपेक्षा करता है, जो clients को एक connection पर उत्तरों का मिलान करने देता है।
- टीएओ CORBA ORB एक multiplexed connection पर उत्तरों को प्रतीक्षारत client thread तक route करने के लिए request अनुक्रम संख्याओं को ACTs के रूप में उपयोग करता है।
- पार्सल carriers भेजने वालों को एक मुक्त-text संदर्भ field भरने देते हैं जो invoice पर वापस आता है; पैटर्न के लेखक इसे एक काग़ज़-आधारित ACT के रूप में उद्धृत करते हैं।

## संबंधित पैटर्न

- [प्रोएक्टर](../प्रोएक्टर/): एक प्रोएक्टर में पूर्णता इवेंट ACTs का उपयोग करके handlers तक route किए जाते हैं।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): messaging समकक्ष; यह भी उत्तरों को requests से मिलाता है, लेकिन आमतौर पर साझा और कई सिस्टमों के लिए सार्थक होता है, जबकि एक ACT initiator के लिए निजी है।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): client-पक्ष abstraction जो सबसे अधिक ACTs की एक तालिका पर बनता है।
- [रिटर्न एड्रेस](../रिटर्न-एड्रेस/): सर्विस को बताता है कि उत्तर *कहाँ* भेजना है; ACT client को बताता है कि उत्तर *किसके लिए* है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): सर्विस client के poll करने के लिए एक स्थिति token जारी करती है, एक ACT की विपरीत दिशा।
- [रिएक्टर](../रिएक्टर/): तत्परता-आधारित dispatchers भी हर पंजीकरण के साथ user data ले जाते हैं, ACT का एक सरल रूप।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह messaging आदान-प्रदान जिसमें ACTs या correlation identifiers की ज़रूरत होती है।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक catalog प्रविष्टि। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison, और Douglas C. Schmidt, “Asynchronous Completion Token: An Object Behavioral Pattern for Efficient Asynchronous Event Handling”, Robert Martin, Dirk Riehle, और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3* में, Addison-Wesley, 1997। एक बाद का version लेखक से उपलब्ध है। <https://www.dre.vanderbilt.edu/~schmidt/PDF/ACT.pdf>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Correlation Identifier” देखें। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Microsoft, “I/O Completion Ports”, Win32 दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Microsoft, “OVERLAPPED structure”, Win32 दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-overlapped>
- Linux man-pages, “io_uring(7)”। <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- JSON-RPC Working Group, “JSON-RPC 2.0 Specification”। <https://www.jsonrpc.org/specification>

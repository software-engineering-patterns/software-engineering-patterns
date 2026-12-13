---
title: रिक्वेस्ट-रिप्लाई
slug: रिक्वेस्ट-रिप्लाई
category: enterprise-integration
kind: pattern
summary: एक चैनल पर अनुरोध भेजकर और एक अलग उत्तर चैनल पर उत्तर प्राप्त करके एकतरफ़ा messaging पर एक प्रतिक्रिया पाएँ।
aliases:
  - रिक्वेस्ट-रिप्लाई
  - अनुरोध-उत्तर
  - Request-Reply
  - Request-Response
  - Messaging RPC
tags:
  - messaging
  - integration
  - asynchronous
  - two-way-communication
related:
  - रिटर्न-एड्रेस
  - कोरिलेशन-आइडेंटिफ़ायर
  - कमांड-मैसेज
  - डॉक्यूमेंट-मैसेज
  - रिमोट-प्रोसीजर-इनवोकेशन
  - एसिंक्रोनस-रिक्वेस्ट-रिप्लाई
  - मैसेजिंग-गेटवे
  - स्कैटर-गैदर
---
# रिक्वेस्ट-रिप्लाई

## सारांश

Messaging चैनल एकतरफ़ा हैं: एक भेजने वाला एक संदेश डालता है, एक प्राप्तकर्ता उसे निकालता है। Request-Reply उनके ऊपर एक दोतरफ़ा बातचीत बनाता है। अनुरोधकर्ता एक अनुरोध चैनल पर एक अनुरोध संदेश भेजता है और एक उत्तर चैनल पर सुनता है; उत्तरदाता अनुरोध संसाधित करता है और एक उत्तर संदेश वापस भेजता है। दो साथी पैटर्न इसे scale पर काम करवाते हैं: एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) बताता है कि उत्तर कहाँ भेजना है, और एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) बताता है कि उत्तर किस अनुरोध का जवाब देता है।

## अन्य नाम

अनुरोध-प्रतिक्रिया (request-response), सामान्य [request-response](https://en.wikipedia.org/wiki/Request%E2%80%93response) संदेश आदान-प्रदान पैटर्न। जब अनुरोध एक कमांड है और अनुरोधकर्ता परिणाम की प्रतीक्षा करता है, तो इसे अक्सर Messaging RPC कहा जाता है।

## उद्देश्य

जब एक एप्लिकेशन एक संदेश भेजता है, तो उसे प्राप्तकर्ता से एक प्रतिक्रिया प्राप्त करने दें, messaging की विश्वसनीयता और decoupling को छोड़े बिना।

## समस्या

आपकी checkout सर्विस एक pricing सर्विस से एक अंतिम quote माँगती है: एक cart के लिए मूल क़ीमतें, promotions, कर, और शिपिंग। pricing सर्विस एक message broker के पीछे चलती है क्योंकि quotes की गणना महँगी है और ट्रैफ़िक झोंकेदार है; शिखर पर अनुरोध कतार में लगते हैं और क्षमता मुक्त होने पर ख़ाली होते हैं। cart को एक [कमांड मैसेज](../कमांड-मैसेज/) के रूप में भेजना आसान है। quote वापस पाना नहीं।

एक संदेश चैनल का कोई वापसी पथ नहीं। pricing सर्विस का कॉलर से कोई कनेक्शन नहीं, केवल एक queue जिससे वह पढ़ती है। कई checkout इंस्टेंस एक ही समय अनुरोध भेजते हैं, इसलिए अगर pricing अपने उत्तर कहीं post भी करे, तो हर इंस्टेंस को केवल अपने उत्तर प्राप्त करने हैं, और हर उत्तर को सही प्रतीक्षारत ग्राहक से मिलाना है। इस बीच कुछ quotes कभी वापस नहीं आएँगे: pricing crash हो सकती है, अनुरोध समाप्त हो सकता है, या उत्तर ग्राहक के हार मानने के बहुत बाद आ सकता है।

आप एक synchronous HTTP कॉल पर जा सकते हैं, लेकिन तब आप queue की buffering, उसकी डिलीवरी गारंटियाँ, और pricing की [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में scale होने की क्षमता खो देते हैं। आप उत्तर और messaging दोनों चाहते हैं।

## संदर्भ और प्रभावी कारक

- **चैनल एकतरफ़ा हैं।** एक संदेश का उसके भेजने वाले तक कोई अंतर्निहित वापसी पथ नहीं।
- **कई अनुरोधकर्ता, कई उत्तरदाता।** उत्तरों को सही अनुरोधकर्ता इंस्टेंस और उसके भीतर सही प्रतीक्षारत कॉलर तक पहुँचना होगा।
- **कॉलर एक उत्तर चाहता है।** कुछ कॉलर उसके आने तक रुकते हैं; दूसरे जारी रखते हैं और उत्तर को एक callback के रूप में संभालते हैं।
- **उत्तर देर से या कभी नहीं आ सकते।** एक समय-सीमा के बिना, एक अनुरोधकर्ता उन उत्तरों की प्रतीक्षा में memory और threads लीक करता है जो नहीं आएँगे।
- **विफलताओं को भी वापस यात्रा करनी होगी।** “cart में एक अज्ञात SKU है” एक उत्तर है जिसकी अनुरोधकर्ता को ज़रूरत है, ऐसा कुछ नहीं जिसे एक dead-letter queue में दफ़नाया जाए।
- **synchronous कॉल सरल हैं।** यहाँ की हर यांत्रिकी को एक सादे HTTP अनुरोध के मुक़ाबले अपना औचित्य सिद्ध करना होगा।

## समाधान

चैनलों का एक जोड़ा उपयोग करें: एक अनुरोधों के लिए और एक उत्तरों के लिए। अनुरोधकर्ता एक अनुरोध संदेश भेजता है और फिर उत्तर चैनल पर एक उत्तर संदेश की प्रतीक्षा करता है। उत्तरदाता अनुरोध प्राप्त करता है, काम करता है, और उत्तर भेजता है।

Hohpe और Woolf अनुरोध को आमतौर पर एक command message और उत्तर को आमतौर पर परिणाम, या एक त्रुटि, ढोने वाले एक document message के रूप में वर्णित करते हैं। वे आम रूप भी वर्णित करते हैं:

- **Messaging RPC**: अनुरोध एक ऑपरेशन चलाता है, और उत्तर उसका return value या विफलता ढोता है।
- **Messaging query**: अनुरोध डेटा माँगता है, और उत्तर उसे रखने वाला एक दस्तावेज़ है।
- **सूचित और स्वीकार करें**: अनुरोध एक सूचना है, और उत्तर केवल प्राप्ति की पुष्टि करता है।

अनुरोधकर्ता उत्तरों का दो तरह से उपभोग कर सकता है। एक synchronous अनुरोधकर्ता उत्तर आने तक एक thread रोकता है, जो सरल है लेकिन संसाधन रखता है। एक asynchronous अनुरोधकर्ता एक callback (या, TypeScript में, एक लंबित promise) दर्ज करता है और जारी रखता है; एक अलग उपभोक्ता उत्तर प्राप्त करता है और सही callback पूरा करता है। asynchronous रूप बहुत बेहतर scale करता है और Node.js के लिए स्वाभाविक फ़िट है।

प्रतिभागी हैं:

- **अनुरोधकर्ता**: अनुरोध भेजता है, उस पर एक return address और एक correlation identifier लगाता है, और उत्तर की प्रतीक्षा करता है।
- **अनुरोध चैनल**: आमतौर पर उत्तरदाता के स्वामित्व वाला एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/)।
- **उत्तरदाता**: अनुरोध संसाधित करता है और उत्तर उस पते पर भेजता है जिसका हर अनुरोध नाम देता है, अक्सर एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) के ज़रिए।
- **उत्तर चैनल**: अनुरोधकर्ता के स्वामित्व वाली एक queue, अक्सर प्रति अनुरोधकर्ता इंस्टेंस एक या एक अस्थायी queue।
- **Return Address** और **Correlation Identifier**: दो headers जो एक साझा उत्तरदाता को कई अनुरोधकर्ताओं को सही उत्तर देने देते हैं।

इस पैटर्न को [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) से भ्रमित न करें, वह HTTP तकनीक जहाँ एक सर्वर `202 Accepted` और एक status URL लौटाता है जिसे क्लाइंट poll करता है। दोनों अनुरोध को उसके उत्तर से अलग करते हैं, लेकिन वह HTTP पर एक protocol है, जबकि Request-Reply पूरी तरह messaging चैनलों पर चलता है। और [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) के विपरीत, अनुरोधकर्ता और उत्तरदाता कभी एक-दूसरे से सीधा कनेक्शन नहीं रखते।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout (requestor)
    participant RQ as pricing.requests
    participant P as Pricing (replier)
    participant RP as checkout-7.replies
    C->>RQ: QuoteCart {cart}, replyTo=checkout-7.replies, correlationId=c1
    Note over C: pending[c1] waits with a 3 s deadline
    RQ-->>P: deliver
    P->>P: compute quote
    P->>RP: Quote {total...}, correlationId=c1
    RP-->>C: deliver
    C->>C: resolve pending[c1]
```

checkout इंस्टेंस 7 pricing अनुरोध queue पर एक quote अनुरोध भेजता है, अपनी उत्तर queue और एक नए correlation identifier का नाम देते हुए, और एक समय-सीमा के साथ एक लंबित प्रविष्टि दर्ज करता है। कोई भी pricing इंस्टेंस अनुरोध उठाता है, quote की गणना करता है, और उसे अनुरोध द्वारा नामित उत्तर queue पर भेजता है, correlation identifier कॉपी करते हुए। checkout का उत्तर उपभोक्ता correlation identifier से लंबित प्रविष्टि देखता है और उसे पूरा करता है। अगर समय-सीमा पहले बीत जाती है, तो प्रविष्टि हटा दी जाती है और कॉलर को एक timeout मिलता है।

## उदाहरण

अनुरोधकर्ता correlation identifier से keyed लंबित अनुरोधों का एक map रखता है, हर एक अपने timer के साथ। इंस्टेंस की उत्तर queue पर एक उपभोक्ता उन्हें पूरा करता है।

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(queue: string, message: Message): Promise<void>;
  consume(queue: string, handler: (message: Message) => Promise<void>): void;
}

export type Reply<T> =
  | { ok: true; result: T }
  | { ok: false; error: { code: string; message: string } };

export class RequestTimeoutError extends Error {
  constructor(public readonly correlationId: string, timeoutMs: number) {
    super(`No reply for ${correlationId} within ${timeoutMs} ms`);
    this.name = "RequestTimeoutError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Requestor {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly broker: Broker, private readonly replyQueue: string) {
    broker.consume(replyQueue, async (message) => this.onReply(message));
  }

  request<TReq, TRes>(queue: string, type: string, body: TReq, timeoutMs: number): Promise<TRes> {
    const correlationId = crypto.randomUUID();

    const reply = new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new RequestTimeoutError(correlationId, timeoutMs));
      }, timeoutMs);
      this.pending.set(correlationId, { resolve: (b) => resolve(b as TRes), reject, timer });
    });

    const message: Message<TReq> = {
      headers: {
        messageId: correlationId,
        messageType: type,
        replyTo: this.replyQueue,
        correlationId,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
      },
      body,
    };
    this.broker.send(queue, message).catch((error: unknown) => {
      const entry = this.pending.get(correlationId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(correlationId);
      entry.reject(error instanceof Error ? error : new Error(String(error)));
    });

    return reply;
  }

  private async onReply(message: Message): Promise<void> {
    const id = message.headers.correlationId;
    const entry = id ? this.pending.get(id) : undefined;
    if (!id || !entry) return; // late or unknown reply: drop it and count it
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const reply = message.body as Reply<unknown>;
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new RemoteError(reply.error.code, reply.error.message));
  }
}
```

उत्तरदाता एक सादी सर्विस है जिसे इस तरह लपेटा गया है कि हर अनुरोध को ठीक एक उत्तर मिले, सफलता या विफलता, वहाँ भेजा जहाँ अनुरोध ने माँगा।

```typescript
export function serveRequests<TReq, TRes>(
  broker: Broker,
  queue: string,
  handle: (body: TReq) => Promise<TRes>,
): void {
  broker.consume(queue, async (request) => {
    const { replyTo, correlationId, expiresAt } = request.headers;
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return; // nobody is waiting anymore

    let reply: Reply<TRes>;
    try {
      reply = { ok: true, result: await handle(request.body as TReq) };
    } catch (error) {
      const code = error instanceof RemoteError ? error.code : "internal";
      reply = { ok: false, error: { code, message: error instanceof Error ? error.message : "unknown" } };
    }

    if (!replyTo) return; // a request without a return address is fire-and-forget
    await broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: `${request.headers.messageType}.reply`,
        ...(correlationId ? { correlationId } : {}),
      },
      body: reply,
    });
  });
}
```

cart quotes के लिए दोनों पक्षों का उपयोग:

```typescript
interface QuoteCart { cartId: string; lines: { sku: string; quantity: number }[]; postalCode: string }
interface Quote { cartId: string; subtotalCents: number; taxCents: number; shippingCents: number; totalCents: number }

declare const broker: Broker;
declare const instanceId: string;
declare function computeQuote(cart: QuoteCart): Promise<Quote>;

// Pricing service
serveRequests<QuoteCart, Quote>(broker, "pricing.requests", computeQuote);

// Checkout service: one reply queue per instance
const requestor = new Requestor(broker, `checkout.${instanceId}.replies`);

async function quoteForCheckout(cart: QuoteCart): Promise<Quote | undefined> {
  try {
    return await requestor.request<QuoteCart, Quote>("pricing.requests", "pricing.QuoteCart.v1", cart, 3_000);
  } catch (error) {
    if (error instanceof RequestTimeoutError) return undefined; // show "calculating..." and retry
    throw error;
  }
}
```

expiration header pricing सर्विस को उन अनुरोधों को छोड़ने देता है जिनकी अब कोई प्रतीक्षा नहीं कर रहा, जो एक backlog के बाद मायने रखता है: इसके बिना, pricing अपनी पुनर्प्राप्ति उन ग्राहकों के लिए हज़ारों quotes की गणना में बिताएगी जो पहले ही जा चुके हैं।

## कब उपयोग करें

- आपको एक ऐसी सर्विस से एक उत्तर चाहिए जिस तक आप buffering, भार समतलन, या विश्वसनीयता कारणों से messaging के ज़रिए पहुँचते हैं।
- उत्तरदाता एक साझा queue पर competing consumers के रूप में scale करता है, और आप चाहते हैं कि अनुरोधकर्ता इससे अनजान रहें कि कितने इंस्टेंस मौजूद हैं।
- एक orchestrator, जैसे एक [सागा](../सागा/) या [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/), कमांड भेजता है और हर परिणाम जानना ज़रूरी है।
- अनुरोध और उत्तर ऐसी नेटवर्क या संगठनात्मक सीमाओं को पार करते हैं जहाँ एक सीधा कनेक्शन अव्यावहारिक है, लेकिन एक broker साझा है।
- आप एक अनुरोध को कई उत्तरदाताओं तक फैलाना और उत्तर इकट्ठा करना चाहते हैं, जैसे [स्कैटर-गैदर](../स्कैटर-गैदर/) में।

## कब उपयोग न करें

- एक timeout के साथ एक synchronous HTTP या gRPC कॉल काम कर देगा। Messaging RPC एक ऐसे उत्तर के लिए एक broker hop, उत्तर queues, और correlation कोड जोड़ता है जिसे आप सीधे ला सकते थे।
- अनुरोधकर्ता को उत्तर की ज़रूरत नहीं। एक एकतरफ़ा [कमांड मैसेज](../कमांड-मैसेज/) या [इवेंट मैसेज](../इवेंट-मैसेज/) उपयोग करें।
- ऑपरेशन लंबा चलने वाला है (मिनट या घंटे)। इतनी देर memory में एक लंबित promise रखना नाज़ुक है; इसे एक कमांड और एक बाद के इवेंट के रूप में मॉडल करें, या एक स्थायी [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें।
- आप HTTP पर वेब क्लाइंट को लंबा चलने वाला काम उजागर कर रहे हैं। एक status endpoint के साथ [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) browsers के लिए बेहतर है।
- आप एक गर्म रास्ते में दो broker hops की latency सहन नहीं कर सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| messaging की buffering और डिलीवरी गारंटियों के साथ दोतरफ़ा संचार | एक सीधे कॉल से अधिक चलते हिस्से: उत्तर queues, correlation, timers |
| उत्तरदाता स्वतंत्र रूप से scale करते हैं और अनुरोधकर्ताओं से अनजान रहते हैं | दो broker hops हर आदान-प्रदान में latency जोड़ते हैं |
| अनुरोधकर्ता और उत्तरदाता को एक-दूसरे का नेटवर्क स्थान जानना ज़रूरी नहीं | timeouts अस्पष्ट हैं: कॉलर के हार मानने के बाद भी अनुरोध संसाधित हो सकता है |
| त्रुटियाँ उत्तरों के रूप में वापस यात्रा करती हैं, बातचीत को संरक्षित करते हुए | लंबित स्टेट अनुरोधकर्ता की memory में रहता है और restart पर खो जाता है |
| रुकने वाले threads से बेहतर scale करने वाले asynchronous callbacks सपोर्ट करता है | synchronous कॉल के एक stack से ट्रेस और debug करना कठिन |

केंद्रीय तनाव decoupling और सरलता के बीच है। Request-Reply आपको कॉल के क्षण में कॉलर को उत्तरदाता की उपलब्धता से बाँधे बिना एक उत्तर देता है, लेकिन यह messaging के ऊपर एक remote कॉल के मूल आकार को फिर से आविष्कृत करता है जो HTTP आपको मुफ़्त में देता है। यह तब फल देता है जब broker पहले से अपनी जगह कमाता है (भार समतलन, विश्वसनीयता, orchestration) और आप उसमें उत्तर जोड़ते हैं। यह शायद ही कभी फल देता है जब broker का एकमात्र कारण एक synchronous query को asynchronous बनाना हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक समय-सीमा सेट करें।** हर लंबित अनुरोध को एक timeout चाहिए, और अनुरोध को एक expiration ढोना चाहिए ताकि उत्तरदाता परित्यक्त काम छोड़ दें।
- **timeouts को “अज्ञात” मानें, “विफल” नहीं।** उत्तरदाता फिर भी अनुरोध पर कार्य कर सकता है। कमांड को idempotent बनाएँ और कॉलर को सुरक्षित रूप से फिर से आज़माने दें, या बाद में परिणाम के लिए query करें।
- **उत्तर चैनल का दायरा जानबूझकर चुनें।** प्रति अनुरोधकर्ता इंस्टेंस एक अस्थायी queue सामान्य चुनाव है। प्रति अनुरोध एक queue सरल है लेकिन मात्रा पर महँगी; सभी इंस्टेंस द्वारा साझा एक उत्तर queue का मतलब है कि कोई भी इंस्टेंस दूसरे के लिए बने उत्तर को प्राप्त कर सकता है, इसलिए आपको लंबित अनुरोधों का एक साझा भंडार या इंस्टेंस के सामने एक routing क़दम चाहिए। RabbitMQ की direct reply-to सुविधा उत्तर queues घोषित करने से पूरी तरह बचाती है।
- **विफलताओं का भी उत्तर दें।** बिज़नेस त्रुटियाँ और सत्यापन विफलताएँ उत्तर में आती हैं। केवल असंसाधनीय संदेश एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर जाने चाहिए।
- **देर से आए उत्तर जानबूझकर गिराएँ।** एक timeout के बाद एक अज्ञात correlation identifier वाला उत्तर सामान्य है। इसे लॉग करें और गिनें; एक बढ़ती गिनती का मतलब है कि आपका timeout बहुत छोटा है या उत्तरदाता बहुत धीमा।
- **यांत्रिकी छिपाएँ।** एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) आदान-प्रदान को एक सामान्य `async` फ़ंक्शन के रूप में प्रस्तुत करता है, जैसा ऊपर `quoteForCheckout` करता है।
- **किनारों को टेस्ट करें।** एक लापता उत्तर, एक डुप्लिकेट उत्तर, एक त्रुटि उत्तर, और timeout के बाद आने वाले उत्तर का अनुकरण करें।

## ज्ञात उपयोग

- जकार्ता Messaging (पहले JMS) `JMSReplyTo` और `JMSCorrelationID` headers, अस्थायी queues, और synchronous request-reply के लिए एक `QueueRequestor` सहायक देता है।
- रैबिटएमक्यू tutorials में एक उत्तर queue, `reply_to`, और `correlation_id` संदेश properties से बना एक remote procedure call उदाहरण शामिल है, और RabbitMQ उसी उद्देश्य के लिए एक direct reply-to सुविधा देता है।
- नैट्स (NATS) में अंतर्निहित request-reply है: एक अनुरोध अपने उत्तर subject के रूप में एक अद्वितीय inbox subject ढोता है।
- एज़्योर सर्विस बस `ReplyTo`, `ReplyToSessionId`, और `CorrelationId` संदेश properties के ज़रिए request-reply सपोर्ट करता है।
- अपाचे काफ़्का के लिए Spring `ReplyingKafkaTemplate` देता है, जो Kafka रिकॉर्ड में reply topic और correlation headers जोड़ता है।

## संबंधित पैटर्न

- [रिटर्न एड्रेस](../रिटर्न-एड्रेस/): अनुरोध header जो उत्तरदाता को बताता है कि उत्तर कहाँ भेजना है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): उत्तर header जो अनुरोधकर्ता को बताता है कि यह किस अनुरोध का उत्तर है।
- [कमांड मैसेज](../कमांड-मैसेज/): अनुरोध का सामान्य रूप।
- [डॉक्यूमेंट मैसेज](../डॉक्यूमेंट-मैसेज/): उत्तर का सामान्य रूप।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): सीधी, synchronous शैली जिसका Request-Reply messaging पर अनुकरण करता है।
- [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/): एक समान लक्ष्य और अलग यांत्रिकी वाली HTTP polling तकनीक।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): आदान-प्रदान को एक सादे मेथड कॉल के पीछे छिपाता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): एक अनुरोध कई उत्तरदाताओं को भेजता है और उत्तरों को एकत्र करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Request-Reply”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RequestReply.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, messaging पर asynchronous request/response के बारे में। <https://www.manning.com/books/microservices-patterns>
- RabbitMQ, “Remote procedure call (RPC)” tutorial (JavaScript)। <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- RabbitMQ, “Direct Reply-to”। <https://www.rabbitmq.com/docs/direct-reply-to>
- NATS दस्तावेज़ीकरण, “Request-Reply”। <https://docs.nats.io/nats-concepts/core-nats/reqreply>
- Microsoft, “Messages, payloads, and serialization”, Azure Service Bus दस्तावेज़ीकरण, request-response routing properties सहित। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- Microsoft, “Asynchronous Request-Reply pattern”, Azure Architecture Center। HTTP समकक्ष। <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Wikipedia, “Request-response”। <https://en.wikipedia.org/wiki/Request%E2%80%93response>

---
title: सर्विस वर्चुअलाइज़ेशन
slug: सर्विस-वर्चुअलाइज़ेशन
category: testing
kind: pattern
summary: एक वास्तविक निर्भरता को एक network-स्तरीय अनुकरण से बदलें जो इसका protocol बोलता है, ताकि आप इसके विरुद्ध परख सकें जब वास्तविक चीज़ अनुपलब्ध, महँगी, या नियंत्रित करने में असंभव हो।
aliases:
  - सर्विस वर्चुअलाइज़ेशन
  - सेवा आभासीकरण
  - एपीआई सिमुलेशन
  - वर्चुअल सर्विस
  - ओवर-द-वायर स्टब
  - Service Virtualization
  - API Simulation
  - Virtual Service
  - Over-the-wire Stub
tags:
  - integration-testing
  - test-environments
  - microservices
  - http
related:
  - टेस्ट-डबल
  - टेस्ट-स्टब
  - फ़ेक-ऑब्जेक्ट
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - हर्मेटिक-टेस्ट
  - मॉक-ऑब्जेक्ट
  - केऑस-इंजीनियरिंग
  - डिप्लॉयमेंट-पाइपलाइन
---
# सर्विस वर्चुअलाइज़ेशन

## सारांश

service virtualization एक वास्तविक निर्भरता के लिए एक विकल्प खड़ा करता है जो एक वास्तविक network port पर सुनता है और वास्तविक protocol अनुरोधों (HTTP, gRPC, messaging) का दर्ज या scripted responses के साथ उत्तर देता है। आपका परीक्षण के तहत सिस्टम बारीकी से देखे बिना अंतर नहीं बता सकता। आप इसे उन निर्भरताओं के विरुद्ध परखने के लिए उपयोग करते हैं जो अनुपलब्ध, साझा, धीमी, प्रति कॉल महँगी, या उन अटपटी states में धकेलने में असंभव हैं जिनकी आपके tests को ज़रूरत है।

## अन्य नाम

एपीआई सिमुलेशन (API simulation), वर्चुअल सर्विस (virtual service), over-the-wire stub, और (उपकरण दस्तावेज़ीकरण में) “HTTP mock server” या “stub server”। पुराना enterprise साहित्य mainframes और message brokers का अनुकरण करने वाले वाणिज्यिक products के लिए भी “service virtualization” उपयोग करता है।

## उद्देश्य

अपने tests और अपने development वातावरण को वास्तविक downstream सर्विसों की उपलब्धता और व्यवहार से अलग करें, जबकि फिर भी अपने वास्तविक network कोड, serialization, timeouts, और त्रुटि प्रबंधन का अभ्यास करें।

## समस्या

आपकी order सर्विस network पर तीन चीज़ें बुलाती है: एक भुगतान प्रदाता जो प्रति sandbox लेनदेन शुल्क लेता है और test खातों को rate-limit करता है, एक दूसरी टीम के स्वामित्व वाला एक warehouse inventory सिस्टम जो उनके साझा staging वातावरण में केवल कार्य घंटों के दौरान चालू रहता है, और एक shipping-rate API जिसका sandbox वही तीन दरें लौटाता है चाहे आप कुछ भी भेजें।

आपके integration tests हर रात विफल होते हैं क्योंकि staging inventory बंद है। कोई नहीं परख सकता कि क्या होता है जब भुगतान प्रदाता उत्तर देने में आठ सेकंड लेता है, क्योंकि sandbox हमेशा 200 milliseconds में उत्तर देता है। कोई inventory से एक `409 Conflict` नहीं परख सकता, क्योंकि आप दूसरी टीम के सिस्टम को माँग पर एक लौटाने के लिए नहीं बना सकते। एक train में developers app बिल्कुल नहीं चला सकते।

आप हर client को एक in-process [टेस्ट डबल](../टेस्ट-डबल/) से बदल सकते हैं। यह गति और नियतता ठीक करता है, लेकिन यह HTTP client, JSON parsing, retry नीति, timeout configuration, और TLS settings को छोड़ देता है: ठीक वह कोड जो production में टूटता है। आपको बीच में कुछ चाहिए: वास्तविक client कोड एक वास्तविक socket पर किसी ऐसी चीज़ से बात करता है जिसे आप नियंत्रित करते हैं।

## संदर्भ और प्रभावी कारक

- **विश्वसनीयता बनाम नियंत्रण।** वास्तविक निर्भरता सबसे विश्वसनीय test साझेदार और सबसे कम नियंत्रणीय है। एक in-process stub सबसे नियंत्रणीय है और network परत को पूरी तरह छोड़ देता है।
- **वातावरण प्रतिस्पर्धा।** साझा staging वातावरण दुर्लभ, flaky, और दूसरी टीमों के डेटा से भरे हैं।
- **लागत और कोटा।** कुछ third-party sandboxes प्रति कॉल शुल्क लेते हैं, test keys को throttle करते हैं, या load testing मना करते हैं।
- **कठिन-पहुँच states।** timeouts, `5xx` त्रुटियाँ, विकृत payloads, धीमे रिसते responses, और दुर्लभ व्यावसायिक states (धोखाधड़ी के लिए card अस्वीकृत, item बंद) वह हैं जिन्हें आपको सबसे अधिक परखना है और जिन्हें वास्तविक सिस्टम सबसे कम उत्पन्न करना चाहते हैं।
- **भटकाव।** एक अनुकरण केवल अपने अंतिम अद्यतन जितना अच्छा है। जब वास्तविक API बदलता है, अनुकरण आत्मविश्वास से झूठ बोलता रहता है।
- **समानांतर development।** टीमों को अक्सर एक ऐसे API के विरुद्ध बनाना पड़ता है जो अभी मौजूद नहीं।

## समाधान

एक process चलाएँ जो protocol स्तर पर निर्भरता का रूप धारण करे। अपने परीक्षण के तहत सिस्टम को configuration (एक base URL, एक hostname, एक broker पता) द्वारा इसकी ओर इंगित करें, कभी कोड बदलकर नहीं। virtual सर्विस आने वाले अनुरोधों को नियमों के एक समूह से मिलाती है और scripted responses लौटाती है, वैकल्पिक रूप से देरी, दोषों, या state बदलावों के साथ।

प्रतिभागी हैं:

- **परीक्षण के तहत सिस्टम**: आपकी सर्विस, अपरिवर्तित, virtual सर्विस के पते के साथ configured।
- **Virtual सर्विस**: एक server जो निर्भरता का protocol बोलता है। यह अनुरोध matchers, response templates, वैकल्पिक state, और एक अनुरोध journal रखता है।
- **अनुकरण परिभाषाएँ**: व्यवहार का वर्णन करने वाला डेटा, आदर्श रूप से version control में रखा। वे तीन स्रोतों से आती हैं: हाथ से लिखे stubs, वास्तविक traffic की recordings, या OpenAPI जैसे एक API specification से उत्पन्न।
- **नियंत्रण interface**: एक admin API जिसे tests परिदृश्य लोड करने, state सेट करने (“यह SKU अब stock से बाहर है”), दोष डालने, और सत्यापन के लिए प्राप्त अनुरोधों का journal पढ़ने के लिए उपयोग करते हैं।
- **Recorder** (वैकल्पिक): एक proxy मोड जो traffic को एक बार वास्तविक निर्भरता को अग्रेषित करता है और आदान-प्रदानों को नई अनुकरण परिभाषाओं के रूप में सहेजता है।

मुख्य चाल यह है कि सीमा wire पर बैठती है, आपके object graph में नहीं। wire के आपकी ओर सब कुछ, connection pooling, serialization, और timeout प्रबंधन सहित, वास्तव में चलता है।

## संरचना

```mermaid
flowchart LR
    T[Test or developer] -->|load scenario, set state| A[Control API]
    T -->|drives| S[System under test]
    S -->|real HTTP| V[Virtual service]
    A --> V
    V --> M{Match request}
    M -->|matched| R[Scripted response, delay, or fault]
    M -->|no match| E[Explicit 501 and journal entry]
    V -. record mode .-> D[(Real dependency)]
    D -. saved exchanges .-> V
```

एक test पहले virtual सर्विस को बताता है कि कौन सा परिदृश्य चलाना है। फिर यह परीक्षण के तहत सिस्टम का सामान्य रूप से अभ्यास करता है। हर बाहर जाने वाला अनुरोध virtual सर्विस तक पहुँचता है, जो इसे नियमों से मिलाती है और उत्तर देती है। बेमेल अनुरोधों को एक चुप default के बजाय एक ज़ोरदार, विशिष्ट त्रुटि मिलती है, इसलिए अनुकरण में अंतराल भ्रमित करने वाले व्यवहार के बजाय विफलताओं के रूप में दिखते हैं। test के बाद, journal आपको इस पर assert करने देता है कि आपकी सर्विस ने वास्तव में क्या भेजा। record मोड में, virtual सर्विस वास्तविक निर्भरता को अग्रेषित करती है और बाद के replay के लिए आदान-प्रदान पकड़ती है।

## उदाहरण

यह Node के `http` module पर बनी एक छोटी लेकिन पूर्ण virtual inventory सर्विस है। यह method और path पर मिलान, प्रति-परिदृश्य state, latency, दोष डालना, और एक journal समर्थित करती है। WireMock या Mountebank जैसे वास्तविक उपकरण बहुत अधिक करते हैं, लेकिन आकार वही है।

```typescript
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface RecordedRequest { method: string; path: string; body: unknown; at: number }

interface StubRule {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: RegExp;
  respond: (match: RegExpMatchArray, body: unknown, state: Map<string, number>) => {
    status: number;
    body?: unknown;
    delayMs?: number;
    fault?: "reset"; // drop the connection without a response
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

export class VirtualService {
  readonly journal: RecordedRequest[] = [];
  readonly state = new Map<string, number>();
  private rules: StubRule[] = [];
  private server?: Server;

  use(rules: StubRule[]): this {
    this.rules = rules;
    return this;
  }

  async start(port = 0): Promise<string> {
    this.server = createServer(async (req, res) => {
      const body = await readJson(req);
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      this.journal.push({ method: req.method ?? "GET", path, body, at: Date.now() });

      for (const rule of this.rules) {
        const match = req.method === rule.method ? path.match(rule.path) : null;
        if (!match) continue;
        const reply = rule.respond(match, body, this.state);
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        if (reply.fault === "reset") return req.socket.destroy();
        res.writeHead(reply.status, { "content-type": "application/json" });
        return res.end(reply.body === undefined ? "" : JSON.stringify(reply.body));
      }
      // Unmatched requests fail loudly so gaps in the simulation are visible.
      res.writeHead(501, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no stub matched", method: req.method, path }));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, resolve));
    const { port: bound } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${bound}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((e) => (e ? reject(e) : resolve())));
  }
}
```

एक परिदृश्य नियमों का एक पुन: प्रयोज्य समूह है। यह एक state के साथ stock स्तरों को मॉडल करता है, इसलिए एक आरक्षण वास्तव में stock घटाता है और अंतिम इकाई के लिए एक दूसरे आरक्षण को एक `409` मिलता है।

```typescript
export function inventoryScenario(): StubRule[] {
  return [
    {
      method: "GET",
      path: /^\/v2\/stock\/([A-Z0-9-]+)$/,
      respond: ([, sku], _body, state) =>
        state.has(sku) ? { status: 200, body: { sku, available: state.get(sku) } } : { status: 404 },
    },
    {
      method: "POST",
      path: /^\/v2\/reservations$/,
      respond: (_m, body, state) => {
        const { sku, quantity } = body as { sku: string; quantity: number };
        const available = state.get(sku) ?? 0;
        if (quantity > available) return { status: 409, body: { code: "INSUFFICIENT_STOCK", available } };
        state.set(sku, available - quantity);
        return { status: 201, body: { reservationId: `res-${sku}-${available}`, sku, quantity } };
      },
    },
  ];
}

export function slowInventoryScenario(delayMs: number): StubRule[] {
  return inventoryScenario().map((rule) => ({
    ...rule,
    respond: (m, b, s) => ({ ...rule.respond(m, b, s), delayMs }),
  }));
}
```

test वास्तविक `InventoryClient` को, इसकी वास्तविक `fetch` कॉल और वास्तविक timeout के साथ, virtual सर्विस के विरुद्ध चलाता है।

```typescript
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

class InventoryUnavailableError extends Error {}

class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_000) {}

  async reserve(sku: string, quantity: number): Promise<{ reservationId: string } | { outOfStock: true }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/v2/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not answer", { cause });
    }
    if (response.status === 409) return { outOfStock: true };
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
    return (await response.json()) as { reservationId: string };
  }
}

const inventory = new VirtualService();
let baseUrl = "";

before(async () => { baseUrl = await inventory.start(); });
after(async () => { await inventory.stop(); });
beforeEach(() => {
  inventory.journal.length = 0;
  inventory.state.clear();
  inventory.state.set("LAMP-042", 1);
  inventory.use(inventoryScenario());
});

test("second reservation for the last unit reports out of stock", async () => {
  const client = new InventoryClient(baseUrl);
  assert.ok("reservationId" in (await client.reserve("LAMP-042", 1)));
  assert.deepEqual(await client.reserve("LAMP-042", 1), { outOfStock: true });
  assert.equal(inventory.journal.length, 2);
});

test("a slow inventory system surfaces as InventoryUnavailableError", async () => {
  inventory.use(slowInventoryScenario(1_500));
  const client = new InventoryClient(baseUrl, 300);
  await assert.rejects(client.reserve("LAMP-042", 1), InventoryUnavailableError);
});
```

दूसरा test वह है जिसे आप एक वास्तविक staging सिस्टम के विरुद्ध नहीं लिख सकते: यह सिद्ध करता है कि client का timeout वास्तव में एक वास्तविक socket पर चलता है। `InventoryClient` का एक in-process stub उस कोड का कभी अभ्यास नहीं करेगा।

## कब उपयोग करें

- एक निर्भरता किसी दूसरी टीम या third party के स्वामित्व में है और test वातावरणों में अक्सर अनुपलब्ध, साझा, या reset करने में धीमी है।
- वास्तविक निर्भरता की कॉलें पैसा लेती हैं, कोटा पर पहुँचती हैं, या ऐसे दुष्प्रभाव रखती हैं जिन्हें आप पलट नहीं सकते (email भेजना, cards से शुल्क लेना, shipments दर्ज करना)।
- आपको माँग पर timeouts, connection resets, `5xx` responses, विकृत payloads, या दुर्लभ व्यावसायिक states परखनी हैं।
- आप चाहते हैं कि developers एक दर्जन दूसरी सर्विसों के बिना पूरी सर्विस स्थानीय रूप से या offline चलाएँ।
- आप एक ऐसे API के विरुद्ध बना रहे हैं जो निर्दिष्ट है लेकिन अभी लागू नहीं।
- आप performance tests चलाते हैं और आपको एक ऐसी निर्भरता चाहिए जो पूर्वानुमेय latency के साथ उत्तर दे, या जो आपके load में गिर न जाए।

## कब उपयोग न करें

- अपने स्वयं के तर्क के unit tests के लिए। एक in-process [टेस्ट स्टब](../टेस्ट-स्टब/) या [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) तेज़, सरल है, और इसमें प्रबंधित करने के लिए कोई ports नहीं।
- अपनी एकमात्र जाँच के रूप में कि आप और प्रदाता सहमत हैं। एक अनुकरण आपकी धारणाएँ encode करता है; भटकाव पकड़ने के लिए [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) या वास्तविक चीज़ के विरुद्ध एक आवधिक run उपयोग करें।
- जब वास्तविक निर्भरता सस्ती, तेज़, और एक container में चलाने में आसान हो (एक डेटाबेस, एक cache, एक broker)। वास्तविक चीज़ चलाएँ; PostgreSQL का अनुकरण एक हारा हुआ खेल है।
- जब निर्भरता का व्यवहार इतना जटिल और stateful हो कि अनुकरण इसका एक दूसरा कार्यान्वयन बन जाए जिसे आपको अनुरक्षित करना पड़े।
- जब वास्तविक API के विकसित होने पर अनुकरणों को अद्यतन करने का स्वामित्व कोई नहीं लेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आपके वास्तविक network, serialization, और timeout कोड का अभ्यास करता है | अनुकरण वास्तविक API से भटकते हैं और झूठा आत्मविश्वास दे सकते हैं |
| विफलताओं और दुर्लभ states को माँग पर दोहराने योग्य बनाता है | चलाने और अनुरक्षित करने के लिए एक और process, port, और परिभाषाओं का समूह |
| साझा, flaky वातावरणों पर निर्भरता हटाता है | stateful व्यवहार को सूक्ष्म रूप से ग़लत करना आसान है |
| प्रति-कॉल लागतों, कोटा, और अपरिवर्तनीय दुष्प्रभावों से बचाता है | दर्ज traffic secrets या व्यक्तिगत डेटा पकड़ सकता है |
| टीमों को ऐसे APIs के विरुद्ध बनाने देता है जो अभी मौजूद नहीं | in-process doubles से धीमा, इसलिए बड़े unit suites के लिए कम उपयुक्त |

केंद्रीय तनाव विश्वसनीयता बनाम अनुरक्षण है। मुट्ठी भर तैयार responses वाला एक पतला अनुकरण सस्ता है और मोटे तौर पर सही रहता है; एक समृद्ध, stateful अनुकरण आपको अधिक परखने देता है लेकिन ऐसा software बन जाता है जिसे आपको किसी और के सिस्टम के साथ समन्वित रखना पड़ता है। अनुकरणों को उतना पतला रखें जितना tests को चाहिए, जहाँ संभव हो उन्हें प्रदाता के specification या recordings से उत्पन्न करें, और उन्हें contract tests के साथ जोड़ें ताकि भटकाव एक production घटना के बजाय एक विफल build बने।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बेमेल अनुरोधों पर ज़ोर से विफल हों।** अनुरोध विवरणों के साथ `501` जैसी एक विशिष्ट status लौटाएँ, और test विफल करें। एक उदार default (एक ख़ाली body के साथ `200`) bugs छिपाता है।
- **परिभाषाओं को version control में रखें** उन्हें उपयोग करने वाले tests के बगल में, और उनके बदलावों की कोड की तरह समीक्षा करें।
- **recordings साफ़ करें।** दर्ज traffic में अक्सर tokens, card numbers, और व्यक्तिगत डेटा होता है। commit करने से पहले redact करें, और कभी वास्तविक ग्राहक खातों के साथ production के विरुद्ध record न करें।
- **एक schedule पर फिर से record या फिर से सत्यापित करें।** एक रात्रिकालीन job जो वास्तविक sandbox के विरुद्ध अनुरोध replay करता है और responses की तुलना करता है भटकाव को जल्दी पकड़ता है।
- **प्रति test अलग करें।** tests के बीच state और journal reset करें, या एक यादृच्छिक port (`listen(0)`) पर प्रति test file एक virtual सर्विस शुरू करें, ताकि tests समानांतर चल सकें। इस तरह आप suites को [hermetic](../हर्मेटिक-टेस्ट/) रखते हैं।
- **कम सत्यापित करें।** journal आपको बाहर जाने वाली कॉलों पर assert करने देता है, जो “हमने कभी दो बार शुल्क नहीं लिया” जाँचों के लिए उपयोगी है। हर header पर assert करना tests को आकस्मिक विवरणों से जोड़ता है, एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) के अति-उपयोग जैसा ही जाल।
- **जान-बूझकर दोषों का अनुकरण करें।** latency, resets, और आंशिक responses जोड़ने में सस्ते हैं और लचीलापन कोड (timeouts, [सर्किट ब्रेकर](../सर्किट-ब्रेकर/), [रीट्राई](../रीट्राई/)) परखते हैं जो वरना केवल घटनाओं के दौरान चलता है। production के विरुद्ध समान दोष चलाना [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) है, एक अलग लक्ष्य के साथ एक अलग और अधिक जोखिम भरी गतिविधि।
- **test doubles से अंतर का ध्यान रखें।** Gerard Meszaros की [टेस्ट डबल](../टेस्ट-डबल/) शब्दावली (stub, fake, mock, spy) भूमिकाओं का वर्णन करती है; एक virtual सर्विस वे भूमिकाएँ process के अंदर के बजाय network पर निभाती है। एक virtual सर्विस जो केवल तैयार डेटा लौटाती है एक out-of-process stub है; stateful व्यवहार वाली एक out-of-process fake है।

## ज्ञात उपयोग

- वायरमॉक, मूल रूप से एक Java library, request matching, templating, stateful परिदृश्यों, दोष डालने, और record-and-playback के साथ एक स्टैंडअलोन HTTP अनुकरण server के रूप में चलता है।
- माउंटबैंक HTTP, HTTPS, TCP, और SMTP के लिए “imposters” प्रदान करता है, एक REST API के ज़रिए configured।
- होवरफ़्लाई Go में लिखा एक proxy-आधारित अनुकरण उपकरण है जिसमें capture और simulate मोड हैं।
- मॉक सर्विस वर्कर browsers और Node.js में अनुरोधों को रोकता है; यह एक अलग port के बजाय अनुरोध-अवरोधन स्तर पर virtualize करता है।
- ब्रॉडकॉम (पूर्व में CA Technologies), Parasoft, और Tricentis जैसे विक्रेताओं के वाणिज्यिक products “service virtualization” शब्द को enterprise testing में लाए, विशेष रूप से mainframe और messaging निर्भरताओं के लिए।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): सामान्य विचार; service virtualization एक test double है जो एक network connection के दूर की ओर रहता है।
- [टेस्ट स्टब](../टेस्ट-स्टब/): तैयार responses लौटाने वाली एक virtual सर्विस का in-process समकक्ष।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक stateful virtual सर्विस का in-process समकक्ष।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): अंतःक्रियाएँ सत्यापित करता है; एक virtual सर्विस का journal बाद में समान सत्यापन देता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): उपभोक्ता की अपेक्षाओं के विरुद्ध प्रदाता को जाँचकर अनुकरणों को ईमानदार रखता है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): virtual सर्विसें वास्तविक network कोड छोड़े बिना tests को hermetic बनाने का एक आम तरीक़ा हैं।
- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): वास्तविक production सिस्टमों में दोष डालता है, जबकि service virtualization उन्हें एक नियंत्रित test में डालता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): virtual सर्विसें शुरुआती pipeline चरणों को साझा वातावरणों के बिना integration tests चलाने देती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Service virtualization”। <https://en.wikipedia.org/wiki/Service_virtualization>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। test double शब्दावली का स्रोत। <http://xunitpatterns.com/>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, “SelfInitializingFake”, martinfowler.com, 2009। record-फिर-replay दृष्टिकोण का वर्णन करता है। <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Toby Clemson, “Testing Strategies in a Microservice Architecture”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservice-testing/>
- Ian Robinson, “Consumer-Driven Contracts: A Service Evolution Pattern”, martinfowler.com, 2006। <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। acceptance testing में बाहरी सिस्टमों के लिए test doubles पर चर्चा करती है।
- WireMock दस्तावेज़ीकरण। <https://wiremock.org/docs/>
- Mock Service Worker दस्तावेज़ीकरण। <https://mswjs.io/>

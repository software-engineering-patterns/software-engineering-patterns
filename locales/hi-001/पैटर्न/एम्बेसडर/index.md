---
title: एम्बेसडर
slug: एम्बेसडर
category: cloud
kind: pattern
summary: अपनी सर्विस के बगल में एक सहायक प्रक्रिया चलाएँ जो उसकी बाहरी कॉलों को एक remote निर्भरता तक proxy करे, पुनःप्रयास, timeouts, routing, और credentials जैसे connection विवरण संभालते हुए ताकि application को न करना पड़े।
aliases:
  - एम्बेसडर
  - राजदूत
  - एम्बेसडर कंटेनर
  - Ambassador
  - Ambassador container
  - Outbound proxy sidecar
tags:
  - containers
  - distributed-systems
  - networking
  - kubernetes
related:
  - साइडकार
  - अडैप्टर-कंटेनर
  - सर्विस-मेश
  - प्रॉक्सी
  - रीट्राई
  - सर्किट-ब्रेकर
  - api-गेटवे
  - एंटी-करप्शन-लेयर
---
# एम्बेसडर

## सारांश

एक एम्बेसडर एक सहायक प्रक्रिया है, आमतौर पर आपकी सर्विस के बगल में तैनात एक दूसरा container, जो सर्विस और एक remote निर्भरता के बीच खड़ा होता है। सर्विस एम्बेसडर से `localhost` पर ऐसे बात करती है मानो निर्भरता स्थानीय हो, और एम्बेसडर बातचीत के गंदे हिस्से संभालता है: सही endpoint खोजना, पुनःप्रयास करना, time out करना, credentials जोड़ना, और जो हुआ उसे रिकॉर्ड करना। यह एक विशेषीकृत [साइडकार](../साइडकार/) है जिसका एकमात्र काम बाहरी connectivity है।

## अन्य नाम

एम्बेसडर container (ambassador container), बाहरी proxy sidecar (outbound proxy sidecar)। Brendan Burns और David Oppenheimer ने container डिज़ाइन पैटर्नों पर अपने 2016 के पेपर में sidecar और [अडैप्टर कंटेनर](../अडैप्टर-कंटेनर/) के साथ इसे नाम दिया।

## उद्देश्य

client-पक्ष connectivity चिंताओं को application से बाहर एक अलग, स्वतंत्र रूप से तैनात करने योग्य प्रक्रिया में ले जाएँ जो remote सर्विस का स्थानीय रूप से प्रतिनिधित्व करे, ताकि application सरल रहे और connectivity लॉजिक application कोड छुए बिना साझा, अपग्रेड, और कॉन्फ़िगर किया जा सके।

## समस्या

पाँच साल पहले TypeScript में लिखी एक ऑर्डर सर्विस, और Go में लिखी एक नई पूर्ति सर्विस की कल्पना करें। दोनों एक ही इन्वेंटरी सर्विस को कॉल करती हैं। इन्वेंटरी टीम अभी एक sharded, बहु-region परिनियोजन पर गई है: reads को निकटतम replica पर जाना चाहिए, हर request को एक फ़ाइल से एक अल्पकालिक bearer token चाहिए जिसे प्लेटफ़ॉर्म हर घंटे घुमाता है, और कॉलों को एक W3C trace header ढोना होगा ताकि operations टीम एक request को शुरू से अंत तक अनुसरण कर सके।

हर कॉल करने वाली टीम के पास अब एक backlog item है। TypeScript टीम Node.js में token घुमाव, पुनःप्रयास लॉजिक, और failover लिखती है। Go टीम Go में वही लिखती है। एक तीसरी टीम, जो इन्वेंटरी भी पढ़ने वाला एक पुराना Java batch job रखती है, महीनों तक एक बदलाव ship नहीं कर सकती। छह हफ़्ते बाद इन्वेंटरी टीम अपना पुनःप्रयास मार्गदर्शन बदलती है, और तीनों कार्यान्वयन और दूर भटकते हैं। जब एक घटना होती है, तो कोई निश्चित नहीं कि किस client ने क्या पुनःप्रयास किया, क्योंकि हर एक अलग तरह log करता है।

connectivity लॉजिक वास्तविक काम है, और यह इन्वेंटरी सर्विस के साथ संबंध से संबंधित है, किसी एक caller के बिज़नेस domain से नहीं। इसे हर भाषा में दोहराना महँगा, असंगत, और बदलने में धीमा है।

## संदर्भ और प्रभावी कारक

- **connectivity लॉजिक सामान्य लेकिन सूक्ष्म है।** पुनःप्रयास, [टाइमआउट](../टाइमआउट/), [सर्किट ब्रेकर](../सर्किट-ब्रेकर/), endpoint खोज, और credential ताज़ा करना ग़लत करना आसान और फिर से लिखना थकाऊ है।
- **सर्विसें बहुभाषी हैं।** एक साझा library केवल उस भाषा में लिखे callers की मदद करती है जिसे वह लक्षित करती है।
- **कुछ कोड बदल नहीं सकता।** पुराने या तृतीय-पक्ष applications को संशोधित करना असंभव हो सकता है, फिर भी उन्हें नया व्यवहार चाहिए।
- **स्वामित्व बँटा है।** एक निर्भरता की मालिक टीम अक्सर सबसे अच्छी तरह जानती है कि उसे कैसे कॉल करें, लेकिन callers के कोड की मालिक नहीं।
- **हर hop की लागत है।** एक अतिरिक्त प्रक्रिया latency, memory, और तैनात और निगरानी करने को एक और चीज़ जोड़ती है।
- **स्थानीयता मायने रखती है।** caller के उसी host पर चलने वाला एक सहायक [loopback](https://en.wikipedia.org/wiki/Loopback) interface पर माइक्रोसेकंड जोड़ता है; एक साझा, remote proxy एक नेटवर्क round trip और विफलता का एक साझा बिंदु जोड़ता है।

## समाधान

client application के हर instance के बगल में, उसी विफलता और scheduling इकाई में, एक छोटी proxy प्रक्रिया तैनात करें। [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) में यह उसी pod में एक दूसरा container है; virtual machines पर यह उसी host पर एक दूसरी प्रक्रिया या daemon है। containers एक नेटवर्क namespace साझा करते हैं, इसलिए application एम्बेसडर तक `127.0.0.1` पर पहुँचता है और कभी वास्तविक topology नहीं देखता।

प्रतिभागी हैं:

- **Client application**: आपकी सर्विस। यह एक स्थानीय पते पर सादी, अप्रमाणित कॉलें करती है और बिज़नेस-स्तर परिणाम संभालती है।
- **एम्बेसडर**: एक स्थानीय [proxy server](https://en.wikipedia.org/wiki/Proxy_server) जो तय करता है कि remote सर्विस तक कैसे पहुँचा जाए। यह routing, पुनःप्रयास, timeouts, प्रमाणीकरण, और telemetry लागू करता है।
- **Remote सर्विस**: निर्भरता, जो एक sharded डेटाबेस, एक तृतीय-पक्ष API, या दूसरी टीम की सर्विस हो सकती है।
- **कॉन्फ़िगरेशन स्रोत**: environment variables, mounted फ़ाइलें, या एक control plane जो एम्बेसडर को बताता है कि upstreams कहाँ रहते हैं और उनके साथ कैसा व्यवहार करना है।

मुख्य चाल यह है कि एम्बेसडर client *के लिए* remote सर्विस का प्रतिनिधित्व करता है। यह client-पक्ष और प्रति-instance है, जो इसे एक [API गेटवे](../api-गेटवे/) से अलग करता है, एक साझा प्रवेश बिंदु जो बाहरी clients के लिए सर्विसों के एक समूह का प्रतिनिधित्व करता है। यह object-स्तर [प्रॉक्सी](../प्रॉक्सी/) से भी अलग है: एक एम्बेसडर अपनी प्रक्रिया में रहता है, इसलिए यह एक अलग भाषा में लिखा जा सकता है, अपने schedule पर तैनात हो सकता है, और किसी भी application द्वारा उसके stack की परवाह किए बिना फिर से उपयोग हो सकता है।

## संरचना

```mermaid
flowchart LR
    subgraph Pod["Pod or host (shared network namespace)"]
        App["Order service"] -- "HTTP to 127.0.0.1:9000" --> Amb["Inventory ambassador"]
    end
    Cfg[("Config and rotated token")] -.-> Amb
    Amb -- "TLS, auth, retries, trace headers" --> R1["Inventory replica, region A"]
    Amb -. "failover" .-> R2["Inventory replica, region B"]
```

ऑर्डर सर्विस एम्बेसडर के स्थानीय port पर एक सादा HTTP request भेजती है। एम्बेसडर अपना कॉन्फ़िगरेशन और वर्तमान credential पढ़ता है, एक upstream चुनता है, request को प्रमाणीकरण और tracing headers के साथ अग्रेषित करता है, और अगर पहला एक पुनःप्रयास योग्य तरीक़े से विफल होता है तो एक अलग replica पर पुनःप्रयास करता है। ऑर्डर सर्विस को या तो upstream response वापस मिलता है या हर प्रयास विफल होने पर एक स्पष्ट `503`। चूँकि एम्बेसडर pod का जीवनचक्र साझा करता है, यह application के साथ स्वचालित रूप से ऊपर-नीचे scale होता है।

## उदाहरण

नीचे का एम्बेसडर इन्वेंटरी सर्विस के लिए एक छोटा Node.js proxy है। यह हर request पर disk से एक घुमाया token पढ़ता है, केवल idempotent methods का पुनःप्रयास करता है, एक प्रति-प्रयास timeout उपयोग करता है, jitter वाले backoff के साथ पुनःप्रयासों को replicas में फैलाता है, और अगर caller ने एक `traceparent` header नहीं भेजा तो उसे जोड़ता है।

```typescript
// inventory-ambassador.ts: runs as a second container in the order service's pod.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const config = {
  listenPort: Number(process.env.LISTEN_PORT ?? 9000),
  upstreams: (process.env.UPSTREAMS ?? "https://inventory-a.internal.example.com").split(","),
  attemptTimeoutMs: Number(process.env.ATTEMPT_TIMEOUT_MS ?? 800),
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
  tokenPath: process.env.TOKEN_PATH ?? "/var/run/secrets/inventory/token",
};

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const STRIP_REQUEST = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer", "host", "content-length"]);
const STRIP_RESPONSE = new Set([...STRIP_REQUEST, "content-encoding"]); // fetch already decoded the body

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

function upstreamHeaders(req: IncomingMessage, token: string): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_REQUEST.has(name)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  headers.set("authorization", `Bearer ${token}`);
  if (!headers.has("traceparent")) {
    headers.set("traceparent", `00-${randomBytes(16).toString("hex")}-${randomBytes(8).toString("hex")}-01`);
  }
  return headers;
}

async function forward(req: IncomingMessage, body: Uint8Array<ArrayBuffer> | undefined): Promise<Response> {
  const method = req.method ?? "GET";
  const attempts = IDEMPOTENT_METHODS.has(method) ? config.maxAttempts : 1;
  const token = (await readFile(config.tokenPath, "utf-8")).trim(); // picks up rotation
  let lastError: unknown = new Error("no attempt made");

  for (let attempt = 0; attempt < attempts; attempt++) {
    const upstream = config.upstreams[attempt % config.upstreams.length]!;
    try {
      const response = await fetch(new URL(req.url ?? "/", upstream), {
        method,
        headers: upstreamHeaders(req, token),
        body,
        signal: AbortSignal.timeout(config.attemptTimeoutMs),
      });
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) return response;
      await response.body?.cancel();
      lastError = new Error(`${upstream} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await sleep(Math.random() * 100 * 2 ** attempt); // full jitter
  }
  throw lastError;
}

async function relay(res: ServerResponse, upstream: Response): Promise<void> {
  const headers: Record<string, string> = {};
  upstream.headers.forEach((value, name) => {
    if (!STRIP_RESPONSE.has(name)) headers[name] = value;
  });
  res.writeHead(upstream.status, headers);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

createServer(async (req, res) => {
  const started = performance.now();
  try {
    const response = await forward(req, await readBody(req));
    await relay(res, response);
    console.log(JSON.stringify({ method: req.method, path: req.url, status: response.status, ms: Math.round(performance.now() - started) }));
  } catch (error) {
    console.error(JSON.stringify({ method: req.method, path: req.url, error: String(error) }));
    res.writeHead(503, { "content-type": "application/problem+json", "retry-after": "2" });
    res.end(JSON.stringify({ title: "Inventory service unavailable", status: 503 }));
  }
}).listen(config.listenPort, "127.0.0.1"); // never reachable from outside the pod
```

application कोड अब सुखद रूप से उबाऊ है। यह एक स्थानीय URL और responses का बिज़नेस अर्थ जानता है। आरक्षण `PUT` के साथ ऑर्डर ID से keyed हैं, इसलिए एम्बेसडर के पुनःप्रयास सुरक्षित हैं ([आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें)।

```typescript
// inventory-client.ts, inside the order service
const INVENTORY_URL = process.env.INVENTORY_URL ?? "http://127.0.0.1:9000";

export type ReservationResult = "reserved" | "insufficient-stock";

export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<ReservationResult> {
  const response = await fetch(`${INVENTORY_URL}/v1/reservations/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sku, quantity }),
  });
  if (response.status === 409) return "insufficient-stock";
  if (!response.ok) throw new Error(`Inventory reservation failed with ${response.status}`);
  return "reserved";
}

const result = await reserveStock("ord_7Q2K", "SKU-1042", 3);
console.log(`Order ord_7Q2K: ${result}`);
```

infrastructure पक्ष पर, pod विनिर्देश दो containers सूचीबद्ध करता है: ऑर्डर सर्विस image और एम्बेसडर image। एम्बेसडर को environment variables से upstream सूची और प्लेटफ़ॉर्म द्वारा ताज़ा किए एक mounted secret volume से token मिलता है। ऑर्डर सर्विस को `INVENTORY_URL=http://127.0.0.1:9000` मिलता है और इन्वेंटरी के बारे में और कुछ नहीं।

## कब उपयोग करें

- कई सर्विसों, संभवतः अलग भाषाओं में, को एक निर्भरता के प्रति वही ग़ैर-तुच्छ client व्यवहार चाहिए।
- आपको एक पुराने या तृतीय-पक्ष application में पुनःप्रयास, timeouts, TLS, या प्रमाणीकरण जोड़ना है जिसे आप संशोधित नहीं कर सकते।
- एक निर्भरता की मालिक टीम उसके लिए client-पक्ष लॉजिक को उसके callers से स्वतंत्र रूप से ship और अपडेट करना चाहती है।
- connection विवरण (shard maps, क्षेत्रीय endpoints, failover क्रम) application से अधिक बार बदलते हैं।
- आप एक प्रकार के बाहरी ट्रैफ़िक के लिए एकसमान telemetry चाहते हैं, चाहे किसी भी सर्विस ने उसे पैदा किया हो।

## कब उपयोग न करें

- latency इतनी कसी है कि एक loopback hop और payload की एक अतिरिक्त कॉपी भी मायने रखती है, जैसे कुछ trading या वास्तविक-समय नियंत्रण पथों में।
- केवल एक भाषा में केवल एक सर्विस निर्भरता को कॉल करती है; एक अच्छी तरह परीक्षित client library बनाना, टेस्ट करना, और debug करना सरल है।
- client को निर्भरता के साथ समृद्ध, typed अंतःक्रिया चाहिए (streaming cursors, ट्रांज़ैक्शन, driver-विशिष्ट फ़ीचर) जिसे एक सामान्य proxy सपाट कर देगा।
- आप पहले से एक [सर्विस मेश](../सर्विस-मेश/) चलाते हैं जिसके data-plane proxies सारे ट्रैफ़िक के लिए वही पुनःप्रयास, mutual TLS, और telemetry देते हैं। एक हाथ से लिखा एम्बेसडर उसे दोहराएगा।
- application को विफलता विवरणों के आधार पर सूक्ष्म निर्णय लेने होंगे जिन्हें एक proxy एक सामान्य `503` के पीछे छिपा देगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| connectivity लॉजिक एक बार लिखा और भाषाओं में फिर से उपयोग होता है | अतिरिक्त latency और हर request और response की एक अतिरिक्त कॉपी |
| पुराने applications कोड बदलाव के बिना लचीलापन और सुरक्षा पाते हैं | प्रति instance एक और प्रक्रिया memory और CPU ख़र्च करती है |
| निर्भरता स्वामी client व्यवहार स्वतंत्र रूप से ship कर सकते हैं | एक साथ version, तैनात, निगरानी, और debug करने को दो components |
| application कोड बिज़नेस परिणामों पर केंद्रित रहता है | एम्बेसडर में पुनःप्रयास app या upstream में पुनःप्रयासों के साथ ढेर हो सकते हैं |
| बाहरी कॉलों के लिए एकसमान logging, metrics, और tracing | proxy सीमा पर त्रुटि विवरण खोना आसान है |

केंद्रीय तनाव अलगाव और पारदर्शिता के बीच है। connectivity को एक अलग प्रक्रिया में खींचना उसे फिर से उपयोग योग्य और स्वतंत्र रूप से तैनात करने योग्य बनाता है, और उसे छिपाता भी है: application अब नहीं देखता कि किस replica ने उत्तर दिया, कितने प्रयास हुए, या एक कॉल क्यों विफल हुई। एम्बेसडर से सटीक telemetry जारी करवाकर, अर्थपूर्ण स्थिति codes और headers लौटवाकर, और उसकी पुनःप्रयास नीति दस्तावेज़ित करके उस तनाव को नियंत्रण में रखें ताकि application developers ऊपर से अपना न जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **केवल loopback से बाँधें।** `0.0.0.0` पर सुनने वाला एक एम्बेसडर दूसरे कार्यभारों को उसके credentials उपयोग करने देता है। `127.0.0.1` या एक Unix domain socket से बाँधें।
- **केवल वह पुनःप्रयास करें जो सुरक्षित है।** idempotent methods और एक idempotency key ढोने वाले requests का पुनःप्रयास करें। परतों में कुल प्रयास गिनें ताकि app, एम्बेसडर, और gateway पुनःप्रयास एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) में गुणा न हों।
- **समय-सीमाओं का सम्मान करें।** अगर caller एक समय-सीमा या timeout header भेजता है, तो एम्बेसडर को सभी प्रयासों में अधिकतम उतना बजट ख़र्च करना चाहिए ([डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें)।
- **startup और बंद होने का समन्वय करें।** application एम्बेसडर के सुनने से पहले requests भेजना शुरू कर सकता है। जहाँ प्लेटफ़ॉर्म देता है वहाँ मूल sidecar क्रम उपयोग करें, या app से अपने पहले connection का संक्षेप में पुनःप्रयास करवाएँ। बंद होने पर, एम्बेसडर को app के रुकने के बाद ख़ाली होना चाहिए।
- **तैयार proxies पसंद करें।** Envoy, HAProxy, और NGINX को एम्बेसडर के रूप में कॉन्फ़िगर किया जा सकता है और वे आपके लिखे किसी भी चीज़ से तेज़ हैं। अपना केवल तब लिखें जब लॉजिक विशिष्ट हो, जैसे कस्टम shard routing।
- **इसे एक इकाई के रूप में टेस्ट करें।** एम्बेसडर को माँग पर विफल होने वाले एक stub upstream के विरुद्ध चलाएँ और application से स्वतंत्र रूप से प्रयासों, timeouts, और headers पर assert करें।

## ज्ञात उपयोग

- बर्न्स और Oppenheimer एक twemproxy एम्बेसडर वर्णित करते हैं: application उससे बात करता है जिसे वह `localhost` पर एक अकेला memcache मानता है, जबकि twemproxy requests को कई memcache instances में shard करता है। Burns की पुस्तक सर्विस दलाली और एक सर्विस के production और प्रायोगिक वर्ज़नों के बीच requests बाँटने के लिए एम्बेसडर जोड़ती है।
- एनवॉय अक्सर एक प्रति-pod बाहरी proxy के रूप में तैनात होता है; Istio जैसे service meshes हर pod के लिए उस परिनियोजन को स्वचालित करते हैं, एम्बेसडर को mesh-व्यापी infrastructure में सामान्यीकृत करते हुए।
- डैपर एक sidecar चलाता है जिसे applications state stores, pub/sub brokers, और दूसरी सर्विसों तक एक एकसमान API के ज़रिए पहुँचने के लिए `localhost` पर कॉल करते हैं।
- क्लाउड SQL Auth Proxy एक application के बगल में चलता है और Google Cloud पर प्रबंधित डेटाबेस के लिए प्रमाणीकरण और एन्क्रिप्टेड connections संभालता है।

## संबंधित पैटर्न

- [साइडकार](../साइडकार/): application के साथ एक जीवनचक्र साझा करने वाली सहायक प्रक्रिया का सामान्य पैटर्न; एक एम्बेसडर बाहरी कॉलों के लिए विशेषीकृत एक sidecar है।
- [अडैप्टर कंटेनर](../अडैप्टर-कंटेनर/): दर्पण छवि। एक एम्बेसडर app के लिए बाहरी दुनिया प्रस्तुत करता है; एक adapter बाहरी दुनिया के लिए app को एक मानक आकार में प्रस्तुत करता है।
- [सर्विस मेश](../सर्विस-मेश/): हर सर्विस के लिए एम्बेसडर, एक केंद्रीय control plane से कॉन्फ़िगर।
- [प्रॉक्सी](../प्रॉक्सी/): object-स्तर पूर्वज, एक स्थानापन्न जो एक प्रक्रिया के भीतर दूसरे object तक पहुँच नियंत्रित करता है।
- [API गेटवे](../api-गेटवे/): आने वाले ट्रैफ़िक के लिए एक साझा, सर्वर-पक्ष प्रवेश बिंदु, जहाँ एक एम्बेसडर बाहरी ट्रैफ़िक के लिए एक प्रति-client सहायक है।
- [रीट्राई](../रीट्राई/) और [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): सामान्य नीतियाँ जो एक एम्बेसडर application की ओर से लागू करता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक विदेशी model का अर्थ स्तर पर अनुवाद करता है; एक एम्बेसडर transport और connectivity संभालता है, और ज़रूरत पड़ने पर एक पतला अनुवाद होस्ट कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Brendan Burns और David Oppenheimer, “Design patterns for container-based distributed systems”, 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016। <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, अध्याय 3, “Ambassadors”।
- Microsoft, “Ambassador pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Brendan Burns, “The Distributed System ToolKit: Patterns for Composite Containers”, Kubernetes blog, 2015। <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes दस्तावेज़ीकरण, “Sidecar Containers”। <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Envoy दस्तावेज़ीकरण, “What is Envoy”। <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson, “Pattern: Sidecar”, microservices.io। <https://microservices.io/patterns/deployment/sidecar.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>

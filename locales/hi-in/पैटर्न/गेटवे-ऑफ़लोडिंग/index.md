---
title: गेटवे ऑफ़लोडिंग
slug: गेटवे-ऑफ़लोडिंग
category: cloud
kind: pattern
summary: TLS समाप्ति, प्रमाणीकरण, संपीड़न, और दर सीमा जैसी साझा, विशेषीकृत चिंताओं को हर सर्विस से निकालकर एक gateway में ले जाएँ, ताकि सर्विसें बिज़नेस लॉजिक पर ध्यान दे सकें।
aliases:
  - गेटवे भार-हस्तांतरण
  - गेटवे ऑफ़लोडिंग
  - किनारा भार-हस्तांतरण
  - Gateway Offloading
  - Edge offloading
  - TLS offloading
tags:
  - cloud
  - microservices
  - cross-cutting-concerns
  - operations
related:
  - api-गेटवे
  - गेटवे-रूटिंग
  - गेटवे-एग्रीगेशन
  - साइडकार
  - एम्बेसडर
  - गेटकीपर
  - रेट-लिमिटिंग
  - सर्विस-मेश
---
# गेटवे ऑफ़लोडिंग

## सारांश

गेटवे भार-हस्तांतरण उन फ़ीचरों को लेता है जिन्हें हर सर्विस अन्यथा अपने लिए लागू करेगी (TLS प्रमाणपत्र, token सत्यापन, response संपीड़न, दर सीमा, request logging) और उन्हें एक बार, सर्विसों के सामने एक gateway में चलाता है। सर्विसें ऐसे requests प्राप्त करती हैं जो पहले से decrypted, प्रमाणित, और सीमाओं के भीतर हैं। उन चिंताओं का कॉन्फ़िगरेशन एक स्थान पर रहता है, उन लोगों के स्वामित्व में जो इसमें विशेषज्ञ हैं।

## अन्य नाम

किनारा भार-हस्तांतरण (edge offloading)। जब केवल encryption ले जाया जाता है, तो लोग TLS offloading या [TLS termination](https://en.wikipedia.org/wiki/TLS_termination_proxy) की बात करते हैं, और पुराना साहित्य इसे SSL offloading कहता है।

## उद्देश्य

सर्विसों को सरल बनाएँ और दोहराए, त्रुटि-प्रवण infrastructure कोड को घटाएँ, साझा cross-cutting कार्यक्षमता को एक इकाई के रूप में प्रबंधित gateway को सौंपकर।

## समस्या

मान लीजिए एक logistics कंपनी अपने सार्वजनिक API के पीछे बारह सर्विसें चलाती है: shipments, दरें, labels, pickups, tracking, इत्यादि। हर टीम ने अपनी सर्विस जो भी stack उसे उपयुक्त लगा उसमें बनाई: दो Node.js सर्विसें, कई Java सर्विसें, एक Go में, एक Python में।

उनमें से हर एक TLS समाप्त करती है, इसलिए हर एक को प्रमाणपत्र चाहिए। जब प्रमाणपत्र समाप्त होते हैं, तो बारह टीमें उन्हें बदलने को दौड़ती हैं, और एक सर्विस भूल जाती है और एक शनिवार को बंद हो जाती है। हर सर्विस JSON Web Tokens (JWTs) मान्य करती है, पाँच अलग libraries का उपयोग करके; उनमें से एक पुराने डिफ़ॉल्ट के कारण `none` algorithm से हस्ताक्षरित tokens स्वीकार करती है। दर सीमा तीन सर्विसों में मौजूद है, हर एक अलग अर्थों के साथ। संपीड़न कुछ में सक्षम है और दूसरों में नहीं। जब सुरक्षा पूछती है “कौन सी सर्विसें अभी भी TLS 1.0 स्वीकार करती हैं?”, तो कोई बारह कॉन्फ़िगरेशन पढ़े बिना उत्तर नहीं दे सकता।

इनमें से कुछ भी shipment टीम की विशेषज्ञता नहीं, और यह सब सर्विसों में इरादे में एक जैसा है। फिर भी यह बारह बार, बारह थोड़े अलग तरीक़ों से लागू है।

## संदर्भ और प्रभावी कारक

- **cross-cutting चिंताएँ हर जगह एक जैसी हैं।** हर सार्वजनिक सर्विस को TLS, प्रमाणीकरण, और request सीमाएँ चाहिए, और नियम सुसंगत होने चाहिए।
- **विशेष कौशल दुर्लभ हैं।** एक उत्पाद टीम पर कुछ ही developers cipher suites, प्रमाणपत्र rotation, या token सत्यापन किनारा मामलों के विवरण जानते हैं।
- **दोहराव भटकाव पैदा करता है।** बारह कार्यान्वयन वर्ज़न, कॉन्फ़िगरेशन, और सटीकता में अलग होंगे।
- **बहुभाषी stacks साझा libraries को कठिन बनाते हैं।** एक library केवल अपनी भाषा में लिखी सर्विसों की मदद करती है।
- **केंद्रीकरण युग्मन पैदा करता है।** gateway में बहुत अधिक डालें और हर बदलाव gateway टीम की प्रतीक्षा करता है।
- **विश्वास सीमाएँ खिसकती हैं।** एक बार TLS gateway पर समाप्त होने पर, उसके पीछे का ट्रैफ़िक सादा है जब तक आप उसे फिर encrypt न करें, और सर्विसों को gateway की बताई बातों पर भरोसा करना होगा।

## समाधान

उन चिंताओं को चुनें जो वास्तव में साझा और तकनीकी हैं, और उन्हें सर्विसों के बजाय gateway में लागू करें:

- **TLS समाप्ति**: gateway प्रमाणपत्र रखता है, clients के साथ encryption की बातचीत करता है, और ट्रैफ़िक को एक निजी नेटवर्क पर सर्विसों को अग्रेषित करता है (जब नीति आवश्यक करे तो फिर से encrypted)।
- **प्रमाणीकरण**: gateway पहचान प्रदाता की keys के विरुद्ध tokens मान्य करता है और सत्यापित पहचान को विश्वसनीय headers या एक फिर से बनाए आंतरिक token के रूप में सर्विसों को देता है।
- **दर सीमा और कोटा**: प्रति-client या प्रति-key सीमाएँ requests के किसी सर्विस तक पहुँचने से पहले लागू होती हैं।
- **संपीड़न और caching**: response संपीड़न और सार्वजनिक, cache योग्य responses की caching।
- **अवलोकनीयता**: हर request के लिए access logs, request IDs, और metrics, एक प्रारूप में।
- **protocol अनुवाद**: clients को HTTP/2 या HTTP/3, सर्विसों को HTTP/1.1 या gRPC।

प्रतिभागी हैं:

- **Clients**, जो एक सुसंगत किनारा देखते हैं।
- **भार-हस्तांतरण gateway**, साझा नीतियों से कॉन्फ़िगर एक reverse proxy या API gateway।
- **सर्विसें**, जो gateway पर भरोसा करती हैं और सामान्यीकृत, पहले से जाँचे requests प्राप्त करती हैं।
- **प्लेटफ़ॉर्म टीम**, जो gateway कॉन्फ़िगरेशन की एक उत्पाद के रूप में मालिक है।

सर्विसों में जो रहता है वह सब कुछ है जो बिज़नेस अर्थ पर निर्भर करता है। gateway जाँच सकता है कि एक token मान्य है और उसमें `shipments:write` scope है। केवल shipment सर्विस तय कर सकती है कि क्या यह ग्राहक यह विशेष shipment रद्द कर सकता है।

## संरचना

```mermaid
flowchart LR
    C[Clients] -->|HTTPS, JWT| G
    subgraph G[Offloading gateway]
      direction TB
      T[TLS termination] --> A[Token validation]
      A --> RL[Rate limiting]
      RL --> L[Logging, request IDs]
    end
    G -->|internal network,<br/>verified identity headers| S1[Shipments]
    G --> S2[Rates]
    G --> S3[Tracking]
```

हर request क्रम में gateway की साझा चिंताओं की pipeline से गुज़रता है। किसी भी चरण में विफल होने वाला request किनारे पर अस्वीकृत होता है। पास होने वाला सर्विस पर decrypted, प्रमाणित, गिना हुआ, और एक request ID से labeled पहुँचता है। सर्विसों में उसमें से कोई कोड नहीं; वे headers का एक छोटा समूह पढ़ती हैं जिसकी gateway गारंटी देता है।

## उदाहरण

भार-हस्तांतरण आमतौर पर एक reverse proxy में कॉन्फ़िगरेशन है, application कोड नहीं। फिर भी, application पक्ष एक शिक्षाप्रद तरीक़े से बदलता है: सर्विसें अपना token संचालन छोड़ती हैं और gateway से एक सत्यापित पहचान पढ़ती हैं। नीचे का sketch composable middleware से बनी एक न्यूनतम TypeScript gateway pipeline दिखाता है, फिर एक सर्विस जो उस पर निर्भर है।

```typescript
type Handler = (request: Request) => Promise<Response>;
type Middleware = (next: Handler) => Handler;

const compose = (...layers: Middleware[]) => (final: Handler): Handler =>
  layers.reduceRight((next, layer) => layer(next), final);

interface VerifiedToken { sub: string; tenant: string; scopes: string[] }
declare function verifyJwt(token: string): Promise<VerifiedToken | null>; // checks signature, issuer, audience, expiry

const requestId: Middleware = (next) => async (request) => {
  const id = crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const upstream = await next(new Request(request, { headers }));
  const response = new Response(upstream.body, upstream); // fetched headers are immutable, so copy
  response.headers.set("x-request-id", id);
  return response;
};

const authenticate: Middleware = (next) => async (request) => {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? await verifyJwt(header.slice(7)) : null;
  if (!token) return new Response("unauthorized", { status: 401, headers: { "www-authenticate": "Bearer" } });

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  for (const name of [...headers.keys()]) if (name.startsWith("x-auth-")) headers.delete(name); // never trust client copies
  headers.set("x-auth-subject", token.sub);
  headers.set("x-auth-tenant", token.tenant);
  headers.set("x-auth-scopes", token.scopes.join(" "));
  return next(new Request(request, { headers }));
};

function rateLimit(limitPerMinute: number): Middleware {
  const windows = new Map<string, { start: number; count: number }>();
  return (next) => async (request) => {
    const key = request.headers.get("x-auth-tenant") ?? "anonymous";
    const now = Date.now();
    const window = windows.get(key);
    if (!window || now - window.start >= 60_000) windows.set(key, { start: now, count: 1 });
    else if (++window.count > limitPerMinute) {
      const retryAfter = Math.ceil((window.start + 60_000 - now) / 1000);
      return new Response("too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    }
    return next(request);
  };
}

const forwardTo = (baseUrl: string): Handler => async (request) => {
  const url = new URL(request.url);
  return fetch(new URL(url.pathname + url.search, baseUrl), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half", // required by Node.js when streaming a request body
  } as RequestInit);
};

export const shipmentsEdge = compose(requestId, authenticate, rateLimit(600))(forwardTo("http://shipments.internal:8080"));
```

shipment सर्विस में अब कोई JWT library और कोई प्रमाणपत्र नहीं। यह वह पहचान पढ़ती है जिसे gateway ने सत्यापित किया:

```typescript
interface Identity { subject: string; tenant: string; scopes: Set<string> }

function identityFrom(request: Request): Identity {
  const subject = request.headers.get("x-auth-subject");
  const tenant = request.headers.get("x-auth-tenant");
  if (!subject || !tenant) throw new Error("request did not come through the gateway");
  return { subject, tenant, scopes: new Set((request.headers.get("x-auth-scopes") ?? "").split(" ")) };
}

declare const shipments: { cancel(tenant: string, shipmentId: string, by: string): Promise<"canceled" | "too-late"> };

export async function cancelShipment(request: Request, shipmentId: string): Promise<Response> {
  const identity = identityFrom(request);
  if (!identity.scopes.has("shipments:write")) return new Response("forbidden", { status: 403 });
  // Business authorization stays here: only the service knows whether cancellation is still possible.
  const outcome = await shipments.cancel(identity.tenant, shipmentId, identity.subject);
  return outcome === "canceled" ? new Response(null, { status: 204 }) : new Response("already dispatched", { status: 409 });
}
```

in-memory दर सीमक केवल एक gateway instance के लिए काम करता है; एक बेड़े को एक साझा counter भंडार या वितरित सीमाओं वाला एक gateway उत्पाद चाहिए। production में आप पहली listing का लगभग सब कुछ Envoy, NGINX, एक प्रबंधित API gateway, या एक Kubernetes Gateway API कार्यान्वयन में कॉन्फ़िगरेशन के रूप में व्यक्त करेंगे। महत्वपूर्ण हिस्सा अनुबंध है: gateway client-प्रदत्त `x-auth-*` headers हटाता है, अपने सेट करता है, और नेटवर्क सुनिश्चित करता है कि सर्विसों तक केवल gateway के ज़रिए पहुँचा जा सके।

## कब उपयोग करें

- कई सर्विसों को एक ही तकनीकी क्षमता (TLS, token सत्यापन, दर सीमाएँ, संपीड़न) चाहिए और आप एक सुसंगत कार्यान्वयन चाहते हैं।
- प्रमाणपत्र प्रबंधन और दूसरा सुरक्षा कॉन्फ़िगरेशन हर उत्पाद टीम द्वारा दोहराए जाने के बजाय विशेषज्ञों के स्वामित्व में होना चाहिए।
- आप कई भाषाओं में सर्विसें चलाते हैं, इसलिए एक साझा library उन सबको कवर नहीं कर सकती।
- आपको किनारा फ़ीचर चाहिए जो कुछ सर्विसें बिल्कुल नहीं दे सकतीं, जैसे clients को HTTP/3 या legacy सर्विसें जो केवल सादा HTTP बोलती हैं।
- आपको एक नीति बदलाव (एक पुराना TLS वर्ज़न अक्षम करना, एक हस्ताक्षर key बदलना) सभी सर्विसों पर एक साथ लागू करना है।

## कब उपयोग न करें

- बिज़नेस नियमों या domain प्राधिकरण के लिए। “क्या यह ग्राहक यह shipment रद्द कर सकता है?” सर्विस में संबंधित है; इसे gateway में ले जाना gateway को हर domain से जोड़ता है।
- जब आपके पास एक या दो सर्विसें हैं और एक प्रबंधित प्लेटफ़ॉर्म जो पहले से आपके लिए TLS समाप्त करता है। अतिरिक्त component अभी इसके लायक़ नहीं।
- जब नियम या एक [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) हर hop पर शुरू से अंत तक encryption और प्रमाणीकरण आवश्यक करते हैं। आप फिर भी किनारे पर भार-हस्तांतरण कर सकते हैं, लेकिन सर्विसों को भी सत्यापित करना होगा; mutual TLS के साथ एक [सर्विस मेश](../सर्विस-मेश/) पर विचार करें।
- जब gateway टीम बदलाव requests के साथ नहीं चल पाती। अगर हर नया route या नीति सप्ताहों प्रतीक्षा करती है, तो टीमें gateway के चारों ओर route करेंगी, और आपके पास दोनों दुनियाओं का सबसे बुरा है।
- प्रति-instance चिंताओं के लिए जो हर सर्विस के साथ सह-स्थित बेहतर हैं, जैसे एक डेटाबेस के लिए स्थानीय पुनःप्रयास। इसके बजाय एक [साइडकार](../साइडकार/) या [एम्बेसडर](../एम्बेसडर/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर साझा चिंता का एक कार्यान्वयन, सुसंगत रूप से कॉन्फ़िगर | gateway महत्वपूर्ण infrastructure और विफलता का एक संभावित एकल बिंदु बनता है |
| सर्विसें छोटी और domain पर केंद्रित हैं | सर्विसों को gateway पर भरोसा करना होगा, और नेटवर्क को उसे बायपास होने से रोकना होगा |
| विशेषज्ञ सुरक्षा-संवेदनशील कॉन्फ़िगरेशन के मालिक हैं | साझा स्वामित्व gateway बदलाव चाहने वाली टीमों को धीमा कर सकता है |
| भाषाओं और frameworks के पार काम करता है | अतिरिक्त hop latency जोड़ता है और एक जगह जहाँ ग़लत कॉन्फ़िगरेशन सब कुछ प्रभावित करे |
| नीति बदलाव एक साथ हर जगह rollout होते हैं | gateway के पीछे का ट्रैफ़िक फिर से encrypt न होने पर unencrypted है |

केंद्रीय तनाव केंद्रीकरण बनाम स्वायत्तता है। तकनीकी चिंताओं को केंद्रीकृत करना दोहराव हटाता है और उन्हें अधिक सही बनाता है, क्योंकि विशेषज्ञ एक कॉपी बनाए रखते हैं। बहुत अधिक केंद्रीकृत करना gateway को एक साझा निर्भरता में बदलता है जिससे हर टीम को बातचीत करनी होगी। रेखा अर्थ पर खींचें: जो हर सर्विस के लिए एक जैसा और domain से स्वतंत्र है उसका भार-हस्तांतरण करें, वह सब कुछ रखें जिसके लिए यह जानना ज़रूरी है कि एक ऑर्डर या shipment क्या है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बायपास रोकें।** gateway headers पर भरोसा करने वाली सर्विसें gateway के अलावा पहुँच से बाहर होनी चाहिए। निजी networking, network policies, या gateway और सर्विसों के बीच mutual TLS उपयोग करें।
- **सेट करने से पहले हटाएँ।** विश्वसनीय headers की कोई भी client-प्रदत्त कॉपियाँ हटाएँ, फिर अपनी जोड़ें। इसे भूलना एक client को कोई भी पहचान दावा करने देता है।
- **मज़बूत गारंटियों के लिए हस्ताक्षरित आंतरिक tokens को प्राथमिकता दें।** सादे headers के बजाय, gateway एक अल्पकालिक आंतरिक token बना सकता है जिसे सर्विसें सस्ते में सत्यापित करें, जो आकस्मिक उजागरता को बेहतर झेलता है।
- **gateway को अतिरिक्त रूप से चलाएँ।** कई instances, स्वास्थ्य जाँचें, और क्षमता गुंजाइश, क्योंकि हर request उस पर निर्भर है। वितरित दर सीमा को एक साझा भंडार या एक अनुमानित प्रति-instance बजट चाहिए।
- **कॉन्फ़िगरेशन को कोड मानें।** gateway कॉन्फ़िगरेशन को version करें, उसकी समीक्षा करें, एक staging परिवेश में टेस्ट करें, और धीरे-धीरे rollout करें।
- **अवलोकनीयता सुसंगत रखें।** gateway पर request IDs और W3C Trace Context जारी करें ताकि सर्विस logs सहसंबद्ध हो सकें।
- **जानें कि भार-हस्तांतरण कहाँ समाप्त होता है।** किनारा भार-हस्तांतरण north-south ट्रैफ़िक (clients से सर्विसें) संभालता है। सर्विसों के बीच east-west ट्रैफ़िक को अपने नियंत्रण चाहिए, अक्सर एक [सर्विस मेश](../सर्विस-मेश/)।

## ज्ञात उपयोग

- एनजिनएक्स, HAProxy, और Envoy जैसे reverse proxies application सर्वरों के सामने TLS समाप्ति, संपीड़न, और दर सीमा के लिए व्यापक रूप से तैनात हैं।
- एज़्योर एप्लिकेशन गेटवे, एज़्योर एपीआई मैनेजमेंट, अमेज़न एपीआई गेटवे, और गूगल क्लाउड के एपीआई गेटवे जैसे प्रबंधित गेटवे TLS, token सत्यापन, और कोटा का भार-हस्तांतरण करते हैं।
- क्यूबरनेटीज़ Ingress controllers और Kubernetes Gateway API के कार्यान्वयन cluster सर्विसों के लिए TLS समाप्त करते हैं, अक्सर cert-manager द्वारा स्वचालित रूप से जारी प्रमाणपत्रों के साथ।
- कंटेंट डिलीवरी नेटवर्क नेटवर्क किनारे पर TLS, caching, और संपीड़न का भार-हस्तांतरण करते हैं।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): वह component जो आमतौर पर routing और समुच्चयन के साथ भार-हस्तांतरित चिंताओं को होस्ट करता है।
- [गेटवे रूटिंग](../गेटवे-रूटिंग/): requests को सर्विसों पर निर्देशित करता है; अक्सर भार-हस्तांतरण वाले उसी gateway में कॉन्फ़िगर।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): कई backend कॉलें जोड़ता है; एक अलग ज़िम्मेदारी जो वही gateway ले सकता है।
- [साइडकार](../साइडकार/): एक केंद्रीय किनारे के बजाय प्रति सर्विस instance cross-cutting चिंताओं का भार-हस्तांतरण करता है।
- [एम्बेसडर](../एम्बेसडर/): एक सर्विस की बाहर जाने वाली कॉलों के लिए एक प्रक्रिया-बाहर सहायक; भार-हस्तांतरण का client-पक्ष चचेरा भाई।
- [गेटकीपर](../गेटकीपर/): सुरक्षा के लिए सत्यापन को एक अलग host में अलग करता है, जबकि भार-हस्तांतरण सरलता के लिए चिंताओं को केंद्रीकृत करता है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): भार-हस्तांतरित करने की सबसे सामान्य चिंताओं में से एक।
- [सर्विस मेश](../सर्विस-मेश/): भार-हस्तांतरण को हर जगह mutual TLS और नीति के साथ service-to-service ट्रैफ़िक तक बढ़ाता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Gateway Offloading pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Microsoft, “Sidecar pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Chris Richardson, “Pattern: API Gateway / Backends for Frontends”, microservices.io। <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।
- E. Rescorla, “The Transport Layer Security (TLS) Protocol Version 1.3”, RFC 8446, IETF, 2018। <https://www.rfc-editor.org/rfc/rfc8446>
- M. Jones, J. Bradley, और N. Sakimura, “JSON Web Token (JWT)”, RFC 7519, IETF, 2015। <https://www.rfc-editor.org/rfc/rfc7519>
- Kubernetes, “Gateway API” दस्तावेज़ीकरण। <https://gateway-api.sigs.k8s.io/>
- Envoy Proxy दस्तावेज़ीकरण। <https://www.envoyproxy.io/docs>
- Wikipedia, “Reverse proxy”। <https://en.wikipedia.org/wiki/Reverse_proxy>

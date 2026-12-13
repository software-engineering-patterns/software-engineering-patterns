---
title: API गेटवे
slug: api-गेटवे
category: microservices
kind: pattern
summary: अपनी microservices के सामने एक अकेला प्रवेश बिंदु रखें जो client requests को route, संयोजित, और सुरक्षित करे ताकि clients कभी आंतरिक सर्विसों से सीधे बात न करें।
aliases:
  - एपीआई गेटवे
  - एपीआई प्रवेशद्वार
  - किनारा सर्विस
  - API Gateway
  - Edge Service
  - Edge Gateway
tags:
  - microservices
  - api
  - routing
  - security
  - distributed-systems
related:
  - गेटवे-रूटिंग
  - गेटवे-एग्रीगेशन
  - गेटवे-ऑफ़लोडिंग
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - api-कंपोज़िशन
  - सर्वर-साइड-डिस्कवरी
  - रेट-लिमिटिंग
  - फ़साड
---
# API गेटवे

## सारांश

एक एपीआई गेटवे एक सर्वर है जो बाहरी clients और आपकी microservices के बीच बैठता है। clients हर request gateway को भेजते हैं, जो उसे प्रमाणित करता है, सही सर्विस पर route करता है, और कभी-कभी उसे कई सर्विसों पर फैलाकर उत्तरों को मिलाता है। तब आंतरिक सर्विस परिदृश्य स्वतंत्र रूप से बदल सकता है जबकि सार्वजनिक API स्थिर रहता है।

## अन्य नाम

किनारा सर्विस (Edge Service), किनारा गेटवे (Edge Gateway)। माइक्रोसॉफ़्ट का एज़्योर आर्किटेक्चर सेंटर ज़िम्मेदारियों को तीन नामित पैटर्नों में बाँटता है: [गेटवे रूटिंग](../गेटवे-रूटिंग/), [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/), और [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/)।

## उद्देश्य

हर प्रकार के client को एक स्थिर, मोटा, सुरक्षित प्रवेश बिंदु दें, और उससे छिपाएँ कि सिस्टम सर्विसों में कैसे विभाजित है, वे सर्विसें कहाँ चलती हैं, और वे आंतरिक रूप से कौन से protocols बोलती हैं।

## समस्या

एक food delivery कंपनी के पास एक mobile app है जिसकी ऑर्डर screen ऑर्डर स्थिति, courier का स्थान, restaurant का विवरण, मूल्यों के साथ line items, और अर्जित कोई भी loyalty अंक दिखाती है। पर्दे के पीछे वह पाँच सर्विसें हैं: Order, Delivery, Restaurant, Pricing, और Loyalty।

अगर app हर सर्विस को सीधे कॉल करता है, तो कुछ चीज़ें एक साथ ग़लत होती हैं। फ़ोन एक धीमे cellular link पर पाँच round trips करता है, इसलिए screen load होने में सेकंड लगते हैं। हर सर्विस को एक सार्वजनिक पता, एक TLS प्रमाणपत्र, और token सत्यापन और दर सीमा की अपनी कॉपी चाहिए। app सर्विस विभाजन को hard-code करता है: जब टीम बाद में Pricing को Order में मिलाती है, तो app की हर स्थापित कॉपी टूटती है, और app store releases को rollout होने में दिन लगते हैं। कुछ सर्विसें [gRPC](https://en.wikipedia.org/wiki/GRPC) बोलती हैं या संदेश उपभोग करती हैं, जिन्हें एक browser आसानी से कॉल नहीं कर सकता। और हमले की सतह अब एक कठोर दरवाज़े के बजाय हर आंतरिक सर्विस है।

## संदर्भ और प्रभावी कारक

- **सूक्ष्म सर्विसें, मोटे clients।** सर्विसें बिज़नेस क्षमता से बँटी हैं; एक screen को उनमें से कई से डेटा चाहिए।
- **नेटवर्क लागत client के अनुसार भिन्न है।** round trips एक data center के अंदर सस्ते और mobile नेटवर्कों पर महँगे हैं।
- **clients धीरे अपडेट होते हैं।** mobile apps और तृतीय-पक्ष एकीकरण सर्विस refactoring के साथ क़दम मिलाकर नहीं बदले जा सकते।
- **cross-cutting चिंताएँ दोहराती हैं।** प्रमाणीकरण, TLS समाप्ति, दर सीमा, request logging, और CORS (Cross-Origin Resource Sharing) अन्यथा हर सर्विस में फिर से लागू होंगे।
- **protocols भिन्न हैं।** आंतरिक सर्विसें gRPC, messaging, या केवल-आंतरिक परंपराओं वाला HTTP उपयोग कर सकती हैं।
- **एक केंद्रीय component एक जोखिम है।** जिससे हर request गुज़रता है वह एक bottleneck, विफलता का एक अकेला बिंदु, और एक संगठनात्मक अवरोध बिंदु बन सकता है।

## समाधान

किनारे पर एक gateway सर्विस लाएँ। clients केवल gateway का पता जानते हैं। gateway तीन कामों का कोई संयोजन करता है:

- **Routing**: एक बाहरी path, जैसे `/api/orders/*`, को एक आंतरिक सर्विस पर map करें और request अग्रेषित करें, अपने सबसे सरल रूप में एक [reverse proxy](https://en.wikipedia.org/wiki/Reverse_proxy)।
- **संयोजन**: एक client request को कई सर्विसों को कॉल करके संभालें, अक्सर समवर्ती रूप से, और एक response जोड़ें। यह किनारे पर होस्ट किया [API कंपोज़िशन](../api-कंपोज़िशन/) है।
- **भार-हस्तांतरण**: किसी सर्विस तक request पहुँचने से पहले cross-cutting काम एक बार करें: TLS समाप्ति, एक [एक्सेस टोकन](../एक्सेस-टोकन/) मान्य करना, [रेट लिमिटिंग](../रेट-लिमिटिंग/), caching, संपीड़न, और request logging।

gateway सार्वजनिक और आंतरिक protocols के बीच अनुवाद भी करता है, और अक्सर [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) या एक [सर्विस रजिस्ट्री](../सर्विस-रजिस्ट्री/) के ज़रिए सर्विस instances पाता है।

जब अलग clients को बहुत अलग APIs चाहिए, तो आप एक साझा gateway के बजाय प्रति client प्रकार एक gateway चलाते हैं। वह प्रकार [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) है: एक mobile backend, एक web backend, और एक सार्वजनिक साझेदार API, हर एक उस client को बनाने वाली टीम के स्वामित्व में।

प्रतिभागी हैं:

- **Clients**: browsers, mobile apps, साझेदार सिस्टम।
- **एपीआई गेटवे**: अकेला प्रवेश बिंदु, routing table, संयोजन handlers, और किनारा नीतियाँ रखते हुए।
- **Backend सर्विसें**: वे microservices जो वास्तविक काम करती हैं, केवल नेटवर्क के अंदर से पहुँच योग्य।
- **पहचान प्रदाता**: tokens जारी करता है जिन्हें gateway मान्य करता है।
- **सर्विस registry या load balancer**: gateway को बताता है कि स्वस्थ instances कहाँ हैं।

## संरचना

```mermaid
flowchart LR
    M[Mobile app] --> GW
    W[Web app] --> GW
    P[Partner system] --> GW
    subgraph Edge
        GW[API gateway<br/>auth, rate limits, routing, composition]
    end
    subgraph Internal["Internal network"]
        O[Order service]
        D[Delivery service]
        R[Restaurant service]
        L[Loyalty service]
    end
    GW -->|/api/orders/*| O
    GW -->|/api/deliveries/*| D
    GW -->|"GET /api/order-details/:id (fan-out)"| O
    GW --> D
    GW --> R
    GW --> L
```

सरल paths एक सर्विस पर अग्रेषित होते हैं। order-details endpoint एक संयोजन है: gateway पहले Order को कॉल करता है, फिर ऑर्डर के पहचानकर्ताओं का उपयोग करके Delivery, Restaurant, और Loyalty को समानांतर में, और एक document लौटाता है। आंतरिक नेटवर्क तक कुछ भी पहुँचने से पहले हर request किनारा नीतियों से गुज़रता है।

## उदाहरण

यह gateway web-मानक `Request` और `Response` प्रकार उपयोग करता है (Node.js 18 और बाद, Deno, और Bun में उपलब्ध)। यह एक bearer token एक बार मान्य करता है, एक प्रति-client दर सीमा लागू करता है, सादे paths route करता है, और वैकल्पिक सर्विसों के विफल होने पर आंशिक परिणामों के साथ order-details screen संयोजित करता है।

```typescript
type Handler = (req: Request, ctx: RequestContext) => Promise<Response>;

interface RequestContext {
  userId: string;
  requestId: string;
}

interface TokenVerifier {
  verify(token: string): Promise<{ sub: string } | null>;
}

interface RateLimiter {
  tryAcquire(key: string): boolean;
}

const SERVICES = {
  orders: "http://orders.internal:8080",
  deliveries: "http://deliveries.internal:8080",
  restaurants: "http://restaurants.internal:8080",
  loyalty: "http://loyalty.internal:8080",
} as const;

async function callService<T>(base: string, path: string, ctx: RequestContext, timeoutMs = 800): Promise<T> {
  const res = await fetch(base + path, {
    headers: { "x-user-id": ctx.userId, "x-request-id": ctx.requestId },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${base}${path} returned ${res.status}`);
  return (await res.json()) as T;
}

// Plain routing: forward the request to one service, keeping method and body.
function forwardTo(base: string): Handler {
  return async (req, ctx) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("authorization"); // services trust the gateway, not raw client tokens
    headers.set("x-user-id", ctx.userId);
    headers.set("x-request-id", ctx.requestId);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    return fetch(base + url.pathname.replace(/^\/api/, "") + url.search, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      signal: AbortSignal.timeout(2000),
    });
  };
}

interface Order { id: string; restaurantId: string; deliveryId: string; status: string; totalCents: number }

// Composition: one client call, four service calls, one response.
const orderDetails: Handler = async (req, ctx) => {
  const orderId = new URL(req.url).pathname.split("/").pop()!;
  const order = await callService<Order>(SERVICES.orders, `/orders/${orderId}`, ctx);

  const [delivery, restaurant, loyalty] = await Promise.allSettled([
    callService(SERVICES.deliveries, `/deliveries/${order.deliveryId}`, ctx),
    callService(SERVICES.restaurants, `/restaurants/${order.restaurantId}`, ctx),
    callService(SERVICES.loyalty, `/points?orderId=${orderId}`, ctx, 300),
  ]);

  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return Response.json({
    order,
    delivery: value(delivery),
    restaurant: value(restaurant),
    loyalty: value(loyalty), // optional: the screen hides the badge when null
  });
};

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/order-details\/[\w-]+$/, orderDetails],
  [/^\/api\/orders(\/|$)/, forwardTo(SERVICES.orders)],
  [/^\/api\/deliveries(\/|$)/, forwardTo(SERVICES.deliveries)],
];

export function createGateway(tokens: TokenVerifier, limiter: RateLimiter) {
  return async (req: Request): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await tokens.verify(token) : null;
    if (!claims) return new Response("Unauthorized", { status: 401 });
    if (!limiter.tryAcquire(claims.sub)) {
      return new Response("Too Many Requests", { status: 429, headers: { "retry-after": "1" } });
    }

    const path = new URL(req.url).pathname;
    const route = routes.find(([pattern]) => pattern.test(path));
    if (!route) return new Response("Not Found", { status: 404 });

    try {
      return await route[1](req, { userId: claims.sub, requestId });
    } catch (err) {
      console.error(JSON.stringify({ requestId, path, error: String(err) }));
      return new Response("Bad Gateway", { status: 502 });
    }
  };
}

// Usage (Node.js with a fetch-style server adapter, or Deno.serve / Bun.serve)
declare const verifier: TokenVerifier;
declare const limiter: RateLimiter;
const gateway = createGateway(verifier, limiter);
const res = await gateway(
  new Request("https://api.example.com/api/order-details/ord-981", {
    headers: { authorization: "Bearer eyJhbGciOi..." },
  }),
);
console.log(res.status, await res.json());
```

ऑर्डर स्वयं आवश्यक है, इसलिए उसकी विफलता एक `502` बनती है। delivery, restaurant, और loyalty डेटा उपयोगी हैं लेकिन आवश्यक नहीं, इसलिए `Promise.allSettled` screen को जो उपलब्ध है उसके साथ render होने देता है, और loyalty कॉल को एक तंग [टाइमआउट](../टाइमआउट/) मिलता है क्योंकि वह सबसे कम महत्वपूर्ण है। आंतरिक सर्विसें कच्चे token के बजाय एक विश्वसनीय `x-user-id` header प्राप्त करती हैं, जो सामान्य है लेकिन इसका मतलब है आंतरिक नेटवर्क बाहर से पहुँच योग्य नहीं होना चाहिए।

## कब उपयोग करें

- बाहरी clients अन्यथा एक screen render करने के लिए कई सूक्ष्म सर्विसों को कॉल करेंगे।
- आपको mobile apps या साझेदार एकीकरणों को तोड़े बिना सर्विस सीमाएँ refactor करनी हैं।
- कई सर्विसों को एक जैसी किनारा नीतियाँ चाहिए: प्रमाणीकरण, TLS, दर सीमाएँ, CORS, request logging।
- आंतरिक सर्विसें ऐसे protocols उपयोग करती हैं जिन्हें clients नहीं बोल सकते या नहीं बोलने चाहिए।
- आप अपने सार्वजनिक API को अवलोकन, version, और दस्तावेज़ित करने के लिए एक स्थान चाहते हैं।

## कब उपयोग न करें

- आपके पास एक load balancer के पीछे एक monolith या मुट्ठी भर सर्विसें हैं; routing नियमों वाला एक reverse proxy पर्याप्त है।
- ट्रैफ़िक आपके नेटवर्क के अंदर service to service है। mutual TLS और पुनःप्रयास जैसी east-west चिंताएँ एक [सर्विस मेश](../सर्विस-मेश/) या एक library में संबंधित हैं, एक किनारा gateway में नहीं।
- अलग clients को बहुत अलग APIs चाहिए और एक टीम सबके संयोजन लॉजिक की मालिक बन जाएगी; इसके बजाय [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) उपयोग करें।
- आप gateway में बिज़नेस नियम, workflow, या डेटा स्वामित्व डालने के लालच में हैं। वह लॉजिक सर्विसों में संबंधित है।
- latency बजट इतने तंग हैं कि एक अतिरिक्त नेटवर्क hop अस्वीकार्य है और clients विश्वसनीय आंतरिक सिस्टम हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients एक स्थिर API देखते हैं, विभाजन बदलावों से सुरक्षित | बनाने, तैनात करने, scale करने, और अत्यधिक उपलब्ध रखने को एक और component |
| बातूनी screens के लिए कम round trips | हर request पर एक अतिरिक्त नेटवर्क hop |
| cross-cutting नीतियाँ एक बार लागू | एक साझा bottleneck का जोखिम जिसे हर टीम को बदलना होगा |
| छोटी हमले की सतह; आंतरिक सर्विसें निजी रहती हैं | संयोजन कोड बिज़नेस लॉजिक से भरी एक “स्मार्ट” परत में बढ़ सकता है |
| सार्वजनिक और आंतरिक APIs के बीच protocol अनुवाद | संयोजनों में आंशिक विफलता संचालन ग़लत करना आसान है |

केंद्रीय तनाव केंद्रीकरण और स्वायत्तता के बीच है। किनारा चिंताओं को एक स्थान पर रखना दोहराव हटाता है और clients की रक्षा करता है, लेकिन हर टीम अब gateway के कोड, कॉन्फ़िगरेशन, और release चक्र पर निर्भर है। gateway को पतला रखें: routing, नीतियाँ, और सरल संयोजन। जब gateway वह स्थान बन जाए जहाँ हर फ़ीचर पंक्ति में प्रतीक्षा करता है, तो उसे client प्रकार या domain से बाँटें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **routing और नीतियों के लिए कॉन्फ़िगरेशन को प्राथमिकता दें।** Kong, NGINX, Envoy, AWS API Gateway, और Azure API Management जैसे उत्पाद routing, auth, और दर सीमा को घोषणात्मक रूप से संभालते हैं; कोड केवल संयोजन के लिए लिखें।
- **gateway को non-blocking बनाएँ।** यह अपना अधिकांश समय downstream सर्विसों की प्रतीक्षा में बिताता है। कच्चे CPU से अधिक एक asynchronous runtime और connection pooling मायने रखते हैं।
- **हर downstream कॉल की रक्षा करें** timeouts, एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/), और आंशिक परिणामों के लिए एक स्पष्ट नीति से।
- **context आगे बढ़ाएँ।** एक request ID और trace headers (उदाहरण के लिए W3C Trace Context) अग्रेषित करें ताकि आप सर्विसों में एक request का अनुसरण कर सकें।
- **किनारा प्रमाणीकरण को प्राधिकरण से अलग करें।** gateway जाँचता है कि एक token मान्य है; सर्विसें फिर भी तय करती हैं कि क्या यह उपयोगकर्ता इस संसाधन के साथ यह काम कर सकता है।
- **सार्वजनिक API को gateway पर version करें**, और वहाँ पुराने वर्ज़नों को नए सर्विस APIs पर map करें, ताकि सर्विसें हमेशा legacy endpoints न ढोएँ।
- **दर सीमा को throttling से अलग करें।** gateway प्रति-client कोटा लागू करता है ([रेट लिमिटिंग](../रेट-लिमिटिंग/)); सबको धीमा करके एक संघर्षरत backend की रक्षा करना [थ्रॉटलिंग](../थ्रॉटलिंग/) है।
- **परीक्षण।** हर route को उन सर्विसों के विरुद्ध अनुबंध-टेस्ट करें जिन्हें वह कॉल करता है, और failure-injection tests चलाएँ जहाँ एक downstream सर्विस धीमी या बंद है।

## ज्ञात उपयोग

नेटफ़्लिक्स ने कई device प्रकारों को अपनी सर्विसों तक एक प्रवेश बिंदु देने के लिए अपनी API परत और बाद में Zuul gateway बनाया। Amazon API Gateway, Azure API Management, Google Cloud का Apigee, Kong, Tyk, और Spring Cloud Gateway व्यापक रूप से उपयोग होने वाले gateway उत्पाद हैं। Envoy आमतौर पर एक किनारा proxy के रूप में तैनात होता है, और Kubernetes Gateway API के ज़रिए किनारा routing को मानकीकृत करता है।

## संबंधित पैटर्न

- [गेटवे रूटिंग](../गेटवे-रूटिंग/), [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/), [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): एक एपीआई गेटवे की तीन ज़िम्मेदारियाँ, अलग से वर्णित।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): प्रति client प्रकार एक gateway, client टीम के स्वामित्व में।
- [API कंपोज़िशन](../api-कंपोज़िशन/): वह query तकनीक जिसे एक gateway कई सर्विसों से डेटा join करने के लिए उपयोग करता है।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): gateway, एक router के रूप में कार्य करते हुए, सर्विस instances कैसे पाता है।
- [फ़साड](../फ़साड/): object-स्तर पूर्वज; एक gateway सर्विसों के एक समूह पर एक facade है।
- [सर्विस मेश](../सर्विस-मेश/): service-to-service (east-west) ट्रैफ़िक संभालता है, जहाँ gateway client-to-service (north-south) ट्रैफ़िक संभालता है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/) और [एक्सेस टोकन](../एक्सेस-टोकन/): आमतौर पर gateway पर लागू नीतियाँ।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 8, “External API patterns”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: API Gateway / Backends for Frontends”, microservices.io। <https://microservices.io/patterns/apigateway.html>
- Microsoft, “API gateways”, Azure Architecture Center, microservices डिज़ाइन मार्गदर्शिका। <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Microsoft, “Gateway Routing pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, “Gateway Aggregation pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, “Gateway Offloading pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Sam Newman, “Pattern: Backends For Frontends”, samnewman.io, 2015। <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Kubernetes Gateway API दस्तावेज़ीकरण। <https://gateway-api.sigs.k8s.io/>

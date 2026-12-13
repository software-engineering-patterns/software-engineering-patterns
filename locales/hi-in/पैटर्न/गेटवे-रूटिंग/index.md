---
title: गेटवे रूटिंग
slug: गेटवे-रूटिंग
category: cloud
kind: pattern
summary: कई सर्विसों, या एक सर्विस के कई वर्ज़नों, को एक अकेले endpoint के पीछे उजागर करें और एक gateway को हर request को उसके path, host, headers, या दूसरी विशेषताओं के आधार पर सही backend पर route करने दें।
aliases:
  - गेटवे रूटिंग
  - गेटवे मार्ग-निर्धारण
  - अनुरोध मार्ग-निर्धारण
  - Gateway Routing
  - Layer 7 routing
  - Request routing
tags:
  - cloud
  - microservices
  - routing
  - deployment
related:
  - api-गेटवे
  - गेटवे-एग्रीगेशन
  - गेटवे-ऑफ़लोडिंग
  - कंटेंट-आधारित-राउटर
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - कैनरी-रिलीज़
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - सर्वर-साइड-डिस्कवरी
---
# गेटवे रूटिंग

## सारांश

गेटवे रूटिंग एक सार्वजनिक endpoint पर एक gateway रखता है और उससे हर request को उचित backend सर्विस पर अग्रेषित करवाता है, ऐसे नियमों का उपयोग करके जो path, host नाम, HTTP method, headers, या query parameters पर मेल खाते हैं। clients एक पता जानते हैं; उस पते से सर्विसों तक का mapping gateway कॉन्फ़िगरेशन में रहता है। वह अप्रत्यक्षता आपको clients को बताए बिना सर्विसों को बाँटने, मिलाने, ले जाने, और version करने देती है।

## अन्य नाम

परत 7 मार्ग-निर्धारण (layer 7 routing, [OSI model](https://en.wikipedia.org/wiki/OSI_model) की application परत के नाम पर), अनुरोध मार्ग-निर्धारण (request routing), path-आधारित या host-आधारित मार्ग-निर्धारण।

## उद्देश्य

clients द्वारा उपयोग किए पतों को अपनी सर्विसों की topology से अलग करें, requests को एक अकेले endpoint से route करके जो उन्हें सही backend सर्विस या वर्ज़न पर map करता है।

## समस्या

एक यात्रा बुकिंग कंपनी `api.example.com` पर एक application से शुरू करती है। दो वर्षों में यह application को सर्विसों में तोड़ती है: उड़ानें, होटल, कार किराया, भुगतान, और उपयोगकर्ता प्रोफ़ाइल। हर सर्विस को अपना host नाम और port मिलता है। web front end, iOS app, Android app, और तीन साझेदार एकीकरण अब हर एक पाँच base URLs की सूची रखते हैं।

फिर होटल सर्विस खोज और बुकिंग में बँटती है। हर client को एक छठा पता सीखना होता है। भुगतान टीम एक नए region में जाना चाहती है, जो उसका host नाम बदलता है। एक साझेदार ने पुराना उड़ान URL एक ऐसे सिस्टम में hard-code किया जिसे वे साल में दो बार अपडेट करते हैं। हर infrastructure बदलाव टीमों और कंपनियों के पार एक समन्वित release बन जाता है।

वही समस्या वर्ज़नों के साथ दिखती है। उड़ानों के लिए एक नया मूल्य निर्धारण engine rollout करने के लिए, आप चाहते हैं कि 5 प्रतिशत ट्रैफ़िक वर्ज़न 2 पर जाए जबकि 95 प्रतिशत वर्ज़न 1 पर रहे। अगर clients पता चुनते हैं, तो आप उस विभाजन को नियंत्रित नहीं कर सकते; अगर हर client को विभाजन लागू करना है, तो आपके पास उसके छह कार्यान्वयन हैं।

## संदर्भ और प्रभावी कारक

- **clients को एक स्थिर अनुबंध पर निर्भर होना चाहिए।** आपकी आंतरिक संरचना के साथ बदलने वाले पते उन client बदलावों को मजबूर करते हैं जिन्हें आप नियंत्रित नहीं करते।
- **सर्विस सीमाएँ विकसित होती हैं।** सर्विसों को बाँटना, मिलाना, और स्थानांतरित करना एक स्वस्थ microservice architecture का सामान्य हिस्सा है।
- **तैनातियाँ ट्रैफ़िक नियंत्रण चाहती हैं।** canary releases, blue-green switches, और A/B tests को किसी की ज़रूरत है जो प्रति request तय करे कि कौन सा वर्ज़न उत्तर देता है।
- **एक अकेला प्रवेश बिंदु विफलता का एक अकेला बिंदु है।** gateway को अत्यधिक उपलब्ध और तेज़ होना चाहिए।
- **routing नियम जमा होते हैं।** स्वामित्व और tests के बिना, एक gateway की routing table ओवरलैप करती regular expressions की एक अपठनीय सूची में बढ़ती है।
- **हर hop latency लेता है।** routing हर request में एक छोटा लेकिन वास्तविक ऊपरी भार जोड़ता है।

## समाधान

अकेले सार्वजनिक endpoint पर एक gateway तैनात करें, आमतौर पर एक reverse proxy। routing नियमों का एक क्रमबद्ध समूह कॉन्फ़िगर करें। हर नियम में है:

- **एक मेल**: path prefix, सटीक path, host नाम, method, header मान, query parameter, या एक भारित यादृच्छिक चुनाव।
- **एक गंतव्य**: एक backend सर्विस, आमतौर पर [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/) या एक load balancer से हल किए तार्किक नाम से।
- **वैकल्पिक rewrites**: एक path prefix हटाएँ, एक header जोड़ें, host बदलें।

gateway हर request का नियमों के विरुद्ध मूल्यांकन करता है और उसे पहले मेल (या उत्पाद के आधार पर सबसे विशिष्ट मेल) पर अग्रेषित करता है। यह request का अर्थ नहीं बदलता या responses नहीं जोड़ता।

प्रतिभागी हैं:

- **Clients**: एक base URL उपयोग करते हैं।
- **Routing gateway**: route table रखता है और requests अग्रेषित करता है।
- **Backend सर्विसें और वर्ज़न**: हर एक एक गंतव्य के रूप में पंजीकृत।
- **Route table स्वामी**: एक प्लेटफ़ॉर्म टीम या एक GitOps repository जहाँ हर सर्विस टीम अपने routes का योगदान करती है।

यह तीन Azure gateway पैटर्नों में सबसे संकीर्ण है। [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) एक request को कई सर्विसों पर भेजता है और परिणाम मिलाता है। [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/) TLS जैसी साझा चिंताओं को gateway में ले जाता है। routing केवल उत्तर देता है “यह request कहाँ जाता है?” enterprise integration के [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) से तुलना करें, जो synchronous HTTP requests के बजाय एक चैनल पर संदेशों के लिए वही निर्णय लेता है, और मार्टिन फ़ाउलर के [गेटवे](../गेटवे/) से, एक object जो आपके कोड के अंदर एक बाहरी सिस्टम तक पहुँच को लपेटता है।

## संरचना

```mermaid
flowchart LR
    C[Clients] --> G{Routing gateway<br/>api.example.com}
    G -->|/flights/*, 95%| F1[Flights v1]
    G -->|/flights/*, 5%| F2[Flights v2]
    G -->|/hotels/search/*| HS[Hotel search]
    G -->|/hotels/bookings/*| HB[Hotel booking]
    G -->|/payments/*| P[Payments]
    G -->|anything else| L[Legacy monolith]
```

हर request एक पते पर प्रवेश करता है। gateway path को अपनी table के विरुद्ध मिलाता है, एक गंतव्य चुनता है (उड़ान ट्रैफ़िक को भार से बाँटते हुए), और request अग्रेषित करता है। अंतिम catch-all route कुछ भी बेमेल को legacy monolith पर भेजता है, जो ठीक वैसे है जैसे [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) migration काम करता है: routes एक-एक करके catch-all से नई सर्विसों पर जाते हैं।

## उदाहरण

नीचे का TypeScript router path-prefix और header मेल, canaries के लिए भारित गंतव्य, prefix हटाना, और एक sticky key का समर्थन करता है ताकि एक दिया उपयोगकर्ता एक canary के दौरान लगातार एक ही वर्ज़न देखे।

```typescript
interface WeightedTarget { url: string; weight: number }

interface RouteRule {
  name: string;
  pathPrefix: string;
  methods?: ReadonlyArray<string>;
  header?: { name: string; equals: string };
  stripPrefix?: string; // remove this leading path before forwarding
  targets: ReadonlyArray<WeightedTarget>;
}

// Stable hash in [0, 1) so the same user lands on the same canary bucket.
function bucket(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}

function chooseTarget(targets: ReadonlyArray<WeightedTarget>, stickyKey: string | null): WeightedTarget {
  const total = targets.reduce((sum, t) => sum + t.weight, 0);
  let point = (stickyKey ? bucket(stickyKey) : Math.random()) * total;
  for (const target of targets) {
    if ((point -= target.weight) < 0) return target;
  }
  return targets[targets.length - 1]!;
}

export class RoutingGateway {
  // Longest prefix first, so /hotels/search wins over /hotels.
  private readonly rules: RouteRule[];

  constructor(rules: RouteRule[], private readonly fallback: string) {
    this.rules = [...rules].sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);
  }

  resolve(request: Request): { rule: string; target: URL } {
    const url = new URL(request.url);
    const rule = this.rules.find(
      (r) =>
        (url.pathname === r.pathPrefix || url.pathname.startsWith(r.pathPrefix + "/")) &&
        (!r.methods || r.methods.includes(request.method)) &&
        (!r.header || request.headers.get(r.header.name) === r.header.equals),
    );
    if (!rule) return { rule: "fallback", target: new URL(url.pathname + url.search, this.fallback) };

    const chosen = chooseTarget(rule.targets, request.headers.get("x-user-id"));
    const path = rule.stripPrefix && url.pathname.startsWith(rule.stripPrefix)
      ? url.pathname.slice(rule.stripPrefix.length) || "/"
      : url.pathname;
    return { rule: rule.name, target: new URL(path + url.search, chosen.url) };
  }

  async handle(request: Request): Promise<Response> {
    const { rule, target } = this.resolve(request);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", new URL(request.url).host);
    headers.set("x-route", rule);
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      duplex: "half",
      redirect: "manual", // let the client see backend redirects
    } as RequestInit);
  }
}
```

route table डेटा है, जो routing को बदलने में सस्ता बनाता है:

```typescript
const gateway = new RoutingGateway(
  [
    {
      name: "flights",
      pathPrefix: "/flights",
      stripPrefix: "/flights",
      targets: [
        { url: "http://flights-v1.internal", weight: 95 },
        { url: "http://flights-v2.internal", weight: 5 }, // canary
      ],
    },
    {
      name: "flights-beta-testers",
      pathPrefix: "/flights/quotes",
      header: { name: "x-beta", equals: "pricing-v2" },
      stripPrefix: "/flights",
      targets: [{ url: "http://flights-v2.internal", weight: 1 }],
    },
    { name: "hotel-search", pathPrefix: "/hotels/search", targets: [{ url: "http://hotel-search.internal", weight: 1 }] },
    { name: "hotel-booking", pathPrefix: "/hotels/bookings", methods: ["GET", "POST", "DELETE"], targets: [{ url: "http://hotel-booking.internal", weight: 1 }] },
    { name: "payments", pathPrefix: "/payments", targets: [{ url: "http://payments.eu-west.internal", weight: 1 }] },
  ],
  "http://legacy-monolith.internal", // strangler fig: everything not yet migrated
);

const decision = gateway.resolve(new Request("https://api.example.com/flights/quotes?from=SEA&to=JFK", {
  headers: { "x-beta": "pricing-v2" },
}));
console.log(decision.rule, decision.target.href); // flights-beta-testers http://flights-v2.internal/quotes?from=SEA&to=JFK
```

beta नियम उस request के लिए जीतता है क्योंकि उसका prefix लंबा है और उसका header मेल खाता है। header के बिना एक उपयोगकर्ता भारित `flights` नियम पर गिरता है, जहाँ उसका `x-user-id` स्थिर रूप से तय करता है कि क्या वह 5 प्रतिशत canary में उतरता है। prefix हटाना और base-path संचालन routing ग़लतियों का सबसे सामान्य स्रोत हैं, इसलिए एक route table इस जैसे unit tests के योग्य है जो query strings सहित सटीक लक्ष्य URLs assert करें।

## कब उपयोग करें

- clients को कई सर्विसों तक पहुँचना है और आप चाहते हैं कि वे एक base URL उपयोग करें जो आंतरिक पुनर्गठन से बचा रहे।
- आप एक सर्विस के कई वर्ज़न एक साथ चलाते हैं और एक [कैनरी रिलीज़](../कैनरी-रिलीज़/), [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/), या A/B test के लिए ट्रैफ़िक बाँटना है।
- आप एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) दृष्टिकोण से एक monolith से migrate कर रहे हैं और endpoints को एक-एक करके ले जाना है।
- आप सरल TLS, DNS, और firewall नियमों के लिए सार्वजनिक endpoints को एक domain के पीछे समेकित करना चाहते हैं।
- अलग tenants या regions को एक सार्वजनिक पता साझा करते हुए अलग backends से सेवा मिलनी चाहिए।

## कब उपयोग न करें

- एक अकेले वर्ज़न वाली एक अकेली सर्विस: एक load balancer पर्याप्त है।
- एक cluster में आंतरिक service-to-service कॉलें जिसमें पहले से service discovery और एक [सर्विस मेश](../सर्विस-मेश/) है; उन्हें एक किनारा gateway से वापस भेजना latency और एक bottleneck जोड़ता है।
- जब clients को एक response में कई सर्विसों से डेटा चाहिए। routing responses नहीं जोड़ सकता; वह [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) है।
- जब routing निर्णयों को बिज़नेस डेटा चाहिए, जैसे एक डेटाबेस lookup के आधार पर “premium ग्राहकों को तेज़ cluster पर भेजें”। gateway को stateless रखें और वह निर्णय एक सर्विस में रखें, या विशेषता को एक हस्ताक्षरित token claim में encode करें जिसे gateway पढ़ सके।
- जब बहुत उच्च throughput या बहुत कम latency ट्रैफ़िक, जैसे streaming media, हर byte पर gateway का ऊपरी भार चुकाएगा। इसके बजाय DNS या load-balancer स्तर पर route करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients एक स्थिर endpoint देखते हैं | प्रतिकृत न होने पर gateway विफलता का एक अकेला बिंदु है |
| सर्विसें client बदलावों के बिना बँट, मिल, या जा सकती हैं | हर request में एक नेटवर्क hop और कुछ latency जोड़ता है |
| ट्रैफ़िक विभाजन canaries, blue-green, और A/B tests सक्षम करता है | अनुशासन के बिना route tables जटिल और ओवरलैपिंग बढ़ती हैं |
| TLS, DNS, और firewall कॉन्फ़िगरेशन सरल बनाता है | एक ग़लत कॉन्फ़िगर route कई सर्विसों को एक साथ तोड़ सकता है |
| monoliths से क्रमिक migration का समर्थन करता है | log न करने पर छिपा सकता है कि किस सर्विस ने वास्तव में एक request संभाला |

केंद्रीय तनाव अप्रत्यक्षता बनाम पारदर्शिता है। gateway का मूल्य यह छिपाने से आता है कि requests कहाँ जाते हैं, और वही छिपाव विफलताओं का निदान कठिन और ग़लत routes को पहचानना कठिन बनाता है। अप्रत्यक्षता रखें, लेकिन उसे अवलोकनीय बनाएँ: हर request के लिए मेल खाया नियम और गंतव्य log करें, route table उजागर करें, और उसे कोड की तरह टेस्ट करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सबसे-लंबे-prefix या स्पष्ट प्राथमिकता को प्राथमिकता दें।** अस्पष्ट क्रम क्लासिक routing bug है। प्राथमिकता नियम स्पष्ट करें और उसे टेस्ट करें।
- **path सीमाओं पर नज़र रखें।** `/pay` का एक prefix `/payments` से भी मेल खाता है जब तक आप खंड सीमाओं पर मेल न करें, जैसा उदाहरण करता है।
- **route table टेस्ट करें।** प्रतिनिधि requests के लिए सटीक लक्ष्य URLs assert करें, prefix हटाने और query strings सहित।
- **canaries को sticky बनाएँ।** एक स्थिर key (उपयोगकर्ता ID, session ID) को hash करें ताकि एक उपयोगकर्ता हर request पर वर्ज़नों के बीच न पलटे।
- **निर्णय log करें।** हर request पर मेल खाया नियम और लक्ष्य रिकॉर्ड करें, और गैर-production परिवेशों में इसे एक response header के रूप में जोड़ें।
- **स्वामित्व वितरित करें।** सर्विस टीमों को समीक्षा के साथ एक साझा कॉन्फ़िगरेशन repository में अपने routes की मालिक होने दें, या Kubernetes Gateway API जैसा एक मॉडल उपयोग करें, जहाँ application टीमें प्लेटफ़ॉर्म टीम द्वारा चलाए एक gateway से routes जोड़ती हैं।
- **स्वास्थ्य जाँच को loop में रखें।** केवल स्वस्थ backends पर route करें; [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) के साथ जोड़ें।
- **जानबूझकर version करें।** path-आधारित (`/v2/`) और header-आधारित versioning दोनों routing के ज़रिए काम करते हैं; एक चुनें और उसे सुसंगत रूप से लागू करें।

## ज्ञात उपयोग

- एनजिनएक्स, HAProxy, Envoy, और Traefik अनगिनत web applications के सामने host और path से route करते हैं।
- क्यूबरनेटीज़ Ingress resources और Kubernetes Gateway API का `HTTPRoute` path, header, और भारित routing को घोषणात्मक रूप से व्यक्त करते हैं।
- एज़्योर एप्लिकेशन गेटवे, एज़्योर फ़्रंट डोर, अमेज़न एपीआई गेटवे, और एडब्ल्यूएस एप्लिकेशन लोड बैलेंसर के listener नियम प्रबंधित path और host routing देते हैं।
- नेटफ़्लिक्स Zuul ने Netflix के API के लिए routing किनारे के रूप में सेवा की और ट्रैफ़िक के एक अंश को route करके canary और stress testing का समर्थन किया।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): व्यापक प्रवेश-बिंदु पैटर्न; routing उसका सबसे बुनियादी कर्तव्य है।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): एक request को कई सर्विसों पर फैलाता है, जहाँ routing उसे एक पर भेजता है।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): cross-cutting चिंताओं को केंद्रीकृत करता है, आमतौर पर उसी gateway में।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): messaging समकक्ष, संदेश सामग्री के आधार पर एक चैनल चुनता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक legacy सिस्टम से कार्यक्षमता को एक बार में एक route ले जाने के लिए एक routing परत उपयोग करता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक नए वर्ज़न को उपयोगकर्ताओं के एक छोटे हिस्से को उजागर करने के लिए भारित routing पर निर्भर है।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): एक routing बदलाव से दो परिवेशों के बीच सारा ट्रैफ़िक बदलता है।
- [सर्वर-साइड डिस्कवरी](../सर्वर-साइड-डिस्कवरी/): उन तार्किक गंतव्यों को हल करता है जिन्हें routing नियम नाम देते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Gateway Routing pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, “Strangler Fig pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson, “Pattern: API Gateway / Backends for Frontends”, microservices.io। <https://microservices.io/patterns/apigateway.html>
- Martin Fowler, “StranglerFigApplication”, martinfowler.com, 2004। <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Danilo Sato, “CanaryRelease”, martinfowler.com, 2014। <https://martinfowler.com/bliki/CanaryRelease.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। “Content-Based Router” देखें। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Kubernetes, “Gateway API” दस्तावेज़ीकरण। <https://gateway-api.sigs.k8s.io/>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।

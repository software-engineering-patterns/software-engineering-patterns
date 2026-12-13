---
title: HATEOAS
slug: hateoas
category: api-design
kind: pattern
summary: हर API response में वर्तमान में अनुमत अगली actions के links शामिल करें, ताकि clients स्वयं URLs और नियम बनाने के बजाय server-प्रदत्त links का पालन करके navigate करें और state बदलें।
aliases:
  - हेटिओस
  - एप्लिकेशन स्टेट के इंजन के रूप में हाइपरमीडिया
  - हाइपरमीडिया एपीआई
  - हाइपरमीडिया नियंत्रण
  - HATEOAS
  - Hypermedia as the Engine of Application State
  - Hypermedia API
  - Hypermedia controls
tags:
  - rest
  - hypermedia
  - http
  - api
related:
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
  - पेजिनेशन
  - कंटेंट-नेगोशिएशन
  - api-वर्ज़निंग
  - टॉलरेंट-रीडर
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - फ़ाइनाइट-स्टेट-मशीन
---
# HATEOAS

## सारांश

HATEOAS (Hypermedia as the Engine of Application State) का मतलब है कि एक API response client को बताता है कि यह आगे क्या कर सकता है, links और forms के रूप में, और client उनका पालन करके कार्य करता है। client एक अकेला प्रवेश बिंदु और link relation नामों का एक सेट जानता है; server तय करता है कि कौन से संक्रमण उपलब्ध हैं और वे कहाँ रहते हैं। URL संरचना और कई workflow नियम client कोड से बाहर और server में चले जाते हैं।

## अन्य नाम

एप्लिकेशन स्टेट के इंजन के रूप में हाइपरमीडिया (Hypermedia as the Engine of Application State); hypermedia API; hypermedia नियंत्रण। यह Richardson Maturity Model के स्तर 3 से मेल खाता है, जिसे Martin Fowler का लेख “Hypermedia Controls” नाम देता है।

## उद्देश्य

हर प्रतिनिधित्व के अंदर उपलब्ध संक्रमण देकर clients को server के URL layout और state-संक्रमण नियमों से अलग करें, ताकि server clients को तोड़े बिना workflows और पते विकसित कर सके।

## समस्या

एक online store के order API में इस बारे में एक दर्जन नियम हैं कि एक order के साथ क्या हो सकता है। एक draft संपादित, जमा, या हटाया जा सकता है। एक जमा order का भुगतान या रद्द किया जा सकता है। एक भुगतान किया order केवल 30 मिनट के भीतर रद्द किया जा सकता है, और ship होने के बाद कभी नहीं। एक credit सीमा से ऊपर के orders को पहले एक स्वीकृति चरण चाहिए।

web app, iOS app, Android app, और दो partner integrations सभी उन नियमों को दोहराते हैं यह तय करने के लिए कि कौन से बटन दिखाएँ और कौन से URLs बुलाएँ। जब व्यवसाय “5,000 euros से ऊपर के orders को एक दूसरी स्वीकृति चाहिए” जोड़ता है, पाँच टीमें अपना कोड बदलती हैं, उनमें से दो इसे थोड़ा ग़लत करती हैं, और कुछ हफ़्तों तक Android app एक “Pay” बटन दिखाता है जो दबाने पर `409 Conflict` लौटाता है। इस बीच backend टीम भुगतानों को अपने host नाम वाली एक अलग सर्विस में बाँटना चाहती है, और नहीं कर सकती, क्योंकि हर client में `/orders/{id}/payment` hardcoded है।

clients दो चीज़ों से जुड़े हैं जिनके वे मालिक नहीं होने चाहिए: server का पता स्थान और server की state machine।

## संदर्भ और प्रभावी कारक

- **workflows clients के ship होने से अधिक बार बदलते हैं।** विशेष रूप से mobile apps पुराने संस्करणों पर वर्षों तक install रहते हैं।
- **व्यावसायिक नियम server पर होने चाहिए।** उन्हें फिर से लागू करने वाले clients तालमेल से बाहर भटकते हैं।
- **URL layouts कार्यान्वयन विवरण हैं।** एक क्षमता को दूसरी सर्विस, host, या पथ पर ले जाने के लिए client release की ज़रूरत नहीं होनी चाहिए।
- **clients को अभी भी अर्थ समझना होता है।** एक link बेकार है जब तक client नहीं जानता कि “pay” या “cancel” का क्या मतलब है; hypermedia पते और उपलब्धता ले जाता है, semantics नहीं।
- **payload आकार और बातूनीपन मायने रखते हैं।** links bytes जोड़ते हैं, और उनका पालन round trips जोड़ता है।
- **tooling स्थिर endpoints की अपेक्षा करता है।** code generators और API दस्तावेज़ीकरण आमतौर पर एक स्थिर URL tree का वर्णन करते हैं, जो खोजे गए links के साथ अटपटा फिट होता है।

## समाधान

हर प्रतिनिधित्व को hypermedia नियंत्रण वहन कराएँ: links (और, जहाँ उपयोगी, method और fields का वर्णन करने वाले forms) एक link relation प्रकार के साथ टिप्पणी किए। server एक नियंत्रण केवल तब शामिल करता है जब वह संक्रमण इस caller के लिए वर्तमान में अनुमत हो। clients एक प्रसिद्ध प्रवेश बिंदु से शुरू करते हैं, relation नाम से नियंत्रण खोजते हैं, और उनका पालन करते हैं।

प्रतिभागी हैं:

- **Entry point**: वह एक URL जिसके साथ client विन्यस्त है, अक्सर शीर्ष-स्तर collections के links लौटाता है।
- **Representation**: संसाधन state और इसके hypermedia नियंत्रण, एक media type में जो परिभाषित करता है कि links कैसे व्यक्त होते हैं (उदाहरण के लिए HAL, JSON:API, Siren, या एक दस्तावेज़ित `links` object के साथ सादा JSON)।
- **Link relation**: वह नाम जो एक link को इसका अर्थ देता है, जैसे `self`, `next`, `payment`, या `cancel`। मानक relations IANA द्वारा [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288) के तहत पंजीकृत हैं; domain-विशिष्ट वाले API द्वारा दस्तावेज़ित या URIs के रूप में व्यक्त होते हैं।
- **Server-side link builder**: वह घटक जो state और अनुमतियों का निरीक्षण करता है और तय करता है कि कौन से नियंत्रण उत्सर्जित करने हैं।
- **Hypermedia client**: कोड जो relation नाम से navigate करता है और URLs को अपारदर्शी मानता है।

यह वह बाधा है जिसे Roy Fielding ने अपने शोध-प्रबंध में [REST](https://en.wikipedia.org/wiki/REST) के एकसमान interface के हिस्से के रूप में नाम दिया, और 2008 के एक blog post में उन्होंने तर्क दिया कि जो API इसका पालन नहीं करता उसे स्वयं को RESTful नहीं कहना चाहिए। व्यवहार में यह [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/) पर बनता है: संसाधन आपको link करने के लिए चीज़ें देते हैं, और HATEOAS clients को बताता है कि कौन से links अभी live हैं।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Draft: follow "orders" then POST
    Draft --> Submitted: follow "submit"
    Draft --> [*]: follow "delete"
    Submitted --> AwaitingApproval: follow "pay" (over credit limit)
    Submitted --> Paid: follow "pay"
    AwaitingApproval --> Paid: follow "approve"
    Submitted --> Canceled: follow "cancel"
    Paid --> Canceled: follow "cancel" (within 30 minutes)
    Paid --> Shipped
```

diagram order की [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) है, और “follow” label वाला हर तीर एक link है जिसे server केवल तब उत्सर्जित करता है जब वह संक्रमण वैध हो। एक order render करता client एक “Cancel” बटन तभी और केवल तभी दिखाता है जब एक `cancel` link मौजूद हो। जब 30-मिनट की खिड़की बंद होती है, link अगले response से ग़ायब हो जाता है, और हर client बिना जाने क्यों action की पेशकश बंद कर देता है। यह web के पीछे का [hypermedia](https://en.wikipedia.org/wiki/Hypermedia) विचार है, machine clients पर लागू: एक browser भी एक site की URL योजना नहीं जानता; यह पृष्ठ में links का पालन करता है।

## उदाहरण

server पक्ष order की state और caller की अनुमतियों से links बनाता है। प्रतिनिधित्व HAL की परंपराओं (relation द्वारा keyed `_links`) का पालन करता है, एक `method` संकेत के साथ विस्तारित ताकि clients अनुमान न लगाएँ।

```typescript
type OrderStatus = "DRAFT" | "SUBMITTED" | "AWAITING_APPROVAL" | "PAID" | "SHIPPED" | "CANCELED";

interface Link {
  href: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  title?: string;
}

interface OrderRecord {
  id: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  paidAt?: Date;
}

interface Caller {
  customerId: string;
  canApprove: boolean;
  creditLimitCents: number;
}

interface OrderRepresentation {
  id: string;
  status: OrderStatus;
  total: { amountCents: number; currency: string };
  _links: Record<string, Link>;
}

const CANCEL_WINDOW_MS = 30 * 60 * 1000;

export function representOrder(order: OrderRecord, caller: Caller, baseUrl: string, now = new Date()): OrderRepresentation {
  const self = `${baseUrl}/orders/${order.id}`;
  const links: Record<string, Link> = { self: { href: self } };

  switch (order.status) {
    case "DRAFT":
      links.edit = { href: self, method: "PATCH" };
      links.submit = { href: `${self}/submission`, method: "POST" };
      links.delete = { href: self, method: "DELETE" };
      break;
    case "SUBMITTED":
      // Payments live in another service; clients never see the difference.
      links.pay = { href: `https://payments.example.com/intents?order=${order.id}`, method: "POST", title: "Pay for this order" };
      links.cancel = { href: `${self}/cancellation`, method: "POST" };
      break;
    case "AWAITING_APPROVAL":
      if (caller.canApprove) links.approve = { href: `${self}/approval`, method: "POST" };
      break;
    case "PAID":
      if (order.paidAt && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS) {
        links.cancel = { href: `${self}/cancellation`, method: "POST" };
      }
      links.receipt = { href: `${self}/receipt` };
      break;
    case "SHIPPED":
      links.tracking = { href: `${self}/shipment` };
      break;
    case "CANCELED":
      break;
  }

  return {
    id: order.id,
    status: order.status,
    total: { amountCents: order.totalCents, currency: order.currency },
    _links: links,
  };
}
```

एक ताज़ा जमा order का response ऐसा दिखता है:

```json
{
  "id": "o-7781",
  "status": "SUBMITTED",
  "total": { "amountCents": 48900, "currency": "EUR" },
  "_links": {
    "self": { "href": "https://shop.example.com/api/orders/o-7781" },
    "pay": { "href": "https://payments.example.com/intents?order=o-7781", "method": "POST", "title": "Pay for this order" },
    "cancel": { "href": "https://shop.example.com/api/orders/o-7781/cancellation", "method": "POST" }
  }
}
```

client एक प्रवेश बिंदु से शुरू करता है और relation नाम से navigate करता है। यह कभी एक पथ नहीं जोड़ता।

```typescript
interface Resource {
  _links: Record<string, Link>;
}

export class LinkNotAvailableError extends Error {
  constructor(public readonly rel: string) {
    super(`Transition "${rel}" is not available on this resource`);
    this.name = "LinkNotAvailableError";
  }
}

export class HypermediaClient {
  constructor(private readonly entryPoint: string, private readonly token: string) {}

  async root<T extends Resource>(): Promise<T> {
    return this.request<T>({ href: this.entryPoint });
  }

  can(resource: Resource, rel: string): boolean {
    return rel in resource._links;
  }

  async follow<T extends Resource>(resource: Resource, rel: string, body?: unknown): Promise<T> {
    const link = resource._links[rel];
    if (!link) throw new LinkNotAvailableError(rel);
    return this.request<T>(link, body);
  }

  private async request<T>(link: Link, body?: unknown): Promise<T> {
    const response = await fetch(link.href, {
      method: link.method ?? "GET",
      headers: {
        accept: "application/hal+json",
        authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${link.method ?? "GET"} ${link.href} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}

// Usage: render actions from links, then follow one.
const client = new HypermediaClient("https://shop.example.com/api", "token-from-login");
const home = await client.root<Resource>();
const draft = await client.follow<OrderRepresentation>(home, "orders", { items: [{ sku: "LAMP-3", quantity: 1 }] });
const submitted = await client.follow<OrderRepresentation>(draft, "submit");

const actions = ["pay", "cancel", "approve"].filter((rel) => client.can(submitted, rel));
console.log(`Show buttons: ${actions.join(", ")}`); // "pay, cancel"

if (client.can(submitted, "pay")) {
  await client.follow(submitted, "pay", { method: "card", cardToken: "tok_visa_4242" });
}
```

जब व्यवसाय दूसरी-स्वीकृति नियम जोड़ता है, केवल `representOrder` बदलता है। जब भुगतान अपने host पर जाते हैं, केवल `href` बदलता है। clients काम करते रहते हैं क्योंकि वे relation नामों (`pay`, `cancel`) और एक link की अनुपस्थिति के “अभी नहीं” मतलब पर निर्भर हैं।

## कब उपयोग करें

- कई स्वतंत्र रूप से release होने वाले clients (mobile apps, partner integrations) एक workflow साझा करते हैं जिसके नियम बदलते हैं।
- आप client releases का समन्वय किए बिना क्षमताओं को सर्विसों या hosts में स्थानांतरित करना चाहते हैं।
- UI को server-पक्ष अनुमतियों और state को सटीक रूप से प्रतिबिंबित करना चाहिए, केवल वे actions दिखाते हुए जो सफल होंगी।
- API लंबे समय तक चलने वाला और सार्वजनिक है, और आप सीमित करना चाहते हैं कि clients URL संरचना के बारे में क्या मान सकते हैं।
- collections paginated हैं और आप चाहते हैं कि clients offsets की गणना करने के बजाय `next` और `prev` links का पालन करें।

## कब उपयोग न करें

- एक टीम server और इसके एकमात्र client दोनों की मालिक है, एक साथ deploy किए। साझा कोड या एक typed अनुबंध कम औपचारिकता के साथ वही सुरक्षा देता है।
- उच्च-मात्रा machine-से-machine कॉलें जहाँ हर byte और round trip गिनता है, और workflow स्थिर है।
- clients एक OpenAPI विवरण से उत्पन्न होते हैं और टीमें एक स्थिर URL tree की अपेक्षा करती हैं; आंशिक hypermedia जिसका कोई पालन नहीं करता केवल शोर जोड़ता है।
- अंतःक्रिया बिना workflow का एक अकेला operation है (एक विनिमय दर खोजें, एक पता सत्यापित करें)।
- आप स्थिर, दस्तावेज़ित relation नामों के लिए प्रतिबद्ध नहीं हो सकते। तदर्थ relation नामों वाला hypermedia बस coupling को पथों से strings पर ले जाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| URLs clients को तोड़े बिना बदल सकते हैं | बड़े payloads और प्रति response links बनाने का अतिरिक्त काम |
| workflow नियम एक जगह, server पर रहते हैं | clients को अभी भी relation अर्थों का out-of-band ज्ञान चाहिए |
| clients केवल वे actions दिखाते हैं जो सफल होंगी | link दर link navigate करना round trips जोड़ सकता है |
| स्पष्ट, दस्तावेज़ित state machines को प्रोत्साहित करता है | कम client libraries और code generators इसका अच्छा समर्थन करते हैं |
| pagination, संबंधित संसाधन, और actions एक तंत्र साझा करते हैं | आधा करना आसान: links मौजूद, लेकिन clients उन्हें अनदेखा करते हैं |

केंद्रीय तनाव server स्वतंत्रता और client सरलता के बीच है। hypermedia server को URLs और नियम स्वतंत्र रूप से विकसित करने देता है, लेकिन केवल तब जब clients वास्तव में link से navigate करें और नए या अनुपस्थित links सहन करें। कई टीमें responses में `_links` जोड़ती हैं और फिर clients को फिर भी पथ hardcode करते देखती हैं, लाभ के बिना लागत पाते हुए। तय करें कि आपको सबसे अधिक कौन सी coupling हटानी है। अगर यह workflow नियम है, तो action links उत्सर्जित करें और “link मौजूद” को यह जानने का दस्तावेज़ित तरीक़ा बनाएँ कि एक action अनुमत है। अगर यह URL layout है, तो clients से प्रवेश बिंदु से शुरू करने की माँग करें और एक test वातावरण में कभी-कभी गैर-प्रवेश URLs बदलकर इसे लागू करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक media type चुनें और उस पर टिके रहें।** HAL सरल और व्यापक रूप से समझा जाता है; JSON:API, Siren, और Collection+JSON forms या समृद्ध नियंत्रण जोड़ते हैं। इसे `Content-Type` के ज़रिए विज्ञापित करें और [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/) के ज़रिए इसका समर्थन करें।
- **पंजीकृत relation नामों को प्राथमिकता दें।** IANA registry से `self`, `next`, `prev`, `edit`, और `collection` उपयोग करें, और custom वालों को एक जगह दस्तावेज़ित करें।
- **अनुपस्थिति एक संकेत है।** दस्तावेज़ित करें कि एक अनुपस्थित link का मतलब है कि संक्रमण उपलब्ध नहीं। फिर clients एक `409` संभालने के बजाय एक बटन छिपा सकते हैं।
- **server को आधिकारिक रखें।** links client के लिए एक संकेत हैं, एक सुरक्षा सीमा नहीं। अनुरोध आने पर हर संक्रमण को फिर से सत्यापित करें; link उत्सर्जित होने के बाद से state बदल सकती है।
- **paging के लिए links उपयोग करें।** `rel="next"` वाले HTTP `Link` headers एक हल्का आरंभिक बिंदु हैं; [पेजिनेशन](../पेजिनेशन/) देखें।
- **operations से link करें।** एक धीमी action अपने operation संसाधन का एक link लौटा सकती है; [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/) देखें।
- **सहनशील clients के साथ जोड़ें।** clients को अज्ञात links और fields को अनदेखा करना चाहिए, जो [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) पैटर्न है; यही एक नया संक्रमण जोड़ने को non-breaking बनाता है।
- **एक link-पालन करने वाले client के साथ परखें।** contract tests जो प्रवेश बिंदु से शुरू होते हैं और relation नाम से हर state तक पहुँचते हैं, टूटे links और धोखा देने वाले clients दोनों को पकड़ते हैं।

## ज्ञात उपयोग

- वेब स्वयं: links और forms वाले HTML पृष्ठ मूल hypermedia application हैं, और browsers सामान्य hypermedia clients हैं।
- स्प्रिंग HATEOAS Java सर्विसों के लिए link builders और HAL rendering प्रदान करता है।
- गिटहब REST API HTTP `Link` header में pagination links और प्रतिनिधित्वों में `comments_url` जैसे URL fields लौटाता है।
- एटम पब्लिशिंग प्रोटोकॉल (RFC 5023) clients को यह बताने के लिए link relations उपयोग करता है कि प्रविष्टियाँ कहाँ post और संपादित करनी हैं।

## संबंधित पैटर्न

- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/): वे नामित संसाधन प्रदान करता है जिनकी ओर links इशारा करते हैं; HATEOAS ऊपर खोजने योग्य संक्रमण जोड़ता है।
- [पेजिनेशन](../पेजिनेशन/): `next` और `prev` links व्यवहार में सबसे आम hypermedia नियंत्रण हैं।
- [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/): client और server एक hypermedia-सक्षम media type पर कैसे सहमत होते हैं।
- [API वर्ज़निंग](../api-वर्ज़निंग/): hypermedia नए संस्करणों की ज़रूरत घटाता है जब केवल URLs या workflows बदलते हैं, हालाँकि यह schema बदलावों के लिए इसे नहीं हटाता।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): hypermedia विकास के सुरक्षित होने के लिए clients को अज्ञात links अनदेखा करने होंगे।
- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): operation संसाधन का एक link clients को बताता है कि कहाँ poll करना है।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): server-पक्ष मॉडल जिसके वैध संक्रमण links बनते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, doctoral शोध-प्रबंध, University of California, Irvine, 2000, अध्याय 5, “Representational State Transfer (REST)”। <https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm>
- Roy T. Fielding, “REST APIs must be hypertext-driven”, Untangled (blog), 2008। <https://roy.gbiv.com/untangled/2008/rest-apis-must-be-hypertext-driven>
- Martin Fowler, “Richardson Maturity Model: steps toward the glory of REST”, martinfowler.com, 2010। <https://martinfowler.com/articles/richardsonMaturityModel.html>
- Jim Webber, Savas Parastatidis, और Ian Robinson, *REST in Practice: Hypermedia and Systems Architecture*, O'Reilly Media, 2010।
- Leonard Richardson, Mike Amundsen, और Sam Ruby, *RESTful Web APIs*, O'Reilly Media, 2013।
- Mark Nottingham, “Web Linking”, RFC 8288, IETF, 2017। <https://www.rfc-editor.org/rfc/rfc8288>
- Mike Kelly, “JSON Hypertext Application Language”, Internet-Draft। <https://datatracker.ietf.org/doc/html/draft-kelly-json-hal>
- JSON:API विनिर्देश। <https://jsonapi.org/>
- Wikipedia, “HATEOAS”। <https://en.wikipedia.org/wiki/HATEOAS>

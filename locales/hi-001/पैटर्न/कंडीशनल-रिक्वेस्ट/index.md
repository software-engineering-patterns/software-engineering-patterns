---
title: कंडीशनल रिक्वेस्ट
slug: कंडीशनल-रिक्वेस्ट
category: api-design
kind: pattern
summary: एक HTTP अनुरोध से संसाधन के वर्तमान संस्करण के बारे में एक पूर्व शर्त जोड़ें ताकि server अपरिवर्तित transfers छोड़े और पुराने डेटा पर आधारित writes अस्वीकार करे।
aliases:
  - कंडीशनल रिक्वेस्ट
  - सशर्त अनुरोध
  - ईटैग सत्यापन
  - सशर्त GET
  - पूर्व शर्त जाँच
  - Conditional Request
  - ETag Validation
  - Conditional GET
  - Precondition Check
tags:
  - http
  - rest
  - caching
  - concurrency
related:
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - आइडेम्पोटेंसी-की
  - कैश-असाइड
  - वर्ज़न्ड-वैल्यू
  - पार्शियल-रिस्पॉन्स
  - प्रॉब्लम-डिटेल्स
---
# कंडीशनल रिक्वेस्ट

## सारांश

एक conditional request एक पूर्व शर्त वहन करता है, जैसे “केवल अगर संसाधन संस्करण X के बाद से बदला है” या “केवल अगर यह अभी भी संस्करण X पर है”, और server काम करने से पहले इसका मूल्यांकन करता है। reads पर, यह server को बिना body के `304 Not Modified` उत्तर देने देता है जब client की प्रति वर्तमान है। writes पर, यह server को `412 Precondition Failed` से मना करने देता है जब किसी और ने पहले संसाधन बदला, जो खोए अद्यतनों को रोकता है।

## अन्य नाम

ईटैग सत्यापन (ETag Validation), सशर्त GET (read पक्ष के लिए), पूर्व शर्त जाँच (Precondition Check)। Google का AIP-154 write-पक्ष उपयोग को “resource freshness validation” कहता है। *Patterns for API Design* read-पक्ष पैटर्न को Conditional Request नाम देती है।

## उद्देश्य

HTTP अनुरोधों को उस संसाधन संस्करण पर निर्भर बनाएँ जिसे client ने अंतिम बार देखा, ताकि अपरिवर्तित डेटा फिर से transfer न हो और पुराने डेटा पर आधारित बदलाव नए काम को चुपचाप अधिलेखित करने के बजाय अस्वीकार हों।

## समस्या

एक merchandising टीम एक web console में product मूल्य संपादित करती है। Ana 10 प्रतिशत छूट लागू करने के लिए $49.00 पर product `P-1001` खोलती है। एक मिनट बाद Ben उसके विवरण में एक typo ठीक करने के लिए वही product खोलता है। Ana पहले $44.10 के मूल्य के साथ सहेजती है। Ben अगला सहेजता है। उसका console पूरा product भेजता है जैसा वह खोलते समय दिखता था, पुराने $49.00 मूल्य सहित। छूट ग़ायब हो जाती है। कोई त्रुटि नहीं, कोई log प्रविष्टि नहीं, बस एक [lost update](https://en.wikipedia.org/wiki/Lost_update) जिसे कोई दिनों बाद नोटिस करेगा जब sales reports अभियान से असहमत होंगी।

read पक्ष पर, वही console ताज़ा stock स्तर दिखाने के लिए हर 30 सेकंड में product सूची poll करता है। सूची 400 KB JSON है और घंटे में कुछ बार बदलती है। लगभग हर poll समान डेटा का 400 KB download करता है।

दोनों समस्याओं की जड़ समान है: server नहीं बता सकता कि client संसाधन के किस संस्करण से काम कर रहा है।

## संदर्भ और प्रभावी कारक

- **HTTP stateless है।** server याद नहीं रखता कि हर client ने अंतिम बार क्या पढ़ा, इसलिए client को कहना होगा।
- **समवर्ती संपादन सामान्य हैं।** कई उपयोगकर्ता, पृष्ठभूमि jobs, और integrations उन्हीं संसाधनों को अद्यतन करते हैं।
- **locks web में फिट नहीं होते।** एक browser में एक उपयोगकर्ता के दस मिनट सोचने के दौरान एक pessimistic lock रखना अव्यावहारिक है।
- **bandwidth और server काम पैसा लेते हैं।** अपरिवर्तित प्रतिनिधित्वों को फिर से भेजना दोनों बर्बाद करता है।
- **caches को फिर से सत्यापित करने का एक सस्ता तरीक़ा चाहिए।** एक [web cache](https://en.wikipedia.org/wiki/Web_cache) इसे फिर से download किए बिना पूछना चाहता है “क्या मेरी प्रति अभी भी अच्छी है?”।
- **clients परिष्कार में भिन्न हैं।** कुछ पूर्व शर्तें तब तक नहीं भेजेंगे जब तक मजबूर न किया जाए।

## समाधान

हर प्रतिनिधित्व को एक **validator** दें और clients को इसे एक पूर्व शर्त के रूप में वापस भेजने दें। RFC 9110 दो validators और चार मुख्य पूर्व शर्त headers परिभाषित करता है।

**Validators**, responses में भेजे जाते हैं:

- [`ETag`](https://en.wikipedia.org/wiki/HTTP_ETag) (entity tag): प्रतिनिधित्व के एक विशिष्ट संस्करण की पहचान करने वाली एक अपारदर्शी string, जैसे `"v17"`। एक **strong** ETag जब भी bytes बदलते हैं बदलता है। एक **weak** ETag, `W/` से prefixed, केवल तब बदलता है जब अर्थ काफ़ी बदलता है।
- `Last-Modified`: एक-सेकंड resolution वाला एक timestamp। सरल, लेकिन बहुत मोटा जब दो writes एक ही सेकंड में उतरते हैं।

**पूर्व शर्तें**, अनुरोधों में भेजी जाती हैं:

- `GET` पर `If-None-Match: "v17"`: “body केवल तब भेजें जब वर्तमान ETag भिन्न हो।” मेल खाने पर server `304 Not Modified` उत्तर देता है। यह weak तुलना उपयोग करता है।
- `If-Modified-Since`: उसी जाँच का timestamp संस्करण।
- `PUT`, `PATCH`, या `DELETE` पर `If-Match: "v17"`: “इसे केवल तब लागू करें जब वर्तमान ETag अभी भी `"v17"` हो।” वरना server `412 Precondition Failed` उत्तर देता है। यह strong तुलना उपयोग करता है।
- `If-Unmodified-Since`: `If-Match` का timestamp संस्करण।

दो विशेष रूप जानने योग्य हैं। एक `PUT` पर `If-None-Match: *` का मतलब है “केवल तब बनाएँ जब अभी कुछ मौजूद न हो”, जो दो clients को दोनों द्वारा वही संसाधन बनाने से रोकता है। `If-Range` एक range अनुरोध को सशर्त बनाता है, ताकि एक फिर से शुरू किया download एक file के दो अलग संस्करणों से bytes न जोड़े।

clients को writes पर पूर्व शर्तें उपयोग कराने के लिए, एक server बिना शर्त अद्यतनों पर `428 Precondition Required` (RFC 6585) उत्तर दे सकता है।

प्रतिभागी हैं **client**, जो प्राप्त validator संग्रहीत करता है और इसे लौटाता है; **server**, जो validators की गणना करता है और कार्य करने से पहले पूर्व शर्तों का मूल्यांकन करता है; **version source**, आमतौर पर एक row संस्करण संख्या, revision counter, या content hash; और वैकल्पिक रूप से **मध्यस्थ caches**, जो संग्रहीत responses को फिर से सत्यापित करने के लिए उन्हीं headers का उपयोग करते हैं।

यह HTTP में व्यक्त [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) है: ETag संस्करण संख्या है, और `412` टकराव है।

## संरचना

```mermaid
sequenceDiagram
    participant A as Ana's console
    participant B as Ben's console
    participant S as Product API
    A->>S: GET /products/P-1001
    S-->>A: 200, ETag: "7"
    B->>S: GET /products/P-1001
    S-->>B: 200, ETag: "7"
    A->>S: PATCH price, If-Match: "7"
    S-->>A: 200, ETag: "8"
    B->>S: PATCH description, If-Match: "7"
    S-->>B: 412 Precondition Failed
    B->>S: GET /products/P-1001, If-None-Match: "7"
    S-->>B: 200, ETag: "8" (fresh copy)
    B->>S: PATCH description, If-Match: "8"
    S-->>B: 200, ETag: "9"
```

दोनों consoles संस्करण 7 पढ़ते हैं। Ana का write सफल होता है और संस्करण को 8 पर बढ़ाता है। Ben का write अभी भी संस्करण 7 का दावा करता है, इसलिए server Ana के मूल्य को अधिलेखित करने के बजाय इसे मना करता है। Ben का console फिर से fetch करता है (एक सशर्त `GET` जो नई body लौटाता है क्योंकि ETag बदला), अपना संपादन फिर से लागू करता है, और सफल होता है। `If-None-Match: "9"` भेजने वाला एक बाद का poll कुछ बदलने तक एक body-रहित `304` पाता है।

## उदाहरण

product API एक row संस्करण column से एक strong ETag व्युत्पन्न करता है जिसे डेटाबेस हर अद्यतन पर बढ़ाता है। अद्यतन एक अकेला compare-and-set कथन है, इसलिए जाँच और write दौड़ नहीं सकते।

```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  version: number;
}

interface ProductStore {
  find(id: string): Promise<Product | undefined>;
  // UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *
  updateIfVersion(id: string, expectedVersion: number, changes: Partial<Product>): Promise<Product | undefined>;
}

const etagFor = (p: Product): string => `"${p.version}"`;

function parseEtagList(header: string | null): string[] | "*" | undefined {
  if (header === null) return undefined;
  if (header.trim() === "*") return "*";
  return header.split(",").map((tag) => tag.trim()).filter(Boolean);
}

const stripWeak = (tag: string): string => (tag.startsWith("W/") ? tag.slice(2) : tag);

function problem(status: number, title: string, detail: string): Response {
  return Response.json(
    { type: `https://api.example.com/problems/${status}`, title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function getProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const product = await store.find(id);
  if (!product) return problem(404, "Product not found", id);

  const etag = etagFor(product);
  const ifNoneMatch = parseEtagList(request.headers.get("if-none-match"));
  // Weak comparison for If-None-Match.
  if (ifNoneMatch === "*" || ifNoneMatch?.some((tag) => stripWeak(tag) === etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": "private, no-cache" } });
  }
  const { version: _version, ...body } = product;
  return Response.json(body, { headers: { etag, "cache-control": "private, no-cache" } });
}

export async function patchProduct(request: Request, store: ProductStore, id: string): Promise<Response> {
  const ifMatch = parseEtagList(request.headers.get("if-match"));
  if (ifMatch === undefined) {
    return problem(428, "Precondition required", "Send If-Match with the ETag you last read.");
  }

  const current = await store.find(id);
  if (!current) return problem(404, "Product not found", id);

  // Strong comparison for If-Match: weak tags never match.
  const matches = ifMatch === "*" || ifMatch.some((tag) => !tag.startsWith("W/") && tag === etagFor(current));
  if (!matches) {
    return problem(412, "Precondition failed", `Product changed; current ETag is ${etagFor(current)}.`);
  }

  const changes = (await request.json()) as Pick<Partial<Product>, "name" | "description" | "priceCents">;
  const updated = await store.updateIfVersion(id, current.version, changes);
  if (!updated) {
    // Someone wrote between our read and our update.
    return problem(412, "Precondition failed", "Product changed during the update.");
  }
  const { version: _version, ...body } = updated;
  return Response.json(body, { headers: { etag: etagFor(updated) } });
}
```

client पर, एक संपादन एक read-modify-write loop है। `412` पर, console फिर से fetch करता है और उपयोगकर्ता का बदलाव फिर से लागू करता है अगर यह टकराता नहीं, या टकराने पर दोनों संस्करण दिखाता है।

```typescript
interface ProductView { id: string; name: string; description: string; priceCents: number }

async function editProduct(
  id: string,
  change: (current: ProductView) => Partial<ProductView> | "conflict",
  maxAttempts = 3,
): Promise<ProductView> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const read = await fetch(`https://api.example.com/v1/products/${id}`);
    const etag = read.headers.get("etag");
    if (!read.ok || etag === null) throw new Error(`Cannot read product ${id}: ${read.status}`);
    const current = (await read.json()) as ProductView;

    const patch = change(current);
    if (patch === "conflict") throw new Error("Change conflicts with a newer edit; ask the user.");

    const write = await fetch(`https://api.example.com/v1/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "if-match": etag },
      body: JSON.stringify(patch),
    });
    if (write.status === 412) continue; // someone else won; try again on fresh data
    if (!write.ok) throw new Error(`Update failed: ${write.status}`);
    return (await write.json()) as ProductView;
  }
  throw new Error(`Product ${id} kept changing; gave up after ${maxAttempts} attempts`);
}

// Ben's typo fix: safe to reapply on any version.
await editProduct("P-1001", () => ({ description: "Organic cotton crew-neck tee" }));
```

`change` callback वह जगह है जहाँ व्यवसाय तय करता है कि एक टकराव का क्या मतलब है। एक विवरण सुधारना किसी भी नए संस्करण पर फिर से लागू किया जा सकता है। पुराने मूल्य से गणना किया एक मूल्य बदलाव (“10 प्रतिशत कम”) ताज़ा से फिर से गणना किया जाना चाहिए, या उपयोगकर्ता को लौटाया जाना चाहिए।

## कब उपयोग करें

- कई उपयोगकर्ता, jobs, या सिस्टम एक ही संसाधन को अद्यतन कर सकते हैं, और एक अद्यतन को चुपचाप खोना हानिकारक होगा।
- clients संसाधनों को poll या ताज़ा करते हैं जो पढ़े जाने से बहुत कम बार बदलते हैं।
- आप चाहते हैं कि browsers, CDNs (content delivery networks), या reverse proxies cached responses को सस्ते में फिर से सत्यापित करें।
- उपयोगकर्ता लंबे समय तक चलने वाले sessions में डेटा संपादित करते हैं जहाँ pessimistic locks अव्यावहारिक हैं।
- clients client-चुने पहचानकर्ताओं के साथ संसाधन बनाते हैं और एक-दूसरे को अधिलेखित नहीं करना चाहिए (`If-None-Match: *`)।
- बड़े downloads फिर से शुरू हो सकते हैं और संस्करण नहीं मिलाने चाहिए (`If-Range`)।

## कब उपयोग न करें

- संसाधन केवल-जोड़ने योग्य या प्रभावी रूप से अपरिवर्तनीय हैं। लंबे cache जीवनकाल के साथ एक versioned URL फिर से सत्यापन से बेहतर करता है।
- writes क्रमविनिमेय वृद्धियाँ हैं, जैसे “counter में 5 जोड़ें”। एक server-पक्ष परमाणु operation टकरावों से पूरी तरह बचाता है।
- प्रतिस्पर्धा निरंतर और उच्च है, इसलिए अधिकांश writes विफल होंगे और retry करेंगे। writes को एक queue के ज़रिए क्रमबद्ध करें या संसाधन फिर से डिज़ाइन करें।
- प्रतिनिधित्व सस्ता और छोटा है और write पथ पहले से domain-स्तर टकराव जाँचें उपयोग करता है। headers लाभ के बिना औपचारिकता जोड़ते हैं।
- आपको उसी अनुरोध के retries को सुरक्षित बनाना है। यह एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) का काम है; एक पूर्व शर्त दूसरों द्वारा समवर्ती बदलावों का पता लगाती है, आपके अपने अनुरोध के duplicates का नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| server-पक्ष locks के बिना खोए अद्यतनों को रोकता है | clients को validators संग्रहीत और भेजने होते हैं, और `412` संभालना होता है |
| `304` responses bandwidth और serialization काम बचाते हैं | server अभी भी वर्तमान ETag की गणना के लिए एक lookup करता है |
| मानक HTTP caches और browsers के साथ काम करता है | पूर्ण responses को hash करके गणना किए ETags महँगे हो सकते हैं |
| मानक headers उपयोग करता है जिन्हें उपकरण और libraries समझते हैं | weak बनाम strong semantics ग़लत करना आसान है |
| टकरावों को स्पष्ट और उबरने योग्य बनाता है | भारी प्रतिस्पर्धा के तहत, retry loops काम बर्बाद करते हैं |

केंद्रीय तनाव concurrency और प्रयास के बीच है। optimistic पूर्व शर्तें सबको समानांतर में काम करने देती हैं और केवल टकराव होने पर भुगतान करती हैं, लेकिन वे टकराव प्रबंधन को client पर धकेलती हैं, जिसे फिर से fetch करना और तय करना होता है कि कैसे मिलाना है। `428` के साथ `If-Match` की माँग करना सुरक्षा को सार्वभौमिक बनाता है, भोले clients को अस्वीकार करने की क़ीमत पर। अधिकांश व्यावसायिक APIs के लिए वह व्यापार इसके लायक है: एक स्पष्ट `412` एक मौन अधिलेखन से कहीं बेहतर है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जब संभव हो ETags को hashes के बजाय संस्करणों से व्युत्पन्न करें।** एक संस्करण column या revision counter पढ़ने में मुफ़्त है और ठीक तब बदलता है जब डेटा बदलता है। serialized body को hash करना किसी भी संसाधन के लिए काम करता है लेकिन हर अनुरोध पर CPU लेता है।
- **जाँच और write को परमाणु बनाएँ।** ETag जाँचना और फिर अलग चरणों में अद्यतन करना एक दौड़ छोड़ता है। एक सशर्त `UPDATE ... WHERE version = ?`, एक compare-and-set, या एक transaction उपयोग करें।
- **ETags प्रतिनिधित्वों से संबंधित हैं।** एक ही संसाधन के अलग encodings, भाषाएँ, या [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/) field चयनों को अलग ETags चाहिए। weak ETags या प्रति रूपांतर एक suffix इसे संभालते हैं।
- **हर सफल write पर नया ETag लौटाएँ,** ताकि client एक read के बिना अगला संपादन जोड़ सके।
- **`412` और `428` के लिए Problem Details उपयोग करें।** वर्तमान ETag या वर्तमान state का एक link शामिल करें, ताकि client उबर सके। [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/) देखें।
- **मध्यस्थों पर ध्यान दें।** कुछ proxies और compression परतें ETags बदलती या कमज़ोर करती हैं। अपने वास्तविक CDN और gateway से होकर परखें।
- **gRPC और गैर-HTTP APIs के लिए,** संसाधन पर एक `etag` field रखें और इसे update और delete अनुरोधों पर स्वीकार करें, जैसा AIP-154 वर्णित करता है।
- **दौड़ परखें।** एक ही ETag वाले दो समवर्ती लेखक: ठीक एक को सफल होना चाहिए।

## ज्ञात उपयोग

- हर प्रमुख web browser और HTTP cache cached responses को फिर से सत्यापित करने के लिए `If-None-Match` और `If-Modified-Since` उपयोग करता है।
- गिटहब REST API ETags लौटाता है और सशर्त अनुरोधों के `304` responses को प्राथमिक दर सीमा के विरुद्ध नहीं गिनता, जैसा इसकी best-practices मार्गदर्शिका समझाती है।
- कुबेरनेटीज़ अद्यतनों पर optimistic concurrency के लिए `resourceVersion` उपयोग करता है, संस्करण पुराना होने पर एक टकराव लौटाते हुए।
- गूगल क्लाउड एपीआई संसाधनों पर `etag` fields उजागर करते हैं और AIP-154 का पालन करते हुए उन्हें mutations पर स्वीकार करते हैं।
- वेबडैव servers और Amazon S3 जैसे object stores ETags के साथ सशर्त reads और writes का समर्थन करते हैं।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): enterprise-application पैटर्न जिसे यह HTTP शब्दों में लागू करता है।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): नीचे की सामान्य concurrency तकनीक।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): प्रति-key संस्करण इतिहास जिसे एक server validators उत्पन्न करने के लिए रख सकता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): आपके अपने अनुरोध को दोहराना सुरक्षित बनाता है; एक पूर्व शर्त दूसरे लेखकों से बचाती है।
- [कैश-असाइड](../कैश-असाइड/): एक application-स्तर cache; सशर्त अनुरोध HTTP caches को इसके बिना सही रहने देते हैं।
- [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/): हर field चयन अपने ETag के साथ एक अलग प्रतिनिधित्व है।
- [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/): `412` और `428` responses के लिए एक अच्छी body।

## संदर्भ और आगे पढ़ने के लिए

- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9110, “HTTP Semantics”, IETF, 2022। खंड 13 सशर्त अनुरोध परिभाषित करता है; खंड 8.8 validators परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc9110>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9111, “HTTP Caching”, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9111>
- M. Nottingham और R. Fielding, RFC 6585, “Additional HTTP Status Codes”, IETF, 2012। `428 Precondition Required` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc6585>
- Google, “AIP-154: Resource freshness validation”, API Improvement Proposals। <https://google.aip.dev/154>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Optimistic Offline Lock (David Rice द्वारा योगदान) का वर्णन करती है।
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022। Conditional Request पैटर्न का वर्णन करती है। <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- MDN Web Docs, “HTTP conditional requests”। <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests>
- GitHub, “Best practices for using the REST API”, GitHub Docs। <https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api>
- Wikipedia, “HTTP ETag”। <https://en.wikipedia.org/wiki/HTTP_ETag>

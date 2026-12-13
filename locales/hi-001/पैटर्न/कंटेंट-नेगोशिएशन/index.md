---
title: कंटेंट नेगोशिएशन
slug: कंटेंट-नेगोशिएशन
category: api-design
kind: pattern
summary: एक ही संसाधन के अलग प्रतिनिधित्व, जैसे JSON या CSV, अंग्रेज़ी या जर्मन, एक URI से serve करें, जो client के स्वीकार करने की घोषणा से चुने जाते हैं।
aliases:
  - कंटेंट नेगोशिएशन
  - सामग्री वार्ता
  - कॉननेग
  - सर्वर-संचालित वार्ता
  - सक्रिय वार्ता
  - Content Negotiation
  - Conneg
  - Server-Driven Negotiation
  - Proactive Negotiation
tags:
  - http
  - rest
  - media-types
  - interoperability
related:
  - api-वर्ज़निंग
  - फ़ॉर्मेट-इंडिकेटर
  - मैसेज-ट्रांसलेटर
  - प्रॉब्लम-डिटेल्स
  - टॉलरेंट-रीडर
  - पार्शियल-रिस्पॉन्स
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
---
# कंटेंट नेगोशिएशन

## सारांश

content negotiation एक URI को एक संसाधन की पहचान करने देता है जबकि server हर client के अनुकूल एक प्रतिनिधित्व चुनता है: एक प्रारूप (JSON, CSV, XML), एक भाषा, या एक compression योजना। client अनुरोध headers जैसे `Accept` और `Accept-Language` में अपनी प्राथमिकताएँ बताता है, और server सबसे अच्छा उपलब्ध मिलान चुनता है, इसे `Content-Type` और `Content-Language` से label करता है, और `Vary` के साथ caches को बताता है कि किन headers ने विकल्प को प्रभावित किया।

## अन्य नाम

कॉननेग (Conneg), सर्वर-संचालित वार्ता (Server-Driven Negotiation), या सक्रिय वार्ता (Proactive Negotiation, RFC 9110 द्वारा उपयोग किया शब्द)। कम आम विकल्प, जहाँ server विकल्प सूचीबद्ध करता है और client चुनता है, Reactive या Agent-Driven Negotiation है।

## उद्देश्य

एक संसाधन की पहचान को इसके प्रतिनिधित्वों के प्रारूप से अलग करें, ताकि अलग clients उसी पते से वह रूप प्राप्त कर सकें जिसे वे सबसे अच्छा समझते हैं, और नए प्रारूप नए URIs के बिना जोड़े जा सकें।

## समस्या

एक billing सर्विस `/v1/invoices` पर invoices उजागर करती है। web app JSON चाहता है। finance टीम उसी सूची को एक spreadsheet में खोलना चाहती है, इसलिए कोई `/v1/invoices.csv` जोड़ता है। फिर एक यूरोपीय सहायक कंपनी जर्मन में invoice line विवरण चाहती है, इसलिए `/v1/de/invoices` दिखता है। एक partner integration को अभी भी XML चाहिए, और `/v1/invoices.xml` आता है। हर रूपांतर को अपना handler, अपनी authorization जाँच, और अपने bugs मिले: CSV export तिथि filter अनदेखा करता है, और जर्मन route tenant जाँच भूल गया।

links भी टूटते हैं। एक JSON invoice जो `/v1/customers/42` से link करता है एक CSV-पसंद client को JSON पर भेजता है। और क्योंकि हर रूपांतर का अपना URI है, वही invoice चार keys के तहत चार बार cache होता है, यह बताने का कोई तरीक़ा नहीं कि वे एक ही संसाधन हैं।

अंतर्निहित भ्रम इसके बीच है कि client *क्या* चाहता है (मार्च के invoices) और यह उन्हें *कैसे* प्रतिनिधित्व किया चाहता है। [Media type](https://en.wikipedia.org/wiki/Media_type) सिस्टम और HTTP के वार्ता headers उन्हें अलग रखने के लिए मौजूद हैं।

## संदर्भ और प्रभावी कारक

- **clients इसमें भिन्न हैं कि वे क्या उपभोग कर सकते हैं।** browsers, spreadsheets, partner सिस्टम, और mobile apps को अलग प्रारूप चाहिए।
- **एक संसाधन की एक पहचान होनी चाहिए।** links, bookmarks, अनुमतियाँ, और caches सब बेहतर काम करते हैं जब एक URI का मतलब एक चीज़ हो।
- **हर client headers सेट नहीं कर सकता।** एक email में एक link या एक spreadsheet की “URL से import” सुविधा केवल URL नियंत्रित कर सकती है।
- **caches को रूपांतर नहीं मिलाने चाहिए।** एक साझा cache जो एक JSON client को एक CSV body serve करता है चीज़ों को भ्रमित करने वाले तरीक़ों से तोड़ता है।
- **defaults मायने रखते हैं।** कई clients `Accept: */*` भेजते हैं या कुछ भी नहीं।
- **त्रुटियों को भी एक प्रारूप चाहिए।** एक client जिसने CSV माँगा उसे अभी भी कुछ विफल होने पर एक machine-पठनीय त्रुटि चाहिए।

## समाधान

RFC 9110 खंड 12 का पालन करते हुए, URI को संसाधन मानें और अनुरोध headers को प्रतिनिधित्व चुनने दें:

1. **clients प्राथमिकताएँ भेजते हैं।** `Accept: text/csv, application/json;q=0.5` कहता है “CSV पसंदीदा, JSON स्वीकार्य”। `q` parameter 0 और 1 के बीच एक गुणवत्ता मान है; `q=0` का मतलब “स्वीकार्य नहीं”। `text/*` और `*/*` जैसे wildcards अनुमत हैं, और एक अधिक विशिष्ट range एक कम विशिष्ट को override करती है। `Accept-Language` और `Accept-Encoding` भाषाओं और [compression](https://en.wikipedia.org/wiki/HTTP_compression) के लिए उसी तरह काम करते हैं।
2. **server चुनता है।** यह जो उत्पन्न कर सकता है उसकी तुलना client जो स्वीकार करता है उससे करता है, उच्चतम-गुणवत्ता मिलान चुनता है, और अपने प्राथमिकता क्रम से बराबरी तोड़ता है।
3. **server परिणाम को label करता है।** `Content-Type`, `Content-Language`, और `Content-Encoding` वर्णन करते हैं कि वास्तव में क्या भेजा गया।
4. **server caches को बताता है।** `Vary: Accept, Accept-Language` साझा caches को उन header मानों के प्रति संयोजन एक अलग प्रविष्टि संग्रहीत कराता है।
5. **server “कोई मिलान नहीं” संभालता है।** जब कुछ भी स्वीकार्य मौजूद न हो, `406 Not Acceptable` उत्तर दें, या header अनदेखा करें और default प्रतिनिधित्व भेजें, जिसकी RFC 9110 भी अनुमति देता है। अनुरोध bodies के लिए, दर्पण मामला `415 Unsupported Media Type` है जब client द्वारा भेजा `Content-Type` समर्थित न हो।

प्रतिभागी हैं **client**, जो प्राथमिकताएँ घोषित करता है; **negotiator**, जो headers parse करता है और एक रूपांतर चुनता है; **representation writers** (serializers), प्रति समर्थित प्रारूप एक; और **caches**, जो `Vary` का सम्मान करते हैं।

[Content negotiation](https://en.wikipedia.org/wiki/Content_negotiation) अक्सर `application/vnd.example.invoice.v2+json` जैसे vendor media types के ज़रिए [API वर्ज़निंग](../api-वर्ज़निंग/) के लिए उपयोग होता है। यह एक वैध विकल्प है, लेकिन यह वार्ता के ज़रिए दिया गया versioning है, और यह वार्ता की लागतें विरासत में लेता है: संस्करण URLs और logs में अदृश्य हैं, और हर cache को `Accept` पर vary करना होता है।

## संरचना

```mermaid
flowchart TD
    R[GET /v1/invoices<br/>Accept: text/csv, application/json;q=0.5] --> N{Negotiator}
    N -->|parse q-values and wildcards| S[Score each supported type]
    S --> B{Best score above 0?}
    B -->|yes, text/csv| W1[CSV writer]
    B -->|yes, application/json| W2[JSON writer]
    B -->|no| E[406 Not Acceptable<br/>problem+json listing supported types]
    W1 --> H[Set Content-Type and Vary: Accept]
    W2 --> H
    H --> C[(Shared cache keys on URI + Accept)]
```

handler संसाधन को एक बार fetch करता है, प्रारूप से स्वतंत्र। negotiator server द्वारा समर्थित हर प्रारूप को client के `Accept` header के विरुद्ध score करता है, हर एक के लिए सबसे विशिष्ट मेल खाती range उपयोग करते हुए। सबसे अच्छा सकारात्मक score एक writer चुनता है। response हमेशा `Vary: Accept` वहन करता है, इसलिए caches CSV और JSON रूपांतरों को अलग रखते हैं।

## उदाहरण

एक छोटा, निर्भरता-मुक्त negotiator जो `q` मान, wildcards, और विशिष्टता लागू करता है, invoice listing द्वारा उपयोग किया।

```typescript
interface MediaRange {
  type: string;
  subtype: string;
  q: number;
}

function parseAccept(header: string | null): MediaRange[] {
  if (header === null || header.trim() === "") return [{ type: "*", subtype: "*", q: 1 }];
  return header.split(",").flatMap((part) => {
    const [mediaRange, ...params] = part.trim().split(";").map((s) => s.trim());
    const [type, subtype] = (mediaRange ?? "").toLowerCase().split("/");
    if (!type || !subtype) return [];
    const qParam = params.find((p) => p.toLowerCase().startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return Number.isNaN(q) ? [] : [{ type, subtype, q: Math.min(Math.max(q, 0), 1) }];
  });
}

function specificity(range: MediaRange, type: string, subtype: string): number {
  if (range.type === type && range.subtype === subtype) return 3;
  if (range.type === type && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0; // does not match
}

/** Returns the best supported media type, or undefined when none is acceptable. */
export function negotiate(acceptHeader: string | null, supported: readonly string[]): string | undefined {
  const ranges = parseAccept(acceptHeader);
  let best: { mediaType: string; q: number } | undefined;

  for (const mediaType of supported) {
    // Server preference breaks ties, so list `supported` in preferred order.
    const [type, subtype] = mediaType.split("/") as [string, string];
    let matched: { q: number; spec: number } | undefined;
    for (const range of ranges) {
      const spec = specificity(range, type, subtype);
      if (spec > 0 && (matched === undefined || spec > matched.spec)) matched = { q: range.q, spec };
    }
    if (matched && matched.q > 0 && (best === undefined || matched.q > best.q)) {
      best = { mediaType, q: matched.q };
    }
  }
  return best?.mediaType;
}
```

handler invoices को एक बार लोड करता है और उन्हें negotiator द्वारा चुने एक writer को सौंपता है। त्रुटियाँ भी तय की जाती हैं: एक client जो JSON स्वीकार नहीं कर सकता उसे अभी भी एक [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/) body मिलती है, क्योंकि RFC 9110 एक server को एक ऐसे रूप में त्रुटि भेजने देता है जो client ने नहीं माँगा।

```typescript
interface Invoice {
  number: string;
  customer: string;
  issuedOn: string; // ISO date
  totalCents: number;
  currency: string;
}

type Writer = (invoices: Invoice[]) => string;

const csvCell = (value: string): string => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const WRITERS: Record<string, Writer> = {
  "application/json": (invoices) => JSON.stringify({ invoices }),
  "text/csv": (invoices) =>
    [
      "number,customer,issued_on,total,currency",
      ...invoices.map((i) =>
        [i.number, i.customer, i.issuedOn, (i.totalCents / 100).toFixed(2), i.currency].map(csvCell).join(","),
      ),
    ].join("\r\n"),
};
const SUPPORTED = Object.keys(WRITERS); // JSON first: preferred on ties and for */*

export async function listInvoices(
  request: Request,
  load: (month: string) => Promise<Invoice[]>,
): Promise<Response> {
  const mediaType = negotiate(request.headers.get("accept"), SUPPORTED);
  if (mediaType === undefined) {
    return Response.json(
      {
        type: "https://api.example.com/problems/not-acceptable",
        title: "No acceptable representation",
        status: 406,
        detail: `Supported media types: ${SUPPORTED.join(", ")}`,
      },
      { status: 406, headers: { "content-type": "application/problem+json", vary: "Accept" } },
    );
  }

  const month = new URL(request.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  const invoices = await load(month); // one query, whatever the format
  return new Response(WRITERS[mediaType]!(invoices), {
    headers: {
      "content-type": mediaType === "text/csv" ? "text/csv; charset=utf-8" : mediaType,
      vary: "Accept",
      "cache-control": "private, max-age=60",
    },
  });
}
```

clients उसी URI से वह माँगते हैं जिसकी उन्हें ज़रूरत है:

```typescript
// The web app
const json = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "application/json" },
});

// The finance export: CSV preferred, JSON as a fallback
const csv = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "text/csv, application/json;q=0.5" },
});
console.log(csv.headers.get("content-type")); // "text/csv; charset=utf-8"
```

बाद में XML जोड़ने का मतलब एक writer जोड़ना है। filter, authorization, और query तर्क एक जगह रहते हैं, इसलिए CSV export अब तिथि filter अनदेखा नहीं कर सकता।

## कब उपयोग करें

- एक ही संसाधन के वास्तव में कई उपयोगी प्रतिनिधित्व हैं: programs के लिए JSON, spreadsheets के लिए CSV, printing के लिए PDF, कई प्रारूपों में images।
- आप कई भाषाओं में उपयोगकर्ताओं की सेवा करते हैं और प्रति भाषा एक के बजाय प्रति संसाधन एक URI चाहते हैं।
- आप चाहते हैं कि compression (`Accept-Encoding`) servers और proxies द्वारा पारदर्शी रूप से संभाला जाए।
- clients programs हैं जो विश्वसनीय रूप से headers सेट कर सकते हैं, जैसे API clients और SDKs (software development kits)।
- आप एक पुराने के साथ एक मानक प्रारूप अपना रहे हैं, उदाहरण के लिए एक मौजूदा त्रुटि प्रारूप के बगल में `application/problem+json`।

## कब उपयोग न करें

- clients headers सेट नहीं कर सकते: emails में links, browser address bars, या उपकरण जो केवल एक URL लेते हैं। साथ में, या इसके बजाय, एक query parameter या एक file extension दें।
- “प्रतिनिधित्व” वास्तव में अलग संसाधन हैं, जैसे अलग डेटा वाली एक सारांश और एक पूर्ण report। उन्हें अलग URIs दें, या field चयन के लिए [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/) उपयोग करें।
- ऐसे infrastructure से होकर caching जो `Vary` को अनदेखा या ग़लत संभालता है, ताकि रूपांतर clients के बीच लीक हों।
- debuggability और खोजने-योग्यता URI शुद्धता से अधिक मायने रखती हैं। URL में प्रारूप logs में दृश्य, साझा करने में आसान, और एक browser में आज़माने में आसान है।
- आपको प्रति client प्रकार अलग response आकार चाहिए। वह [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) का काम है, प्रारूप वार्ता का नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रारूप या भाषा की परवाह किए बिना प्रति संसाधन एक URI | प्रतिनिधित्व विकल्प URL, logs, और bookmarks में अदृश्य है |
| साझा तर्क: query, filter, और authorization एक बार लिखे | caches को headers पर vary करना होता है, hit दरें घटाते हुए |
| नए endpoints के बिना नए प्रारूप जोड़े जाते हैं | `Accept` को सही parse करना (wildcards, `q`, विशिष्टता) झंझटी है |
| browsers, proxies, और CDNs द्वारा समझा जाने वाला मानक HTTP तंत्र | कुछ clients `*/*` जैसे अस्पष्ट headers भेजते हैं, default को निर्णायक बनाते हुए |
| पुराने के साथ नए media types लागू करने का साफ़ तरीक़ा | त्रुटियों और किनारी मामलों (`406`, `415`) को जानबूझकर डिज़ाइन चाहिए |

केंद्रीय तनाव एक साफ़ संसाधन मॉडल और व्यावहारिक दृश्यता के बीच है। content negotiation URIs को सार्थक और तर्क को एक जगह रखता है, लेकिन चुने प्रतिनिधित्व को उन headers में छिपाता है जिन्हें लोग एक link paste करते या एक access log पढ़ते समय नहीं देखते। कई APIs तंत्र के रूप में वार्ता और एक स्पष्ट override के रूप में एक query parameter (जैसे `?format=csv`) पर समझौता करते हैं जो प्राथमिकता लेता है, जो programs और मनुष्यों दोनों को ख़ुश रखता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा `Vary` भेजें।** कोई भी response जिसकी सामग्री `Accept`, `Accept-Language`, या `Accept-Encoding` पर निर्भर है उसे उन headers को `Vary` में सूचीबद्ध करना होगा, त्रुटि responses और `304` responses सहित।
- **तय करें कि `*/*` और एक अनुपस्थित header का क्या मतलब है।** अपने समर्थित types को क्रमबद्ध करें ताकि default जानबूझकर हो, आमतौर पर एक API के लिए JSON।
- **`406` या एक default, लगातार लौटाएँ।** `406` लौटाना सख़्त और स्पष्ट है; default पर गिरना लापरवाह clients के लिए अधिक अनुकूल है। प्रति API एक चुनें और इसे दस्तावेज़ित करें।
- **अज्ञात अनुरोध bodies को `415` से अस्वीकार करें।** वार्ता वह कवर करती है जो आप भेजते हैं; `Content-Type` जाँचें वह कवर करती हैं जो आप प्राप्त करते हैं। `PATCH` के लिए, `Accept-Patch` header (RFC 5789) समर्थित body types विज्ञापित करता है; वरना उन्हें एक problem detail में सूचीबद्ध करें।
- **हर रूपांतर को अपना ETag दें।** एक [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) को CSV और JSON bodies को एक ही bytes नहीं मानना चाहिए।
- **production में एक library उपयोग करें** जब आपका framework एक देता हो। अधिकांश web frameworks में परखे negotiators शामिल हैं; उदाहरण नियम दिखाता है, उन्हें फिर से लागू करने का कारण नहीं।
- **integration में संदेश प्रारूपों से अलग करें।** messaging में, हर संदेश में एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) receiver को बताता है कि इसे कैसे parse करना है, और एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) प्रारूपों के बीच परिवर्तित करता है। content negotiation response उत्पन्न होने से पहले, client और server के बीच होता है।
- **उदारता से पढ़ें।** JSON प्राप्त करने वाले clients को अभी भी [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) दृष्टिकोण का पालन करना चाहिए, क्योंकि वार्ता एक प्रारूप चुनती है, एक सटीक schema नहीं।

## ज्ञात उपयोग

- वेब browsers हर अनुरोध पर `Accept`, `Accept-Language`, और `Accept-Encoding` भेजते हैं, और web servers और CDNs उनका उपयोग compressed, स्थानीयकृत, या आधुनिक image प्रारूप चुनने के लिए करते हैं।
- गिटहब REST API `Accept: application/vnd.github+json` की सिफ़ारिश करता है और कुछ endpoints के लिए custom media types का समर्थन करता है, जैसे file सामग्री के raw या HTML renderings।
- एएसपी.नेट कोर और Spring MVC `Accept` header के आधार पर output formatters या message converters चुनते हैं।
- आरडीएफ़ (Resource Description Framework) और Linked Data servers आमतौर पर वार्ता के ज़रिए उसी URI से Turtle, JSON-LD, या HTML serve करते हैं।

## संबंधित पैटर्न

- [API वर्ज़निंग](../api-वर्ज़निंग/): media-type versioning content negotiation पर बनी एक versioning रणनीति है।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): messaging समकक्ष, एक field जो receiver को बताता है कि एक संदेश कौन सा प्रारूप उपयोग करता है।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): अनुरोध समय के बजाय एक integration pipeline के अंदर प्रारूपों के बीच परिवर्तित करता है।
- [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/): `406` और `415` responses के लिए उपयोग करने का प्रारूप।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): तय प्रतिनिधित्वों के विकसित होने पर clients को मज़बूत रखता है।
- [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/): प्रारूपों के बजाय fields चुनता है; दोनों cache रूपांतर बनाते हैं।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): प्रति client प्रकार डेटा आकार अनुकूलित करता है, जो वार्ता को करने की कोशिश नहीं करनी चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9110, “HTTP Semantics”, IETF, 2022। खंड 12 content negotiation परिभाषित करता है; खंड 12.5 headers के `Accept` परिवार को परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc9110>
- N. Freed, J. Klensin, और T. Hansen, RFC 6838, “Media Type Specifications and Registration Procedures”, IETF, 2013। `vnd.` जैसे vendor trees और संरचित suffixes परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc6838>
- Roy Thomas Fielding, “Architectural Styles and the Design of Network-based Software Architectures”, doctoral शोध-प्रबंध, University of California, Irvine, 2000। अध्याय 5 संसाधनों को उनके प्रतिनिधित्वों से अलग करता है। <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- MDN Web Docs, “Content negotiation”। <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation>
- MDN Web Docs, “Vary”। <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary>
- Leonard Richardson और Mike Amundsen, *RESTful Web APIs*, O'Reilly Media, 2013।
- Microsoft, “Web API design best practices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- GitHub, “Getting started with the REST API”, GitHub Docs। <https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api>
- Wikipedia, “Content negotiation”। <https://en.wikipedia.org/wiki/Content_negotiation>

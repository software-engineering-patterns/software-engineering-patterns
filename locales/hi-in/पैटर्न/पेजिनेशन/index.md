---
title: पेजिनेशन
slug: पेजिनेशन
category: api-design
kind: pattern
summary: एक बड़े collection को सीमित पृष्ठों में लौटाएँ, एक token या link के साथ जिसे client अगला पृष्ठ fetch करने के लिए वापस भेजता है, ताकि किसी भी पक्ष को पूरा परिणाम एक साथ न रखना पड़े।
aliases:
  - पेजिनेशन
  - पृष्ठांकन
  - पेजिंग
  - कर्सर-आधारित पेजिनेशन
  - कीसेट पेजिनेशन
  - Pagination
  - Paging
  - Cursor-based pagination
  - Keyset pagination
tags:
  - api
  - http
  - performance
  - collections
related:
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
  - hateoas
  - पार्शियल-रिस्पॉन्स
  - बैच-रिक्वेस्ट
  - रेट-लिमिटिंग
  - इटरेटर
  - कंडीशनल-रिक्वेस्ट
---
# पेजिनेशन

## सारांश

pagination एक List या search कॉल के परिणाम को सीमित आकार के पृष्ठों में बाँटता है। हर response एक पृष्ठ के items और एक निरंतरता चिह्नक वहन करता है, आमतौर पर एक अपारदर्शी page token या एक `next` link, जिसे client अगला पृष्ठ पाने के लिए वापस भेजता है। अच्छी तरह किए जाने पर, यह response आकार और डेटाबेस काम को स्थिर रखता है चाहे collection कितना भी बड़ा हो।

## अन्य नाम

पेजिंग (Paging)। मुख्य रूपांतरों के अपने नाम हैं: offset pagination (`?offset=200&limit=50`), पृष्ठ-संख्या pagination (`?page=5`), keyset या seek pagination (अंतिम देखी key के बाद जारी रखें), और cursor pagination (एक अपारदर्शी token, आमतौर पर एक keyset स्थिति को लपेटता)।

## उद्देश्य

server और client दोनों के लिए हर List response की लागत सीमित करें, जबकि client को पूरे collection में विश्वसनीय रूप से चलने दें, तब भी जब यह नीचे बदलता है।

## समस्या

एक गोदाम सिस्टम `GET /v1/warehouses/fra-1/stockMovements` उजागर करता है। पहले महीने में 4,000 movements हैं और endpoint उन सबको 80 milliseconds में लौटाता है। एक साल बाद 9 million हैं। endpoint अब एक 2-gigabyte JSON array बनाता है, server तीन समवर्ती कॉलों के तहत memory से बाहर होता है, डेटाबेस ऐसी पंक्तियाँ क्रमबद्ध करने में सेकंड बिताता है जिन्हें कोई नहीं पढ़ेगा, और mobile app जिसे केवल “नवीनतम 20” चाहिए था time out होता है।

टीम `?offset=&limit=` जोड़ती है। memory फिर से ठीक है, लेकिन दो नई समस्याएँ दिखती हैं। गहरे पृष्ठ धीमे हैं, क्योंकि `OFFSET 8000000` डेटाबेस को आठ million पंक्तियाँ पढ़ने और त्यागने पर मजबूर करता है। और एक रात भर का export job जो हर पृष्ठ से गुज़रता है duplicates और अंतराल रिपोर्ट करता है: जब भी job के पृष्ठ 300 पर रहते सूची के शीर्ष पर एक नया movement डाला जाता है, हर बाद का item एक स्थिति खिसकता है, इसलिए एक पंक्ति दो बार दिखती है; एक हटाना एक पंक्ति को walk से पूरी तरह ग़ायब कर देता है।

collection पूरा लौटाने के लिए बहुत बड़ा है, और एक live collection की स्थितिगत slicing धीमी और ग़लत दोनों है।

## संदर्भ और प्रभावी कारक

- **collections बिना सीमा बढ़ते हैं।** एक आकार सीमा के बिना एक List method एक टाइम बम है, भले ही आज का डेटा छोटा हो।
- **response आकार पूर्वानुमेय होना चाहिए।** servers, proxies, और mobile clients सभी की memory और समय सीमाएँ हैं।
- **गहरे पृष्ठ सस्ते रहने चाहिए।** offset-आधारित queries offset बढ़ने के साथ रैखिक रूप से धीमी होती हैं।
- **एक walk के दौरान डेटा बदलता है।** पृष्ठ अनुरोधों के बीच inserts और deletes स्थितियाँ खिसकाते हैं।
- **clients अलग चीज़ें चाहते हैं।** एक UI पहला पृष्ठ तेज़ चाहता है; एक sync job हर item ठीक एक बार चाहता है; एक report एक कुल गिनती चाहती है।
- **बाद में pagination बदलना breaking है।** एक List method में paging जोड़ना जो पहले सब कुछ लौटाता था मौजूदा clients के लिए परिणामों को चुपचाप काट देता है।

## समाधान

हर List method एक अनुरोधित पृष्ठ आकार और एक वैकल्पिक निरंतरता token स्वीकार करता है, और परिणामों का एक पृष्ठ और अगले पृष्ठ का token लौटाता है। एक ख़ाली या अनुपस्थित next token का मतलब है कि walk पूरा है।

प्रतिभागी हैं:

- **Page size**: client का अनुरोधित अधिकतम, एक server अधिकतम द्वारा सीमित। server कम items लौटा सकता है, शून्य भी, बिना इसका मतलब “अंत” हुए।
- **Page token**: server द्वारा उत्पन्न और client द्वारा अपरिवर्तित वापस पास की गई एक अपारदर्शी string। आंतरिक रूप से यह आमतौर पर एक keyset स्थिति (लौटाए अंतिम item की sort key और अद्वितीय ID) और दुरुपयोग अस्वीकार करने के लिए पर्याप्त context encode करती है।
- **Next page token**: हर पृष्ठ के साथ लौटाया जाता है; और परिणाम न होने पर ख़ाली।
- **Stable sort order**: items पर एक पूर्ण क्रम, जैसे `(createTime, id)`, जो एक walk के दौरान नहीं बदलता। एक अद्वितीय tiebreaker के बिना, समान sort keys वाले items छूट या दोहरा सकते हैं।
- **Paging client**: कोड जो token ख़ाली होने तक loop करता है, अक्सर एक [इटरेटर](../इटरेटर/) या async generator के रूप में लपेटा।

अपारदर्शी tokens महत्वपूर्ण डिज़ाइन विकल्प हैं। क्योंकि clients उन्हें बना या व्याख्या नहीं कर सकते, server offsets से keysets पर स्विच कर सकता है, एक shard पहचानकर्ता जोड़ सकता है, या एक breaking बदलाव के बिना encoding बदल सकता है। Google का AIP-158 अपारदर्शी page tokens की माँग करता है, और Zalando RESTful API दिशानिर्देश आपको offset-आधारित pagination पर cursor-आधारित pagination को प्राथमिकता देने को कहते हैं।

keyset pagination दोनों offset समस्याओं को एक साथ ठीक करता है। अगले पृष्ठ की query है “वे items जो मेरे लौटाए अंतिम के बाद क्रमबद्ध होते हैं”, जिसका उत्तर एक index सीधे देता है walk कितना भी गहरा हो, और जो क्रम में पहले के inserts या deletes से अप्रभावित है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant A as List API
    participant D as Database
    C->>A: GET /stockMovements?pageSize=100
    A->>D: ORDER BY create_time DESC, id DESC LIMIT 101
    D-->>A: 101 rows
    A-->>C: 100 items, nextPageToken = token(last key)
    C->>A: GET /stockMovements?pageSize=100&pageToken=...
    A->>A: decode token, check filter matches
    A->>D: WHERE (create_time, id) < (last key) ... LIMIT 101
    D-->>A: 37 rows
    A-->>C: 37 items, nextPageToken = ""
```

server एक अलग count query के बिना यह जानने के लिए कि दूसरा पृष्ठ मौजूद है या नहीं, पृष्ठ आकार से एक पंक्ति अधिक fetch करता है। token अंतिम लौटाई पंक्ति की key लपेटता है। अगली कॉल पर server इसे decode करता है, सत्यापित करता है कि walk शुरू होने के बाद से client ने filter नहीं बदला, और एक index seek के साथ जारी रखता है। एक ख़ाली token walk समाप्त करता है।

## उदाहरण

server keyset स्थिति और query parameters का एक fingerprint एक base64url token में encode करता है। अगर एक client एक अलग filter के साथ एक token फिर से उपयोग करने की कोशिश करता है, तो इसे चुपचाप ग़लत परिणामों के बजाय एक स्पष्ट `400` मिलता है।

```typescript
import { createHash } from "node:crypto";

interface StockMovement {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: "RECEIPT" | "PICK" | "ADJUSTMENT" | "RETURN";
  createTime: string; // ISO 8601
}

interface ListRequest {
  warehouse: string;
  sku?: string;
  pageSize?: number;
  pageToken?: string;
}

interface ListResponse {
  stockMovements: StockMovement[];
  nextPageToken: string;
}

interface PageCursor {
  v: 1;
  createTime: string;
  id: string;
  query: string; // fingerprint of filter parameters
}

interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

export class InvalidPageTokenError extends Error {
  readonly status = 400;
}

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;

function fingerprint(request: ListRequest): string {
  return createHash("sha256")
    .update(JSON.stringify([request.warehouse, request.sku ?? null]))
    .digest("base64url")
    .slice(0, 16);
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(token: string, expectedQuery: string): PageCursor {
  let cursor: PageCursor;
  try {
    cursor = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as PageCursor;
  } catch {
    throw new InvalidPageTokenError("Malformed page token");
  }
  if (cursor.v !== 1 || typeof cursor.id !== "string" || typeof cursor.createTime !== "string") {
    throw new InvalidPageTokenError("Unsupported page token");
  }
  if (cursor.query !== expectedQuery) {
    throw new InvalidPageTokenError("Page token does not match the request parameters");
  }
  return cursor;
}

export async function listStockMovements(db: Db, request: ListRequest): Promise<ListResponse> {
  const pageSize = Math.min(Math.max(request.pageSize ?? DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const query = fingerprint(request);
  const after = request.pageToken ? decodeCursor(request.pageToken, query) : undefined;

  const params: unknown[] = [request.warehouse];
  let where = "warehouse = $1";
  if (request.sku) {
    params.push(request.sku);
    where += ` AND sku = $${params.length}`;
  }
  if (after) {
    params.push(after.createTime, after.id);
    where += ` AND (create_time, id) < ($${params.length - 1}, $${params.length})`;
  }
  params.push(pageSize + 1);

  const rows = await db.query<StockMovement>(
    `SELECT id, sku, quantity_delta AS "quantityDelta", reason, create_time AS "createTime"
       FROM stock_movements
      WHERE ${where}
      ORDER BY create_time DESC, id DESC
      LIMIT $${params.length}`,
    params,
  );

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const last = page.at(-1);

  return {
    stockMovements: page,
    nextPageToken: hasMore && last ? encodeCursor({ v: 1, createTime: last.createTime, id: last.id, query }) : "",
  };
}
```

संयुक्त index `(warehouse, create_time DESC, id DESC)` हर पृष्ठ को, पहला हो या दस-हज़ारवाँ, एक अकेला index seek बनाता है।

client पर, एक async generator loop छिपाता है ताकि callers बस iterate करें:

```typescript
async function* allStockMovements(
  baseUrl: string,
  warehouse: string,
  filter: { sku?: string } = {},
  signal?: AbortSignal,
): AsyncGenerator<StockMovement> {
  let pageToken = "";
  do {
    const url = new URL(`${baseUrl}/v1/warehouses/${warehouse}/stockMovements`);
    url.searchParams.set("pageSize", "500");
    if (filter.sku) url.searchParams.set("sku", filter.sku);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`List failed: ${response.status}`);
    const page = (await response.json()) as ListResponse;

    yield* page.stockMovements;
    pageToken = page.nextPageToken;
  } while (pageToken);
}

// Usage: a nightly reconciliation that walks everything exactly once.
let netChange = 0;
for await (const movement of allStockMovements("https://inventory.example.com", "fra-1", { sku: "PALLET-EU" })) {
  netChange += movement.quantityDelta;
}
console.log(`Net change for PALLET-EU: ${netChange}`);
```

loop शर्त पर ध्यान दें: client एक ख़ाली token पर रुकता है, कभी एक छोटे या ख़ाली पृष्ठ पर नहीं। एक server वैध रूप से अनुरोधित से कम items लौटा सकता है, उदाहरण के लिए जब एक filter एक scan की गई range में अधिकांश पंक्तियाँ हटा देता है।

## कब उपयोग करें

- एक बढ़ सकने वाले collection पर कोई भी List या search method, जो लगभग सभी हैं। पहले संस्करण में paging जोड़ें, भले ही पहले collections छोटे हों।
- clients को एक पूरे collection में विश्वसनीय रूप से चलना है, जैसे exports, synchronization, और reconciliation jobs में।
- UI “और लोड करें” या infinite scroll दिखाता है और उसे पहला पृष्ठ तेज़ चाहिए।
- आपको समझदार timeouts और [रेट लिमिटिंग](../रेट-लिमिटिंग/) बजट सेट करने के लिए प्रति अनुरोध पूर्वानुमेय latency और memory चाहिए।

## कब उपयोग न करें

- collection डिज़ाइन से छोटा और सीमित है, जैसे समर्थित मुद्राओं की सूची या सप्ताह के दिन। paging बिना लाभ के घर्षण जोड़ता है।
- उपयोगकर्ताओं को वास्तव में एक स्थिर, शायद ही बदलने वाले dataset में “120 का पृष्ठ 47” पर कूदना है; वहाँ offset या पृष्ठ-संख्या pagination स्वीकार्य है, गहराई पर एक सीमा के साथ।
- client को analytics के लिए एक विशाल dataset का एक सुसंगत snapshot चाहिए। एक file लिखने वाला export job, या एक डेटाबेस snapshot, लाखों पृष्ठ कॉलों से तेज़ और अधिक सुसंगत है।
- client विशिष्ट items चाहता है जिन्हें यह पहले से ID से जानता है। एक filter से page करने के बजाय एक [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/) Get उपयोग करें।
- client को बदलावों की एक निरंतर feed चाहिए। paging फिर से पढ़ता है; एक change stream या webhook केवल वही धकेलता है जो बदला।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| collection आकार की परवाह किए बिना प्रति पृष्ठ स्थिर लागत | clients को loop करना होता है, जो एक कॉल से अधिक कोड है |
| keyset tokens inserts और deletes के तहत स्थिर walks देते हैं | cursors के साथ मनमाने पृष्ठों तक कोई यादृच्छिक पहुँच नहीं |
| अपारदर्शी tokens server को स्वतंत्र रूप से रणनीति बदलने देते हैं | कुल गिनतियाँ महँगी हैं और अक्सर छोड़ी जाती हैं |
| हर जगह सीमित memory और response आकार | sort क्रम उन तक सीमित हैं जिन्हें indexes समर्थन देते हैं |
| streaming UIs और incremental sync के लिए स्वाभाविक फिट | एक walk एक snapshot नहीं; समवर्ती अद्यतन अभी भी items खिसका सकते हैं |

केंद्रीय तनाव पाठक के लिए लचीलेपन और server के लिए संगति के बीच है। offsets clients को यादृच्छिक पहुँच और आसान पृष्ठ संख्याएँ देते हैं, लेकिन जितने गहरे जाते हैं उतने महँगे होते हैं और डेटा हिलने पर ग़लत व्यवहार करते हैं। cursors सस्ते और स्थिर हैं, लेकिन एक समय में केवल एक पृष्ठ आगे (या पीछे) जाते हैं और sorting को बाधित करते हैं। सार्वजनिक APIs के लिए, default रूप से अपारदर्शी cursor tokens रखें: वे एकमात्र विकल्प हैं जो अपना मन बदलने की जगह छोड़ते हैं, क्योंकि एक अपारदर्शी token आज एक offset और कल एक keyset लपेट सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संस्करण एक में pagination ship करें।** बाद में इसे जोड़ना उन clients के परिणाम काटता है जो loop करना नहीं जानते, जो एक breaking बदलाव है। Google का AIP-158 यह बात स्पष्ट रूप से कहता है।
- **पृष्ठ आकार को एक अधिकतम मानें।** दस्तावेज़ित करें कि पृष्ठ छोटे हो सकते हैं और केवल एक ख़ाली token का मतलब अंत है।
- **tokens को उनकी query से बाँधें।** अलग filter या sort parameters के साथ उपयोग किए token को अस्वीकार करें; उदाहरण में fingerprint एक तरीक़ा है। tokens को sign या encrypt करने पर विचार करें ताकि clients स्थितियाँ जाली न बना सकें या आंतरिक keys न पढ़ सकें।
- **जब tokens server state का संदर्भ दें तो उन्हें एक समाप्ति दें।** एक snapshot ID या एक search session लपेटने वाले tokens को समाप्त होना चाहिए, और त्रुटि को clients को walk फिर से शुरू करने को कहना चाहिए।
- **sort में हमेशा एक अद्वितीय tiebreaker जोड़ें।** केवल `createTime` पर sorting समान timestamps वाले items को छोड़ता या दोहराता है।
- **कुल गिनतियों को वैकल्पिक बनाएँ।** नौ million पंक्तियाँ गिनना एक पृष्ठ लौटाने से अधिक महँगा है। अगर clients को इसकी ज़रूरत है तो एक अनुमान या एक अलग count method दें।
- **links भी उजागर करें।** `rel="next"` वाले HTTP `Link` headers ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) सामान्य clients को आपके parameter नाम जाने बिना page करने देते हैं; [HATEOAS](../hateoas/) देखें।
- **field चयन के साथ मिलाएँ।** बड़े items के बड़े पृष्ठ अभी भी बड़े हैं; [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/) clients को प्रति item कम fields माँगने देता है।
- **समवर्ती writes के साथ परखें।** एक integration test में पृष्ठ fetches के बीच पंक्तियाँ डालें और हटाएँ और assert करें कि हर बचा item ठीक एक बार देखा जाता है।

## ज्ञात उपयोग

- गूगल क्लाउड एपीआई AIP-158 में निर्दिष्ट अनुसार `page_size`, `page_token`, और `next_page_token` एकसमान रूप से उपयोग करते हैं।
- स्ट्राइप का API `starting_after` और `ending_before` object IDs के साथ `limit` उपयोग करता है, एक keyset शैली, और `has_more` लौटाता है।
- गिटहब का REST API `next`, `prev`, `first`, और `last` relations के साथ `Link` headers लौटाता है, और कुछ endpoints पर cursors उपयोग करता है।
- रिले project से GraphQL Cursor Connections Specification GraphQL schemas में cursor paging के लिए `first`, `after`, `edges`, और `pageInfo` परिभाषित करता है।
- कुबेरनेटीज़ API `limit` और एक अपारदर्शी `continue` token के ज़रिए खंडित List कॉलों का समर्थन करता है।

## संबंधित पैटर्न

- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/): List मानक method परिभाषित करता है जिसे pagination पूरा करता है।
- [HATEOAS](../hateoas/): `next` links एक page token का hypermedia रूप हैं।
- [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/): हर item का आकार घटाता है, जबकि pagination items की संख्या घटाता है।
- [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/): एक कॉल में ID से ज्ञात items fetch करता है; pagination filter से अज्ञात वालों से गुज़रता है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): सीमित पृष्ठ प्रति-अनुरोध लागत को बजट बनाने के लिए पर्याप्त पूर्वानुमेय बनाते हैं।
- [इटरेटर](../इटरेटर/): client-पक्ष अमूर्तता जो पृष्ठ loop छिपाती है।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): clients को `If-None-Match` के साथ एक पहले पृष्ठ को सस्ते में फिर से जाँचने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Google, “AIP-158: Pagination”, API Improvement Proposals। <https://google.aip.dev/158>
- Zalando, “RESTful API and Event Guidelines”, pagination पर खंड। <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022। इसके रूपांतरों के साथ एक Pagination पैटर्न शामिल है। <https://api-patterns.org/>
- JJ Geewax, *API Design Patterns*, Manning, 2021। <https://www.manning.com/books/api-design-patterns>
- Markus Winand, “We need tool support for keyset pagination”, Use The Index, Luke। <https://use-the-index-luke.com/no-offset>
- Mark Nottingham, “Web Linking”, RFC 8288, IETF, 2017। <https://www.rfc-editor.org/rfc/rfc8288>
- GitHub Docs, “Using pagination in the REST API”। <https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api>
- Stripe API Reference, “Pagination”। <https://docs.stripe.com/api/pagination>
- Relay, “GraphQL Cursor Connections Specification”। <https://relay.dev/graphql/connections.htm>
- Wikipedia, “Pagination”। <https://en.wikipedia.org/wiki/Pagination>

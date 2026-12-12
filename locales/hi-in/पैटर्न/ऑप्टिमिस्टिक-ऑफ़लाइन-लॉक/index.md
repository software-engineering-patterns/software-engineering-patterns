---
title: ऑप्टिमिस्टिक ऑफ़लाइन लॉक
slug: ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
category: enterprise-application
kind: pattern
summary: एक लंबे समय तक चलने वाले बिज़नेस ट्रांज़ैक्शन में परस्पर विरोधी संपादनों को commit के समय यह जाँचकर पहचानें कि डेटा आपके पढ़ने के बाद से नहीं बदला, और अगर बदला है तो rollback करें।
aliases:
  - ऑप्टिमिस्टिक ऑफ़लाइन लॉक
  - आशावादी locking
  - वर्ज़न जाँच
  - Optimistic Offline Lock
  - Optimistic Locking
  - Optimistic Concurrency
  - Version Check
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - कोर्स-ग्रेन्ड-लॉक
  - इम्प्लिसिट-लॉक
  - यूनिट-ऑफ़-वर्क
  - कंडीशनल-रिक्वेस्ट
  - डेटा-मैपर
  - लेयर-सुपरटाइप
  - रिकॉर्ड-सेट
---
# ऑप्टिमिस्टिक ऑफ़लाइन लॉक

## सारांश

एक Optimistic Offline Lock कई उपयोगकर्ताओं को एक साथ एक ही डेटा पढ़ने और संपादित करने देता है, और टकराव केवल तब पकड़ता है जब कोई सहेजने की कोशिश करता है। हर रिकॉर्ड एक वर्ज़न संख्या ढोता है। जब एक session commit करता है, तो वह रिकॉर्ड को केवल तब अपडेट करता है जब वर्ज़न अभी भी वही हो जो उसने मूल रूप से पढ़ा था; अगर कोई दूसरा session पहले वहाँ पहुँच गया, तो update किसी से मेल नहीं खाता और session के बदलाव अस्वीकार हो जाते हैं। यह वेब एप्लिकेशन में खोए updates रोकने का डिफ़ॉल्ट तरीका है, जहाँ एक बिज़नेस ट्रांज़ैक्शन कई अनुरोधों में फैला होता है और कोई डेटाबेस ट्रांज़ैक्शन उनके पार खुला नहीं रह सकता।

## अन्य नाम

आशावादी locking (optimistic locking), आशावादी समवर्तिता (optimistic concurrency), वर्ज़न जाँच। HTTP स्तर पर वही विचार `ETag` और `If-Match` के साथ conditional requests के रूप में दिखता है।

## उद्देश्य

कई सिस्टम ट्रांज़ैक्शन में फैले समवर्ती बिज़नेस ट्रांज़ैक्शन के बीच टकराव रोकें, commit पर यह सत्यापित करके कि किसी दूसरे session ने डेटा नहीं बदला, जबकि इस बीच सबको स्वतंत्र रूप से पढ़ने और संपादित करने दें।

## समस्या

दो सपोर्ट एजेंट 10:00 बजे एक admin टूल में एक ही ग्राहक रिकॉर्ड खोलते हैं। Alice शिपिंग पता अपडेट करती है क्योंकि ग्राहक ने घर बदला। Bob, एक पुराने ticket से काम करते हुए, ग्राहक के नाम में एक typo ठीक करता है। Alice 10:03 पर सहेजती है। Bob 10:05 पर सहेजता है, और क्योंकि उसके फ़ॉर्म में अभी भी पुराना पता है, उसका save पुराना पता वापस लिख देता है। Alice का बदलाव चला गया, किसी को त्रुटि नहीं मिलती, और अगले सप्ताह का शिपमेंट ग़लत शहर जाता है।

यह [lost update](https://en.wikipedia.org/wiki/Write%E2%80%93write_conflict) समस्या है, और डेटाबेस ट्रांज़ैक्शन यहाँ इसे नहीं रोकते। हर save अपने छोटे ट्रांज़ैक्शन में चलता है, जो अपनी शर्तों पर सही और अलग है। परेशानी बिज़नेस ट्रांज़ैक्शन है: “ग्राहक लोड करो, एक इंसान को कुछ मिनट सोचने दो, सहेजो”। यह दो HTTP अनुरोधों और दो अलग डेटाबेस ट्रांज़ैक्शन में फैला है, उन्हें जोड़ने वाला कुछ नहीं। एक इंसान के फ़ॉर्म संपादित करने के दौरान एक डेटाबेस ट्रांज़ैक्शन (और उसके locks) खुला रखना connections ख़त्म करेगा और दूसरे उपयोगकर्ताओं को रोकेगा, इसलिए वह विकल्प नहीं।

आपको जो चाहिए वह है उस क्षण, जब Bob सहेजता है, यह बताने का एक तरीका कि जिस रिकॉर्ड को वह अधिलेखित करने वाला है वह वह रिकॉर्ड नहीं जिसे वह देख रहा था।

## संदर्भ और प्रभावी कारक

- **बिज़नेस ट्रांज़ैक्शन सिस्टम ट्रांज़ैक्शन से अधिक जीते हैं।** एक उपयोगकर्ता का संपादन अनुरोधों, मिनटों, कभी-कभी घंटों में फैलता है; डेटाबेस ट्रांज़ैक्शन छोटे रहने चाहिए।
- **टकराव आमतौर पर दुर्लभ हैं।** अधिकांश रिकॉर्ड एक समय में एक व्यक्ति द्वारा संपादित होते हैं, इसलिए हर संपादन पर locks के लिए भुगतान करना फ़िज़ूल है।
- **खोए updates अस्वीकार्य हैं।** एक सहकर्मी के बदलाव को चुपचाप फेंकना किसी भी त्रुटि संदेश से बुरा है।
- **जीवंतता मायने रखती है।** उपयोगकर्ताओं को उस lock से नहीं रुकना चाहिए जिसे किसी और ने छोड़ना भूल गया।
- **देर से विफलता महँगी है।** अगर एक टकराव केवल सहेजने के समय पहचाना जाता है, तो उपयोगकर्ता वह काम खो सकता है जिस पर उसने लंबा समय लगाया।
- **सुसंगत पठन भी मायने रखते हैं।** कई रिकॉर्ड पर आधारित एक निर्णय ग़लत हो सकता है अगर उनमें से एक नीचे बदल गया, भले ही आप उसे कभी न लिखें।

## समाधान

हर lock योग्य रिकॉर्ड को एक वर्ज़न दें (एक integer counter सबसे मज़बूत चुनाव है; एक last-modified टाइमस्टैम्प या सामग्री का एक hash भी काम करते हैं)। जब एक session एक रिकॉर्ड लोड करता है, तो वह याद रखता है कि उसने कौन सा वर्ज़न देखा। जब वह सहेजता है, तो वह `WHERE` clause में वर्ज़न और `SET` clause में उसे बढ़ाते हुए एक छोटे डेटाबेस ट्रांज़ैक्शन के अंदर update चलाता है:

```sql
UPDATE customers SET name = $1, address = $2, version = version + 1
 WHERE id = $3 AND version = $4
```

अगर पंक्ति गिनती 1 है, तो किसी और ने रिकॉर्ड नहीं बदला और save सफल होता है। अगर यह 0 है, तो या तो किसी दूसरे session ने इसे बदला या यह डिलीट हो गया, और इस बिज़नेस ट्रांज़ैक्शन को विफल होना होगा: सिस्टम ट्रांज़ैक्शन rollback करें और उपयोगकर्ता को बताएँ। deletes वही जाँच उपयोग करते हैं।

वर्ज़न को अनुरोधों के बीच session के साथ यात्रा करनी होगी। इसे एक छिपे फ़ॉर्म फ़ील्ड, API संसाधन के एक फ़ील्ड, या एक `ETag` header में रखें ([कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) देखें), या इसे सर्वर-पक्ष session स्टेट में रखें।

असंगत पठन के लिए, उन रिकॉर्ड के वर्ज़न जाँचें जिन्हें आपने पढ़ा लेकिन बदला नहीं। Fowler का PoEAA या तो उन्हें update सेट में शामिल करने (उनका वर्ज़न बढ़ाते हुए, जो भारी-भरकम है) या commit ट्रांज़ैक्शन में उनके वर्ज़न को एक ऐसे isolation स्तर के तहत फिर से पढ़ने का सुझाव देता है जो गारंटी दे कि वे commit तक स्थिर रहें।

प्रतिभागी:

- **वर्ज़न किया रिकॉर्ड**: एक वर्ज़न कॉलम वाली एक पंक्ति।
- **Session**: बिज़नेस ट्रांज़ैक्शन जो याद रखता है कि उसने कौन सा वर्ज़न पढ़ा।
- **Mapper या repository**: वर्ज़न-जाँचे updates और deletes जारी करता है और टकराव रिपोर्ट करता है।
- **टकराव handler**: एप्लिकेशन कोड जो एक विफल जाँच को एक उपयोगी response में बदलता है (फिर से लोड, merge, पुनःप्रयास)।

## संरचना

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant S as Customer service
    participant DB as Database
    A->>S: GET /customers/42
    S->>DB: SELECT ... (version 7)
    S-->>A: customer, ETag "7"
    B->>S: GET /customers/42
    S-->>B: customer, ETag "7"
    A->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 1 row (now version 8)
    S-->>A: 200 OK, ETag "8"
    B->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 0 rows
    S-->>B: 412 Precondition Failed
```

दोनों उपयोगकर्ता वर्ज़न 7 पढ़ते हैं। Alice का update इसे 8 पर ले जाता है, इसलिए Bob के update को वर्ज़न 7 वाली कोई पंक्ति नहीं मिलती और वह विफल होता है। Bob का क्लाइंट फिर से लोड करता है, उसे वर्तमान डेटा दिखाता है, और उसे Alice के नए पते के ऊपर अपना typo सुधार फिर से लागू करने देता है।

## उदाहरण

एक ग्राहक API जो वर्ज़न को एक `ETag` के रूप में उजागर करती है, updates पर `If-Match` माँगती है, और repository में जाँच लागू करती है। यह मानक Fetch API `Request` और `Response` टाइप उपयोग करती है, इसलिए यह Node.js 18+, Deno, Bun, या किसी भी edge runtime पर चलती है।

```typescript
// customer-repository.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress: string;
  version: number;
}

export class ConcurrencyConflict extends Error {
  constructor(readonly entity: string, readonly id: string, readonly expectedVersion: number) {
    super(`${entity} ${id} was modified by another session (expected version ${expectedVersion})`);
  }
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}

  async find(id: string): Promise<Customer | undefined> {
    const { rows } = await this.db.query<Customer>(
      `SELECT id, name, email, shipping_address AS "shippingAddress", version
         FROM customers WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  /** Saves the customer if, and only if, nobody changed it since `expectedVersion`. */
  async update(customer: Omit<Customer, "version">, expectedVersion: number): Promise<number> {
    const res = await this.db.query<{ version: number }>(
      `UPDATE customers
          SET name = $1, email = $2, shipping_address = $3, version = version + 1, updated_at = now()
        WHERE id = $4 AND version = $5
      RETURNING version`,
      [customer.name, customer.email, customer.shippingAddress, customer.id, expectedVersion],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", customer.id, expectedVersion);
    return res.rows[0]!.version;
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const res = await this.db.query("DELETE FROM customers WHERE id = $1 AND version = $2", [id, expectedVersion]);
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", id, expectedVersion);
  }
}
```

HTTP परत अनुरोधों के बीच वर्ज़न ढोती है:

```typescript
// customer-routes.ts
import { ConcurrencyConflict, CustomerRepository } from "./customer-repository.js";

const etag = (version: number) => `"${version}"`;
const parseEtag = (header: string | null): number | undefined => {
  const match = header?.match(/^"(\d+)"$/);
  return match ? Number(match[1]) : undefined;
};

export function customerRoutes(repo: CustomerRepository) {
  return {
    async get(id: string): Promise<Response> {
      const customer = await repo.find(id);
      if (!customer) return new Response(null, { status: 404 });
      const { version, ...body } = customer;
      return Response.json(body, { headers: { ETag: etag(version) } });
    },

    async put(id: string, req: Request): Promise<Response> {
      const expected = parseEtag(req.headers.get("If-Match"));
      if (expected === undefined) {
        // RFC 6585: require a precondition so clients cannot skip the check
        return new Response("If-Match header required", { status: 428 });
      }
      const input = (await req.json()) as { name: string; email: string; shippingAddress: string };
      try {
        const newVersion = await repo.update({ id, ...input }, expected);
        return new Response(null, { status: 204, headers: { ETag: etag(newVersion) } });
      } catch (err) {
        if (err instanceof ConcurrencyConflict) {
          const current = await repo.find(id);
          if (!current) return new Response(null, { status: 404 });
          const { version, ...body } = current;
          // Give the client the current state so it can show a merge view.
          return Response.json({ error: "conflict", current: body }, { status: 412, headers: { ETag: etag(version) } });
        }
        throw err;
      }
    },
  };
}
```

एक क्लाइंट जो केवल उन फ़ील्ड को फिर से लागू करके टकराव संभालता है जिन्हें उपयोगकर्ता ने वास्तव में छुआ:

```typescript
// admin-client.ts
type Editable = { name: string; email: string; shippingAddress: string };

export async function saveCustomerEdits(
  baseUrl: string,
  id: string,
  original: Editable,
  edited: Editable,
  etag: string,
): Promise<"saved" | "needs-review"> {
  const changed = (Object.keys(edited) as (keyof Editable)[]).filter((k) => edited[k] !== original[k]);

  const put = (body: Editable, tag: string) =>
    fetch(`${baseUrl}/customers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": tag },
      body: JSON.stringify(body),
    });

  const first = await put(edited, etag);
  if (first.ok) return "saved";
  if (first.status !== 412) throw new Error(`save failed: ${first.status}`);

  const { current } = (await first.json()) as { current: Editable };
  const theirChanges = (Object.keys(current) as (keyof Editable)[]).filter((k) => current[k] !== original[k]);
  if (changed.some((k) => theirChanges.includes(k))) return "needs-review"; // same field edited twice

  const merged = { ...current };
  for (const k of changed) merged[k] = edited[k];
  const second = await put(merged, first.headers.get("ETag")!);
  return second.ok ? "saved" : "needs-review";
}
```

सपोर्ट-एजेंट कहानी में, Bob का save 412 के साथ विफल होता है, उसका क्लाइंट देखता है कि Alice ने केवल `shippingAddress` बदला जबकि उसने केवल `name` बदला, और वह उसके पते के ऊपर उसका नाम सुधार फिर से जमा करता है। अगर दोनों ने पता संपादित किया होता, तो क्लाइंट Bob से समीक्षा करने को कहता।

## कब उपयोग करें

- बिज़नेस ट्रांज़ैक्शन कई अनुरोधों या उपयोगकर्ता के सोचने के समय में फैले हैं, और sessions के बीच टकराव असामान्य हैं।
- आपको अनुरोधों के बीच locks रखे बिना खोए updates रोकने हैं।
- डेटा stateless APIs के ज़रिए संपादित होता है, जहाँ एक `ETag` या एक वर्ज़न फ़ील्ड स्वाभाविक रूप से फ़िट होता है।
- टकराव सस्ते में सुलझाए जा सकते हैं: फिर से लोड करके, merge करके, या स्वचालित रूप से पुनःप्रयास करके।
- आप एक ऐसा lock चाहते हैं जिसे एक crash हुए क्लाइंट या एक छोड़े गए ब्राउज़र tab द्वारा लटकता नहीं छोड़ा जा सकता।

## कब उपयोग न करें

- टकराव बार-बार होते हैं और एक विफल commit पर खोया काम महँगा है (एक लंबा underwriting फ़ॉर्म, एक जटिल schedule)। [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) उपयोग करें ताकि उपयोगकर्ता शुरू करने से पहले जान लें।
- पूरा बदलाव एक छोटे डेटाबेस ट्रांज़ैक्शन के अंदर होता है। डेटाबेस isolation और पंक्ति locks पहले से इसे संभालते हैं।
- ऑपरेशन एक क्रमविनिमेय update है, जैसे एक counter बढ़ाना या एक लॉग में जोड़ना। एक परमाणु `UPDATE ... SET stock = stock - 1` टकराव से पूरी तरह बचता है।
- कई रिकॉर्ड को एक इकाई के रूप में एक साथ जाँचना है; प्रति-रिकॉर्ड वर्ज़न उलझाऊ हो जाते हैं। समूह पर एक [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) जोड़ें।
- आप एक वर्ज़न ढोने के लिए स्कीमा या API नहीं बदल सकते, और कोई फ़ील्ड हर update के साथ विश्वसनीय रूप से नहीं बदलता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुरोधों के बीच कोई locks नहीं रखे जाते; सब पढ़ और संपादित कर सकते हैं। | टकराव देर से पहचाने जाते हैं, संभवतः बहुत सारे उपयोगकर्ता काम के बाद। |
| deadlock नहीं हो सकता या पुराने locks पीछे नहीं छोड़ सकता। | हर update और delete में वर्ज़न जाँच शामिल होनी चाहिए, वरना सुरक्षा में छेद हैं। |
| सस्ता: एक अतिरिक्त कॉलम और एक `WHERE` clause। | असंगत पठन को पहचानने के लिए अतिरिक्त प्रयास चाहिए। |
| `ETag` और `If-Match` के ज़रिए stateless HTTP में अच्छी तरह फ़िट होता है। | भारी प्रतिस्पर्धा में, उपयोगकर्ता बार-बार विफल होते और पुनःप्रयास करते हैं। |
| पाठकों के साथ और एप्लिकेशन सर्वरों के clusters के साथ scale करता है। | टकराव समाधान UX (merge, फिर से लोड) डिज़ाइन करना होगा। |

केंद्रीय तनाव जीवंतता और विफलता की लागत के बीच है। आशावादी locking सिस्टम को पूरी तरह उपलब्ध रखता है और कभी किसी को प्रतीक्षा नहीं कराता, इस क़ीमत पर कि किसी को, बाद में, बताना पड़े कि उसका काम जैसा है वैसा सहेजा नहीं जा सकता। जब टकराव दुर्लभ और सुलझाने में सस्ते हों, तो वह सौदा उत्कृष्ट है, यही कारण है कि यह अधिकांश फ़्रेमवर्क में डिफ़ॉल्ट है। जब वे आम या दर्दनाक हों, तो देर से विफल होना एक उपयोगिता समस्या बन जाता है, और pessimistic locking का पहले का, अधिक कुंद “कोई और इसे संपादित कर रहा है” दयालु उत्तर बन जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **integer वर्ज़न को प्राथमिकता दें।** टाइमस्टैम्प मोटे घड़ी resolution पर टकरा सकते हैं और सर्वरों में घड़ियों के सहमत होने पर निर्भर हैं। एक counter सटीक है।
- **deletes भी जाँचें।** वर्ज़न जाँच के बिना एक delete उस रिकॉर्ड को हटा सकता है जिसे किसी ने अभी अपडेट किया।
- **जाँच को भूलना असंभव बनाएँ।** इसे mappers के लिए एक [लेयर सुपरटाइप](../लेयर-सुपरटाइप/) में रखें, या फ़्रेमवर्क को इसे एक [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/) के रूप में करने दें। बिखरी जगहों में हाथ से लिखे updates वहाँ हैं जहाँ खोए updates लौटते हैं।
- **वर्ज़न को उस डेटा के साथ रखें जो उपयोगकर्ता ने देखा।** सहेजने के समय वर्ज़न कभी फिर से न पढ़ें; वह पूरी जाँच को विफल कर देता है।
- **दर्ज करें कि किसने बदला।** `modified_by` और `modified_at` संग्रहीत करना टकराव संदेश को “Alice ने इसे 10:03 पर बदला” कहने देता है, जिस पर उपयोगकर्ता कार्य करना कहीं आसान पाते हैं।
- **असंगत पठन।** अगर एक निर्णय उन रिकॉर्ड पर निर्भर है जिन्हें आप केवल पढ़ते हैं (एक ऑर्डर का भाव देने के लिए उपयोग की एक मूल्य सूची), तो commit ट्रांज़ैक्शन में उनके वर्ज़न फिर से जाँचें, या समूह को एक [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) के साथ एक साझा वर्ज़न दें।
- **Unit of Work उपयोग करें।** एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) commit पर हर वर्ज़न जाँच चला सकता है और अगर कोई एक विफल हो तो पूरे बिज़नेस ट्रांज़ैक्शन को परमाणु रूप से विफल कर सकता है।
- **टेस्टिंग।** एक टेस्ट लिखें जो एक ही रिकॉर्ड को दो बार लोड करे, पहली कॉपी सहेजे, और assert करे कि दूसरी को सहेजना एक टकराव उठाता है। यह सबसे सस्ता टेस्ट है जो आप कभी लिखेंगे जो एक वास्तविक डेटा-हानि बग पकड़ता है।

## ज्ञात उपयोग

- Jakarta Persistence (JPA) और Hibernate: एक `@Version` विशेषता हर update और delete को वर्ज़न-जाँचा बनाती है और टकराव पर `OptimisticLockException` उठाती है।
- Entity Framework Core: concurrency tokens और row versions `DbUpdateConcurrencyException` throw करते हैं जब एक update कोई पंक्ति प्रभावित नहीं करता।
- Ruby on Rails: एक `lock_version` कॉलम आशावादी locking चालू करता है, `ActiveRecord::StaleObjectError` उठाते हुए।
- Kubernetes: हर ऑब्जेक्ट का एक `resourceVersion` है, और पुराने वाले के साथ updates एक टकराव के साथ अस्वीकार होते हैं।
- Azure Cosmos DB और कई HTTP APIs: conditional writes के लिए `If-Match` के साथ `ETag`।
- Amazon DynamoDB: conditional writes, और Java mapper में `@DynamoDBVersionAttribute` annotation।

## संबंधित पैटर्न

- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): commit पर पहचानने के बजाय टकराव को पहले से रोकता है; इसे वहाँ उपयोग करें जहाँ टकराव बार-बार या महँगे हों।
- [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/): संबंधित ऑब्जेक्ट के एक समूह के लिए एक साझा वर्ज़न, ताकि समूह जाँचना एक जाँच हो।
- [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/): फ़्रेमवर्क को वर्ज़न जाँचें स्वचालित रूप से लागू करने देता है ताकि डेवलपर भूल न सकें।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): commit पर हर वर्ज़न जाँच चलाने की स्वाभाविक जगह।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): उसी जाँच का HTTP रूप, `ETag` और `If-Match` उपयोग करते हुए।
- [डेटा मैपर](../डेटा-मैपर/): जहाँ वर्ज़न-जाँचा SQL आमतौर पर रहता है।
- [लेयर सुपरटाइप](../लेयर-सुपरटाइप/): वर्ज़न फ़ील्ड और जाँच के लिए एक आम आधार।
- [रिकॉर्ड सेट](../रिकॉर्ड-सेट/): मूल मान रखता है, जो सहेजने पर वर्ज़न जाँचें चला सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 5, “Concurrency”, और अध्याय 16, “Offline Concurrency Patterns”, जहाँ David Rice और Fowler Optimistic Offline Lock का वर्णन करते हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Optimistic Offline Lock”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 7 खोए updates और compare-and-set की चर्चा करता है।
- R. Fielding, M. Nottingham और J. Reschke (संपादक), RFC 9110, “HTTP Semantics”, 2022, खंड 13, “Conditional Requests”। <https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests>
- M. Nottingham और R. Fielding, RFC 6585, “Additional HTTP Status Codes”, 2012, जो 428 Precondition Required परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc6585>
- Microsoft, “Handling Concurrency Conflicts”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API, “ActiveRecord::Locking::Optimistic”। <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Kubernetes दस्तावेज़ीकरण, “Kubernetes API Concepts”, resource versions और टकराव पर। <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- H. T. Kung और John T. Robinson, “On Optimistic Methods for Concurrency Control”, *ACM Transactions on Database Systems* 6(2), 1981। आशावादी समवर्तिता नियंत्रण का उद्गम।
- Wikipedia, “Optimistic concurrency control”। <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>

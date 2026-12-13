---
title: वॉकिंग स्केलेटन
slug: वॉकिंग-स्केलेटन
category: organizational
kind: pattern
summary: असली सुविधाएँ जोड़ने से पहले, एक नए सिस्टम का सबसे पतला संभव end-to-end टुकड़ा पहले बनाएँ और deploy करें, जो इसके सभी मुख्य architectural हिस्सों को जोड़ता है।
aliases:
  - चलता कंकाल
  - वॉकिंग स्केलेटन
  - स्टील थ्रेड
  - प्रोडक्शन में हैलो वर्ल्ड
  - Walking Skeleton
  - Steel Thread
  - Hello World in Production
tags:
  - architecture
  - delivery
  - risk-reduction
  - continuous-delivery
related:
  - ट्रेसर-बुलेट
  - स्पाइक
  - मिनिमम-वायबल-प्रोडक्ट
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिलीवरी
  - स्मोक-टेस्ट
  - आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है
  - आर्किटेक्चर-फ़िटनेस-फ़ंक्शन
---
# वॉकिंग स्केलेटन

## सारांश

एक walking skeleton एक नए सिस्टम का एक छोटा कार्यान्वयन है जो एक तुच्छ function end to end करता है, हर प्रमुख architectural घटक से गुज़रते हुए, और जो स्वचालित रूप से एक production-जैसे परिवेश में build, परीक्षित, और deploy होता है। इसमें लगभग कोई सुविधाएँ नहीं, लेकिन हर हड्डी जुड़ी है और यह चल सकता है। Alistair Cockburn ने इसका नाम दिया, और Steve Freeman और Nat Pryce ने इसे पूरे सिस्टमों के लिए test-driven development का प्रारंभिक बिंदु बनाया।

## अन्य नाम

स्टील थ्रेड (Steel Thread, कुछ संगठनों में एक समान पतले end-to-end टुकड़े के लिए उपयोग शब्द), प्रोडक्शन में हैलो वर्ल्ड (Hello World in Production)। यह एक [ट्रेसर बुलेट](../ट्रेसर-बुलेट/) से निकटता से संबंधित है, लेकिन उसके समान नहीं; नीचे संबंधित पैटर्न देखें।

## उद्देश्य

integration, infrastructure, और deployment जोखिमों को एक project की बिल्कुल शुरुआत में सामने लाएँ, जब उन्हें ठीक करना सबसे सस्ता है, और टीम को production तक एक स्वचालित पथ दें जिस पर हर बाद की सुविधा यात्रा कर सके।

## समस्या

एक टीम clinics की एक शृंखला के लिए एक नया appointment scheduling सिस्टम बनाना शुरू करती है। योजना समझदार है: एक web front end, एक API सर्विस, एक PostgreSQL database, एक message queue जो एक SMS प्रदाता के ज़रिए reminders भेजती है, और कंपनी के Kubernetes cluster पर deployment। वे काम को layer द्वारा बाँटते हैं। दो developers appointments और उपलब्धता के लिए एक समृद्ध domain model बनाते हैं। एक mocked responses के विरुद्ध front end बनाता है। एक reminder worker लिखता है। infrastructure “बाद में, जब deploy करने के लिए कुछ हो” के लिए निर्धारित है।

दस सप्ताह में, वे इसे एक साथ रखने की कोशिश करते हैं। platform टीम द्वारा प्रदान किया database एक पुराना प्रमुख संस्करण चलाता है जिसमें एक सुविधा नहीं जिस पर schema निर्भर है। cluster की network नीतियाँ worker को SMS प्रदाता तक पहुँचने से रोकती हैं, और उन्हें बदलने के लिए तीन सप्ताह की queue वाली एक सुरक्षा समीक्षा चाहिए। प्रमाणीकरण के बारे में front end की धारणाएँ कंपनी के identity प्रदाता से मेल नहीं खातीं। एक वास्तविक परिवेश में कभी कुछ end to end नहीं चला, इसलिए इनमें से हर समस्या एक साथ, अंत में, खोजी जाती है, जब समय-सारणी में कोई जगह नहीं बची।

कोई भी कोड ख़राब नहीं था। जोखिम घटकों के बीच के संबंधों और production तक के पथ में था, और ठीक वही हिस्सा टीम ने आख़िरी के लिए छोड़ा।

## संदर्भ और प्रभावी कारक

- **integration वह जगह है जहाँ आश्चर्य रहते हैं।** घटक जो हर एक अलगाव में काम करते हैं अक्सर एक साथ विफल होते हैं।
- **infrastructure के lead times हैं।** परिवेश, credentials, firewall नियम, और अनुमोदन व्यवस्थित करने में सप्ताह लग सकते हैं।
- **architecture एक परिकल्पना है।** जब तक data सभी हिस्सों से नहीं बहता, आप नहीं जानते कि डिज़ाइन काम करता है।
- **सुविधाएँ वह हैं जो हितधारक चाहते हैं।** पहले सप्ताह plumbing पर बिताना प्रगति की कमी जैसा दिख सकता है।
- **स्वचालन शुरुआत में सबसे आसान है।** एक बड़े मौजूदा codebase में एक build और deployment pipeline जोड़ना पहले दिन से एक बढ़ाने की तुलना में बहुत कठिन है।
- **प्रारंभिक संरचना इसके बाद की हर चीज़ को आकार देती है।** पहला टुकड़ा जैसा भी दिखे वह template बन जाता है जिसकी अन्य developers नक़ल करते हैं।

## समाधान

कोई भी वास्तविक सुविधाएँ बनाने से पहले, कार्यक्षमता का सबसे छोटा टुकड़ा बनाएँ जो पूरी architecture को end to end चलाता है, और इसका build, परीक्षण, और deployment स्वचालित करें। scheduling सिस्टम के लिए वह हो सकता है: एक पृष्ठ जो आपको एक appointment अनुरोध जमा करने देता है, एक API endpoint जो इसे वास्तविक database में संग्रहीत करता है, वास्तविक queue पर एक message, और एक worker जो एक reminder log करता है (या भेजता है)। इसे एक स्वचालित pipeline के ज़रिए एक production-जैसे परिवेश में deploy करें, एक [end-to-end test](https://en.wikipedia.org/wiki/End-to-end_testing) के साथ जो साबित करता है कि पूरी शृंखला काम करती है।

skeleton production कोड है, prototype नहीं। आप इसे रखते हैं और बढ़ाते हैं, सुविधा दर सुविधा, हड्डियों पर मांस जोड़ते हुए। Cockburn नोट करते हैं कि skeleton को हर विवरण में अंतिम architecture उपयोग करने की ज़रूरत नहीं, लेकिन इसे मुख्य architectural घटकों को एक साथ जोड़ना चाहिए; जैसे-जैसे सिस्टम बढ़ता है, architecture और कार्यक्षमता समानांतर में विकसित होते हैं।

प्रतिभागी हैं:

- **पतली end-to-end सुविधा**: जानबूझकर तुच्छ, हर घटक को छूने के लिए चुनी गई।
- **Architectural घटक**: user interface, सर्विसें, datastore, messaging, बाहरी integrations; हर एक अपने सबसे सरल वास्तविक रूप में मौजूद।
- **स्वचालित build और [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/)**: हर commit पर compile, परीक्षण, और deploy करता है।
- **End-to-end स्वीकृति परीक्षण**: deployed सिस्टम के ज़रिए सुविधा चलाता है और कोई भी संबंध टूटने पर विफल होता है।
- **लक्ष्य परिवेश**: production के जितना निकट आप पहुँच सकें, आदर्श रूप से एक flag के पीछे या बिना सार्वजनिक traffic के स्वयं production।

Freeman और Pryce, *Growing Object-Oriented Software, Guided by Tests* में, हर नया सिस्टम इस तरह शुरू करते हैं: पहला स्वीकृति परीक्षण deployed सिस्टम के विरुद्ध चलता है, इसलिए यह तब तक पास नहीं हो सकता जब तक walking skeleton मौजूद न हो। वह परीक्षण पहले लिखना infrastructure प्रश्नों को पहले दिन खुले में लाने को मजबूर करता है।

## संरचना

```mermaid
flowchart LR
    Dev[Commit] --> Pipe[Build, unit test, package]
    Pipe --> Deploy[Deploy to production-like environment]
    Deploy --> E2E[End-to-end test]
    subgraph Skeleton["Walking skeleton: one trivial request"]
        UI[Web page] --> API[API service]
        API --> DB[(Database)]
        API --> Q[[Message queue]]
        Q --> W[Reminder worker]
        W --> SMS[SMS provider sandbox]
    end
    E2E --> UI
    E2E -->|asserts reminder sent| W
```

हर commit pipeline से एक वास्तविक परिवेश में बहता है। end-to-end परीक्षण एक तुच्छ अनुरोध को हर घटक से चलाता है और दूर के छोर को जाँचता है। बाद की सुविधाएँ उसी पथ का पुन: उपयोग करती हैं; skeleton मांस पाता है, लेकिन हड्डियाँ और pipeline जगह पर रहते हैं।

## उदाहरण

यहाँ TypeScript में scheduling skeleton का API पक्ष है। यह एक appointment अनुरोध स्वीकार करता है, इसे PostgreSQL में संग्रहीत करता है, एक reminder message प्रकाशित करता है, और एक health endpoint उजागर करता है जो इसकी वास्तविक निर्भरताओं को जाँचता है। domain तर्क जानबूझकर तुच्छ है; मुद्दा यह है कि हर संबंध वास्तविक है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import pg from "pg";

interface Queue {
  publish(topic: string, message: object): Promise<void>;
  ping(): Promise<boolean>;
}

interface AppointmentRequest {
  clinicId: string;
  patientPhone: string;
  startsAt: string; // ISO 8601
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isAppointmentRequest(body: unknown): body is AppointmentRequest {
  const b = body as Partial<AppointmentRequest> | null;
  return typeof b?.clinicId === "string" && typeof b.patientPhone === "string" && !Number.isNaN(Date.parse(b.startsAt ?? ""));
}

function send(res: ServerResponse, status: number, body: object): void {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

export function startSkeleton(db: pg.Pool, queue: Queue, port: number) {
  const server = createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        const [dbOk, queueOk] = await Promise.all([
          db.query("SELECT 1").then(() => true, () => false),
          queue.ping(),
        ]);
        return send(res, dbOk && queueOk ? 200 : 503, { db: dbOk, queue: queueOk, version: process.env.GIT_SHA ?? "dev" });
      }

      if (req.method === "POST" && req.url === "/appointments") {
        const body = await readJson(req);
        if (!isAppointmentRequest(body)) return send(res, 400, { error: "invalid appointment request" });

        const { rows } = await db.query<{ id: string }>(
          "INSERT INTO appointments (clinic_id, patient_phone, starts_at) VALUES ($1, $2, $3) RETURNING id",
          [body.clinicId, body.patientPhone, body.startsAt],
        );
        const id = rows[0]!.id;
        await queue.publish("appointment-reminders", { appointmentId: id, phone: body.patientPhone, startsAt: body.startsAt });
        return send(res, 201, { id });
      }

      send(res, 404, { error: "not found" });
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "internal error" });
    }
  });
  server.listen(port);
  return server;
}
```

pipeline का अंतिम चरण deployed परिवेश के विरुद्ध एक end-to-end परीक्षण चलाता है। यह पहला परीक्षण है जो टीम लिखती है, और यह सिस्टम के जीवन भर suite में एक [स्मोक टेस्ट](../स्मोक-टेस्ट/) के रूप में रहता है।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.SKELETON_URL ?? "http://localhost:8080";
const SMS_SANDBOX_URL = process.env.SMS_SANDBOX_URL ?? "http://localhost:9090";

async function waitFor<T>(probe: () => Promise<T | undefined>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Condition not met within ${timeoutMs} ms`);
}

test("an appointment request travels all the way to an SMS reminder", async () => {
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(health.status, 200, "deployed service and its dependencies are healthy");

  const phone = `+1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const created = await fetch(`${BASE_URL}/appointments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clinicId: "clinic-001", patientPhone: phone, startsAt: "2027-01-15T09:30:00Z" }),
  });
  assert.equal(created.status, 201);

  const message = await waitFor(async () => {
    const res = await fetch(`${SMS_SANDBOX_URL}/messages?to=${encodeURIComponent(phone)}`);
    const messages = (await res.json()) as { to: string; body: string }[];
    return messages[0];
  }, 30_000);
  assert.match(message.body, /reminder/i);
});
```

पहली बार जब यह परीक्षण वास्तविक परिवेश के विरुद्ध पास होता है, टीम ने साबित कर दिया है कि database संस्करण काम करता है, network नीतियाँ worker को SMS sandbox तक पहुँचने देती हैं, credentials जुड़े हैं, और pipeline deploy करता है। ऊपर की कहानी के संस्करण में इनमें से हर एक project-घातक आश्चर्य था।

## कब उपयोग करें

- आप एक नया सिस्टम, या एक नया प्रमुख घटक, शुरू कर रहे हैं, कई architectural हिस्सों के साथ जिन्हें एक साथ काम करना होगा।
- deployment, परिवेश, या integrations में अन्य टीमें या लंबे lead times शामिल हैं।
- architecture टीम या संगठन के लिए नई है और इसे जल्दी सत्यापन चाहिए।
- आप बाद में retrofit करने के बजाय पहले दिन से continuous delivery चाहते हैं।
- कई developers या टीमें समानांतर में सुविधाएँ बनाएँगी और उन्हें बनाने के लिए एक काम करती, साझा नींव चाहिए।

## कब उपयोग न करें

- आप एक परिपक्व सिस्टम में एक सुविधा जोड़ रहे हैं जिसके पास पहले से एक काम करता pipeline और स्थापित architecture है। skeleton पहले से मौजूद है।
- आप अभी तक नहीं जानते कि क्या बनाना है या मूल technology बिल्कुल काम करती है या नहीं। उस प्रश्न का उत्तर देने के लिए पहले एक [स्पाइक](../स्पाइक/) चलाएँ; एक skeleton मानता है कि आपके पास जोड़ने के लिए एक विश्वसनीय architecture है।
- काम एक फेंकने योग्य प्रयोग या एकबारगी script है जो कभी deploy और बनाए नहीं रखी जाएगी।
- प्रश्न यह है कि users product चाहते हैं या नहीं, न कि सिस्टम काम करता है या नहीं। वह एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) माँगता है, जो एक skeleton से कहीं कम तकनीकी हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| integration और deployment जोखिम पहले दिनों में सामने आते हैं | शुरुआती सप्ताह थोड़ी दृश्यमान सुविधा प्रगति दिखाते हैं |
| शुरुआत से production तक एक स्वचालित पथ मौजूद है | परिवेशों और infrastructure तक जल्दी पहुँच चाहिए |
| हर बाद की सुविधा एक सिद्ध मार्ग से वितरित होती है | पहले टुकड़े की संरचना की नक़ल होती है, इसलिए शुरुआती shortcuts फैलते हैं |
| architecture वास्तविक कोड से सत्यापित होती है, आरेखों से नहीं | end-to-end परीक्षण धीमे हैं और स्थिर करना कठिन हो सकता है |
| समानांतर टीमें एक काम करती आधार रेखा साझा करती हैं | टीमों को skeleton पर रुकने और plumbing को अति-engineer करने के लिए लुभा सकता है |

केंद्रीय तनाव दृश्यमान प्रगति और अदृश्य जोखिम के बीच है। हितधारक सुविधाएँ देखते हैं; skeleton लगभग कोई नहीं देता। लेकिन एक project जिसके पास सुविधाएँ हैं और production तक कोई सिद्ध पथ नहीं, छिपा जोखिम ढो रहा है जो सबसे ख़राब समय पर देय होता है। skeleton उस जोखिम को पहले समाप्त करने के लिए थोड़ी शुरुआती दृश्यमान प्रगति का व्यापार करता है, और जब architecture में एक या दो से अधिक चलते हिस्से हों तो व्यापार लगभग हमेशा फ़ायदेमंद होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सुविधा को तुच्छ रखें।** अगर पहले टुकड़े को वास्तविक व्यावसायिक नियम चाहिए, तो आप एक सुविधा बना रहे हैं, skeleton नहीं। “एक अनुरोध संग्रहीत करें और एक message भेजें” काफ़ी है।
- **इसे वास्तविक बनाएँ।** वास्तविक database engine, वास्तविक queue, वास्तविक identity प्रदाता, वास्तविक deployment लक्ष्य उपयोग करें। mocks पर बना एक skeleton integration के बारे में कुछ साबित नहीं करता।
- **deployment तुरंत स्वचालित करें।** हाथ से deploy किया skeleton आधा skeleton है। pipeline इसका हिस्सा है, आदर्श रूप से [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) प्रथाओं के साथ संरेखित।
- **इसे production कोड मानें।** यह वह template है जिसकी अन्य नक़ल करेंगे। एक architect जो इसे टीम के साथ बनाता है, जैसे [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/) में, जल्दी अच्छी परिपाटियाँ निर्धारित करता है।
- **guardrails जल्दी जोड़ें।** एक या दो पहले [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/) (module सीमाएँ, एक latency budget) जोड़ना सस्ता है जब कोड छोटा है।
- **जानें कि यह अपने पड़ोसियों से कैसे भिन्न है।** एक [स्पाइक](../स्पाइक/) फेंकने योग्य अनुसंधान है। एक [ट्रेसर बुलेट](../ट्रेसर-बुलेट/), *The Pragmatic Programmer* से, भी रखा जाता है और भी end to end है, लेकिन इसका ज़ोर निशाना लगाने पर है: एक काम करता टुकड़ा चलाना यह देखने के लिए कि आप लक्ष्य के कितने निकट हैं और समायोजित करना। walking skeleton का ज़ोर सुविधाओं से पहले हर architectural घटक और deployment पथ को जोड़ने पर है। व्यवहार में, एक walking skeleton अक्सर पहली tracer bullet है।
- **इसे timebox करें।** कुछ दिन से दो सप्ताह सामान्य है। अगर इसमें बहुत अधिक समय लगता है, तो infrastructure आपको कुछ महत्वपूर्ण बता रहा है।

## ज्ञात उपयोग

- एलिस्टेयर कॉकबर्न *Crystal Clear* और Crystal विधियों पर अपने अन्य लेखन में walking skeleton को एक मुख्य रणनीति के रूप में वर्णित करते हैं।
- स्टीव फ़्रीमैन और नैट प्राइस *Growing Object-Oriented Software, Guided by Tests* में अपना कार्य उदाहरण एक walking skeleton और इसके पहले end-to-end परीक्षण से शुरू करके बनाते हैं।
- एक platform के [गोल्डन पाथ](../गोल्डन-पाथ/) templates से नई सर्विसें शुरू करने वाली कई टीमों को प्रभावी रूप से उनके लिए उत्पन्न एक walking skeleton मिलता है: pipeline, health checks, और observability के साथ जुड़ी एक deploy योग्य सर्विस।

## संबंधित पैटर्न

- [ट्रेसर बुलेट](../ट्रेसर-बुलेट/): विकास को चलाने के लिए उपयोग एक रखा गया, end-to-end टुकड़ा; एक walking skeleton अक्सर पहला है।
- [स्पाइक](../स्पाइक/): एक प्रश्न का उत्तर देने के लिए फेंकने योग्य अन्वेषण; जब technology असिद्ध हो तो इसे skeleton से पहले करें।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): बाज़ार माँग का परीक्षण करता है; skeleton तकनीकी व्यवहार्यता का परीक्षण करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): skeleton के हिस्से के रूप में बनाया और उसके बाद हर चीज़ के लिए उपयोग।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): skeleton इसे पहले commit से संभव बनाता है।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): skeleton का end-to-end परीक्षण आमतौर पर सिस्टम का smoke test बनता है।
- [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/): skeleton बनाना एक architect के लिए एक स्वाभाविक हाथों-हाथ कार्य है।
- [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/): skeleton छोटा रहते जोड़ने लायक guardrails।

## संदर्भ और आगे पढ़ने के लिए

- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004। walking skeleton रणनीति का वर्णन करती है।
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। एक walking skeleton से शुरू करने पर अध्याय। <https://growing-object-oriented-software.com/>
- David Thomas और Andrew Hunt, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। tracer bullets का वर्णन करती है। <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010।
- Ward Cunningham और योगदानकर्ता, “Walking Skeleton”, WikiWikiWeb। <https://wiki.c2.com/?WalkingSkeleton>
- Wikipedia, “Alistair Cockburn”। <https://en.wikipedia.org/wiki/Alistair_Cockburn>

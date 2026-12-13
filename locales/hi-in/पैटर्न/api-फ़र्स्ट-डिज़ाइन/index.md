---
title: API-फ़र्स्ट डिज़ाइन
slug: api-फ़र्स्ट-डिज़ाइन
category: api-design
kind: pattern
summary: एक API का machine-पठनीय अनुबंध इसे लागू या उपभोग करने वाला कोड लिखने से पहले डिज़ाइन, समीक्षित, और प्रकाशित करें, और उस अनुबंध को सत्य का स्रोत मानें।
aliases:
  - एपीआई-फ़र्स्ट डिज़ाइन
  - एपीआई-प्रथम डिज़ाइन
  - अनुबंध-प्रथम डिज़ाइन
  - डिज़ाइन-प्रथम एपीआई विकास
  - API-First Design
  - Contract-First Design
  - Design-First API Development
tags:
  - openapi
  - contracts
  - api-governance
  - code-generation
related:
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - api-वर्ज़निंग
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
  - प्रॉब्लम-डिटेल्स
  - पब्लिश्ड-लैंग्वेज
  - ओपन-होस्ट-सर्विस
  - टॉलरेंट-रीडर
  - स्कीमा-फ़ेडरेशन
---
# API-फ़र्स्ट डिज़ाइन

## सारांश

API-First Design API अनुबंध को एक सुविधा का पहला artifact बनाता है, कार्यान्वयन का एक उप-उत्पाद नहीं। आप अनुबंध को [OpenAPI Specification](https://en.wikipedia.org/wiki/OpenAPI_Specification) जैसी एक machine-पठनीय विवरण भाषा में लिखते हैं, इसे उपभोग करने वाले लोगों के साथ समीक्षा करते हैं, इसे साझा दिशानिर्देशों के विरुद्ध lint करते हैं, और केवल तब इससे types, mocks, और दस्तावेज़ीकरण उत्पन्न करते हैं। प्रदाता और उपभोक्ता एक ही दस्तावेज़ के विरुद्ध समानांतर में बनाते हैं, और स्वचालित जाँचें कार्यान्वयन को ईमानदार रखती हैं।

## अन्य नाम

अनुबंध-प्रथम डिज़ाइन (Contract-First Design), डिज़ाइन-प्रथम API विकास (Design-First API Development)। “Contract-first” SOAP और WSDL युग का पुराना शब्द है; “design-first” अक्सर “code-first” से विपरीत दिखाने के लिए उपयोग होता है, जहाँ विवरण टिप्पणी किए server कोड से उत्पन्न होता है।

## उद्देश्य

interface को एक जानबूझकर डिज़ाइन निर्णय बनाएँ जिसे उपभोक्ता किसी कार्यान्वयन के मौजूद होने से पहले देख, चर्चा, और उसके विरुद्ध बना सकें, ताकि API उसे बुलाने वाले लोगों की सेवा करे न कि उत्तर देने वाली सर्विस के internals को प्रतिबिंबित करे।

## समस्या

एक clinic scheduling कंपनी एक नई appointments सर्विस बना रही है। backend टीम सोमवार को coding शुरू करती है। वे डेटाबेस मॉडल करते हैं, handlers लिखते हैं, और annotations जोड़ते हैं ताकि एक framework एक OpenAPI दस्तावेज़ उत्पन्न कर सके। तीन हफ़्ते बाद वे दस्तावेज़ प्रकाशित करते हैं।

अब समस्याएँ सामने आती हैं। mobile टीम को clinic और विशेषता द्वारा खुले slots खोजने थे; API केवल रोगी द्वारा appointments list करता है। तिथियाँ offsets के बिना स्थानीय समय strings के रूप में वापस आती हैं, जिन्हें front end समय क्षेत्रों में एक calendar पर नहीं रख सकता। त्रुटियाँ सादे-पाठ संदेशों और तदर्थ JSON का मिश्रण हैं। field नाम डेटाबेस लीक करते हैं: `appt_dt`, `prov_fk`। partner integrations टीम, जो API की प्रतीक्षा कर रही थी, पाती है कि एक appointment बनाना retry करने के लिए सुरक्षित नहीं।

हर सुधार अब पहले से परखे और आधे-deploy किए कोड में एक breaking बदलाव है। mobile टीम एक हाथ से लिखे mock के विरुद्ध बना रही थी जो वास्तविकता से मेल नहीं खाता, इसलिए उनके काम को भी फिर से काम चाहिए। उत्पन्न दस्तावेज़ सटीक रूप से वर्णन करता है कि सर्विस क्या करती है, लेकिन किसी ने कभी तय नहीं किया कि इसे क्या करना चाहिए।

## संदर्भ और प्रभावी कारक

- **interfaces कार्यान्वयनों से अधिक जीते हैं।** एक बार बाहरी उपभोक्ता एक API पर निर्भर हों, इसका आकार बदलना महँगा है, जबकि इसके पीछे का कोड स्वतंत्र रूप से फिर से लिखा जा सकता है।
- **उपभोक्ता जानते हैं कि उन्हें क्या चाहिए।** API बुलाने वाले लोग इसके use cases को इसे लागू करने वाले लोगों से बेहतर समझते हैं, लेकिन code-first workflows उनसे अंत में सुनते हैं।
- **टीमें समानांतर में काम करना चाहती हैं।** front-end, mobile, और partner टीमों को शुरू करने से पहले एक backend के समाप्त होने की प्रतीक्षा नहीं करनी चाहिए।
- **पैमाने पर संगति मायने रखती है।** 200 APIs वाला एक संगठन चाहता है कि वे एक ही तरह से paginate, version, और त्रुटियाँ रिपोर्ट करें।
- **दस्तावेज़ भटकते हैं।** एक विनिर्देश जिसे कोई चलती सर्विस के विरुद्ध नहीं जाँचता जल्द ही एक ऐसे API का वर्णन करता है जो मौजूद नहीं।
- **डिज़ाइन में समय लगता है।** शुरू में एक अनुबंध की समीक्षा कोड की पहली पंक्ति को देर करती है और छोटे, आंतरिक endpoints के लिए औपचारिकता जैसी महसूस हो सकती है।

## समाधान

सामान्य क्रम उलटें। अनुबंध पहले आता है, एक मानक [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) में (HTTP APIs के लिए OpenAPI, event-driven वालों के लिए AsyncAPI, दूसरों के लिए GraphQL SDL या Protocol Buffers)। बाक़ी सब इससे व्युत्पन्न या इसके विरुद्ध सत्यापित होता है।

एक सामान्य workflow:

1. उपभोक्ता use cases से अनुबंध **डिज़ाइन** करें: संसाधन, operations, अनुरोध और response schemas, त्रुटि प्रारूप, और सुरक्षा आवश्यकताएँ।
2. इसे एक pull request के रूप में **समीक्षा** करें, उपभोक्ताओं को समीक्षकों के रूप में। यहीं नामकरण, pagination, और idempotency पर बहस होती है, जबकि बदलावों की अभी कोई लागत नहीं।
3. इसे संगठन के API दिशानिर्देशों के विरुद्ध स्वचालित रूप से **lint** करें, ताकि शैली नियम एक machine द्वारा लागू हों और समीक्षाएँ अर्थ पर केंद्रित हो सकें।
4. इसे **mock** करें। अनुबंध से उत्पन्न एक mock server उपभोक्ताओं को पहले दिन integrate करने देता है।
5. इससे types, client SDKs, और server stubs **उत्पन्न** करें, ताकि कोई भी पक्ष field नामों को हाथ से copy न करे।
6. **सत्यापित** करें कि कार्यान्वयन अनुरूप है: tests में अनुबंध के विरुद्ध अनुरोधों और responses को सत्यापित करें, और भटकाव पर build विफल करें।
7. इसे बदलाव नियंत्रण के तहत **विकसित** करें: एक diff उपकरण merge होने से पहले breaking बदलावों को flag करता है।

प्रतिभागी हैं:

- **API contract**: machine-पठनीय विवरण, source control में versioned। यह सत्य का एकमात्र स्रोत है।
- **API guidelines**: संगठन के डिज़ाइन नियम (नामकरण, त्रुटियाँ, pagination, versioning), आदर्श रूप से lint नियमों के रूप में encoded।
- **Provider**: API लागू करने वाली टीम, उत्पन्न server types के विरुद्ध बनाती।
- **Consumers**: client टीमें और partners, उत्पन्न clients और mock के विरुद्ध बनाते।
- **Toolchain**: linter, mock server, code generator, breaking-change detector, और contract test runner, सभी अनुबंध द्वारा संचालित।

महत्वपूर्ण बदलाव उतना ही सामाजिक है जितना तकनीकी। अनुबंध वह जगह बन जाता है जहाँ प्रदाता और उपभोक्ता मिलते हैं, और tooling उस मिलन बिंदु को भटकने से रोकता है।

## संरचना

```mermaid
flowchart TD
    UseCases[Consumer use cases] --> Contract[OpenAPI contract in Git]
    Guidelines[API guidelines as lint rules] --> Lint{Lint and review}
    Contract --> Lint
    Lint -->|approved| Mock[Mock server]
    Lint -->|approved| Gen[Generated types and clients]
    Lint -->|approved| Docs[Reference documentation]
    Gen --> Provider[Provider implementation]
    Gen --> Consumer[Consumer applications]
    Mock --> Consumer
    Provider --> Verify{Contract tests in CI}
    Contract --> Verify
```

use cases और दिशानिर्देश अनुबंध को खिलाते हैं। linting और समीक्षा इसे रोकते हैं। एक बार स्वीकृत होने पर, अनुबंध एक mock, उत्पन्न कोड, और दस्तावेज़ीकरण में फैलता है, ताकि उपभोक्ता तुरंत शुरू करें। प्रदाता के कार्यान्वयन को continuous integration में उसी अनुबंध के विरुद्ध जाँचा जाता है, जो loop बंद करता है: दस्तावेज़ ऐसा कुछ दावा नहीं कर सकता जो सर्विस नहीं करती।

## उदाहरण

यहाँ scheduling अनुबंध का एक टुकड़ा है, किसी handler के मौजूद होने से पहले लिखा। यह समय प्रारूप स्थिर करता है, एक idempotency key के साथ निर्माण को retry-सुरक्षित बनाता है, और त्रुटियों के लिए [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/) उपयोग करता है।

```yaml
openapi: 3.1.0
info: { title: Scheduling API, version: 1.0.0 }
paths:
  /appointments:
    post:
      operationId: createAppointment
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewAppointment" }
      responses:
        "201":
          description: Booked
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Appointment" }
        "409":
          description: Slot no longer available
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    NewAppointment:
      type: object
      required: [slotId, patientId]
      properties:
        slotId: { type: string }
        patientId: { type: string }
        reason: { type: string, maxLength: 500 }
    Appointment:
      type: object
      required: [id, slotId, patientId, startsAt, status]
      properties:
        id: { type: string }
        slotId: { type: string }
        patientId: { type: string }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [booked, canceled] }
    Problem:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
```

`npx openapi-typescript scheduling.yaml -o src/generated/scheduling.ts` चलाना अनुबंध को TypeScript types में बदलता है। उपभोक्ता एक छोटा typed client उपयोग करता है, इसलिए एक ग़लत वर्तनी वाला पथ, एक अनुपस्थित header, या एक ग़लत body आकार एक compile त्रुटि है:

```typescript
// booking-client.ts (consumer side)
import createClient from "openapi-fetch";
import type { components, paths } from "./generated/scheduling";

type Appointment = components["schemas"]["Appointment"];

const scheduling = createClient<paths>({ baseUrl: "https://api.clinic.example.com/v1" });

export async function bookSlot(slotId: string, patientId: string): Promise<Appointment | "slot-taken"> {
  const { data, error, response } = await scheduling.POST("/appointments", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { slotId, patientId, reason: "Annual checkup" },
  });

  if (data) return data; // typed as Appointment
  if (response.status === 409) return "slot-taken";
  throw new Error(`Booking failed: ${error?.title ?? response.statusText}`);
}
```

प्रदाता उन्हीं उत्पन्न types के विरुद्ध operation लागू करता है। अगर अनुबंध बदलता है और handler अब मेल नहीं खाता, तो प्रदाता का build टूटता है, production नहीं:

```typescript
// create-appointment.ts (provider side)
import type { components, paths } from "./generated/scheduling";

type CreateOp = paths["/appointments"]["post"];
type NewAppointment = CreateOp["requestBody"]["content"]["application/json"];
type Created = CreateOp["responses"][201]["content"]["application/json"];
type Problem = components["schemas"]["Problem"];

type HandlerResult =
  | { status: 201; body: Created }
  | { status: 409; body: Problem };

interface SlotRepository {
  reserve(slotId: string, patientId: string, idempotencyKey: string):
    Promise<{ ok: true; appointmentId: string; startsAt: Date } | { ok: false }>;
}

export function makeCreateAppointment(slots: SlotRepository) {
  return async (input: NewAppointment, idempotencyKey: string): Promise<HandlerResult> => {
    const result = await slots.reserve(input.slotId, input.patientId, idempotencyKey);
    if (!result.ok) {
      return {
        status: 409,
        body: { type: "https://api.clinic.example.com/problems/slot-taken", title: "Slot no longer available", status: 409 },
      };
    }
    return {
      status: 201,
      body: {
        id: result.appointmentId,
        slotId: input.slotId,
        patientId: input.patientId,
        startsAt: result.startsAt.toISOString(), // the contract demands RFC 3339, so convert explicitly
        status: "booked",
      },
    };
  };
}
```

जब प्रदाता अभी repository लिख रहा है, mobile टीम अपने app को उसी file से उत्पन्न एक mock server (उदाहरण के लिए Prism, `prism mock scheduling.yaml` के रूप में चलाया) पर इंगित करती है, जो उदाहरण responses लौटाता है और schema का उल्लंघन करने वाले अनुरोधों को अस्वीकार करता है। CI में, Spectral जैसा एक linter कंपनी के नियमों (operation IDs मौजूद, kebab-case पथ, हर 4xx के लिए Problem Details) के विरुद्ध अनुबंध जाँचता है, और एक contract test प्रदाता को वास्तविक अनुरोध भेजता है और हर response को दस्तावेज़ के विरुद्ध सत्यापित करता है।

## कब उपयोग करें

- API के कार्यान्वयन टीम के बाहर उपभोक्ता होंगे: दूसरी टीमें, mobile apps, partners, या जनता।
- कई टीमों को समानांतर में बनाना है, और एक समाप्त backend की प्रतीक्षा काम को क्रमबद्ध कर देगी।
- आपका संगठन कई APIs प्रकाशित करता है और सुसंगत नामकरण, त्रुटियाँ, pagination, और सुरक्षा चाहता है।
- आप एक परिभाषा से कई भाषाओं में उत्पन्न clients और SDKs चाहते हैं।
- API अपने आप में एक product है, जहाँ इसका डिज़ाइन उसका हिस्सा है जिसे ग्राहक आँकते हैं।
- आप एक सिस्टम को बदल या बाँट रहे हैं और migration शुरू होने से पहले नए interface पर सहमति चाहते हैं, जैसा एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) में।

## कब उपयोग न करें

- एक निजी endpoint जिसे केवल उसी टीम का अपना front end उपयोग करता है, एक साथ deploy किया, जहाँ उत्पन्न दस्तावेज़ीकरण के साथ एक code-first workflow तेज़ और पर्याप्त अच्छा है।
- फेंकने योग्य prototypes जिनका उद्देश्य यह खोजना है कि API क्या होना चाहिए। prototype के आपको कुछ सिखाने के बाद अनुबंध डिज़ाइन करें।
- जब कोई अनुबंध जाँचें अनुरक्षित नहीं करेगा। अनुरूपता परीक्षण के बिना एक design-first दस्तावेज़ महीनों में कल्पना बन जाता है, जो कोई दस्तावेज़ न होने से बदतर है।
- जब आपका stack पहले से अंत से अंत तक पूर्ण type सुरक्षा के साथ कोड को अनुबंध बनाता है (उदाहरण के लिए client और server के बीच साझा types उपयोग करता एक TypeScript monorepo), और कोई बाहरी उपभोक्ता मौजूद नहीं।
- उपभोक्ताओं से बात करने के विकल्प के रूप में। अलग-थलग डिज़ाइन किया एक सुंदर linted अनुबंध code-first ग़लती को एक क़दम पहले दोहराता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता API को बदलने में महँगा होने से पहले आकार देते हैं | धीमी शुरुआत: डिज़ाइन और समीक्षा coding से पहले होती है |
| front-end, partner, और backend काम समानांतर में आगे बढ़ते हैं | विवरण भाषाएँ शब्दबहुल हैं और सीखने में समय लगता है |
| साझा lint नियमों के ज़रिए टीमों में सुसंगत APIs | generators गुणवत्ता में भिन्न हैं और अटपटा कोड उत्पन्न कर सकते हैं |
| types, mocks, SDKs, और docs एक स्रोत से आते हैं | अनुबंध और कोड के बीच भटकाव रोकने के लिए CI में tooling चाहिए |
| breaking बदलाव merge से पहले एक diff में दृश्य हैं | सरल आंतरिक endpoints के लिए बड़े शुरुआती डिज़ाइन में फिसल सकता है |
| अनुबंध सुरक्षा और शासन के लिए एक समीक्षा योग्य artifact है | कुछ व्यवहार (क्रम, दर सीमाएँ, संगति) एक schema में व्यक्त करना कठिन है |

केंद्रीय तनाव जल्दी तय करने और देर से सीखने के बीच है। API-first आपसे कुछ भी बनाने से पहले एक interface के लिए प्रतिबद्ध होने को कहता है, जो ठीक वही समय है जब उपभोक्ता अभी भी इसे सस्ते में प्रभावित कर सकते हैं। यह वह समय भी है जब आप कार्यान्वयन की बाधाओं के बारे में सबसे कम जानते हैं। जो टीमें यह अच्छी तरह करती हैं वे पहले अनुबंध को छोटा रखती हैं, शुरुआती operations को प्रायोगिक चिह्नित करती हैं, और जल्दी वास्तविक feedback पाने के लिए mock उपयोग करती हैं। जो टीमें इसे बुरी तरह करती हैं वे महीनों की डिज़ाइन बैठकें करती हैं और एक ऐसे API के लिए एक पूर्ण विनिर्देश उत्पन्न करती हैं जिसे किसी ने नहीं आज़माया। अनुबंध को सत्य का स्रोत रखें, लेकिन पहले बाहरी उपभोक्ता के इस पर निर्भर होने तक इसे जल्दी बदलने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **design-first बनाम code-first एक स्पेक्ट्रम है।** कुछ टीमें अनुबंध हाथ से लिखती हैं; दूसरी पहले टिप्पणी किया कोड लिखती हैं लेकिन कोई handler तर्क merge करने से पहले उत्पन्न अनुबंध की समीक्षा करती हैं। मायने यह रखता है कि अनुबंध ship होने से पहले समीक्षित हो, और एक artifact आधिकारिक हो।
- **अपने दिशानिर्देश encode करें।** Zalando के RESTful API Guidelines या Microsoft REST API Guidelines जैसी प्रकाशित मार्गदर्शिकाएँ अच्छे आरंभिक बिंदु हैं। नियमों को lint जाँचों में बदलें, वरना उनका पालन नहीं होगा।
- **breaking बदलावों का यांत्रिक रूप से पता लगाएँ।** हर pull request में अनुबंध का diff करें। एक field हटाना, सत्यापन सख़्त करना, या एक आवश्यक parameter जोड़ना विफल होना चाहिए जब तक बदलाव एक नए संस्करण ([API वर्ज़निंग](../api-वर्ज़निंग/) देखें) और एक deprecation योजना के साथ न जोड़ा जाए।
- **दोनों दिशाओं में अनुरूपता परखें।** प्रदाता के वास्तविक responses को अनुबंध के विरुद्ध सत्यापित करें, और उपभोक्ताओं के अनुरोधों को भी। संगतता के उपभोक्ता दृष्टिकोण के लिए, [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) जोड़ें, जो दर्ज करते हैं कि हर उपभोक्ता वास्तव में क्या उपयोग करता है।
- **याद रखें कि clients उदारता से पढ़ेंगे।** उपभोक्ताओं को [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) बनने के लिए प्रोत्साहित करें, अज्ञात fields अनदेखा करते हुए, ताकि योगात्मक बदलाव non-breaking रहें।
- **उदाहरण शामिल करें।** अनुबंध में उदाहरण mock server और दस्तावेज़ीकरण को खिलाते हैं, और वे अक्सर API संदर्भ का सबसे अधिक पढ़ा जाने वाला हिस्सा हैं।
- **शैली के लिए सही भाषा उपयोग करें।** OpenAPI HTTP पर [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/) में फिट होता है; AsyncAPI message channels का वर्णन करता है; GraphQL SDL [स्कीमा फ़ेडरेशन](../स्कीमा-फ़ेडरेशन/) के लिए वही भूमिका निभाता है, जहाँ subgraph schemas resolvers लिखे जाने से पहले समीक्षित होते हैं।

## ज्ञात उपयोग

- ज़ालैंडो अपने RESTful API Guidelines प्रकाशित करता है, जो एक API-first सिद्धांत बताते हैं और APIs को OpenAPI में परिभाषित और कार्यान्वयन से पहले समीक्षित होने की माँग करते हैं।
- ओपनएपीआई इनिशिएटिव, एक Linux Foundation project, OpenAPI Specification अनुरक्षित करता है, HTTP APIs के लिए सबसे व्यापक रूप से उपयोग किया अनुबंध प्रारूप।
- गूगल की API Design Guide और API Improvement Proposals (AIPs) APIs को पहले Protocol Buffers में परिभाषित करते हैं और उनसे clients और दस्तावेज़ीकरण उत्पन्न करते हैं।
- इस प्रथा के आसपास बनी टूलिंग में स्टॉपलाइट स्पेक्ट्रल (लिंटिंग), प्रिज़्म (मॉकिंग), ओपनएपीआई-टाइपस्क्रिप्ट और ओपनएपीआई जनरेटर (कोड जनरेशन), और स्वैगर यूआई और रीडॉक (दस्तावेज़ीकरण) शामिल हैं।

## संबंधित पैटर्न

- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): API-first प्रदाता के अनुबंध को आगे रखता है; consumer-driven contracts दर्ज करते हैं कि हर उपभोक्ता किस पर निर्भर है। वे एक-दूसरे के पूरक हैं।
- [API वर्ज़निंग](../api-वर्ज़निंग/): अनुबंध diffs द्वारा प्रकट breaking बदलावों को कैसे ship करें।
- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/): अनुबंध द्वारा वर्णित संसाधनों और methods के लिए एक डिज़ाइन शैली।
- [प्रॉब्लम डिटेल्स](../प्रॉब्लम-डिटेल्स/): शुरू से अनुबंध में स्थिर करने लायक एक मानक त्रुटि प्रारूप।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): contexts के बीच एक दस्तावेज़ित साझा भाषा का domain-driven design पैटर्न; एक API अनुबंध इसका एक ठोस रूप है।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): एक सर्विस जो सभी उपभोक्ताओं को एक सुपरिभाषित protocol देती है, जिसे बनाने का API-first एक अनुशासित तरीक़ा है।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ता जो उसे अनदेखा करते हैं जिसकी उन्हें ज़रूरत नहीं, योगात्मक अनुबंध बदलावों को सुरक्षित रखते हुए।
- [स्कीमा फ़ेडरेशन](../स्कीमा-फ़ेडरेशन/): एक graph में रचे GraphQL subgraph schemas पर design-first सोच लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- OpenAPI Initiative, *OpenAPI Specification*, संस्करण 3.1.0, 2021। <https://spec.openapis.org/oas/v3.1.0>
- Zalando SE, *Zalando RESTful API and Event Guidelines*। <https://opensource.zalando.com/restful-api-guidelines/>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019। <https://www.manning.com/books/the-design-of-web-apis>
- James Higginbotham, *Principles of Web API Design: Delivering Value with APIs and Microservices*, Addison-Wesley, 2021। <https://www.informit.com/store/principles-of-web-api-design-delivering-value-with-9780137355631>
- Google, *API Design Guide*, Google Cloud दस्तावेज़ीकरण। <https://cloud.google.com/apis/design>
- Microsoft, *Microsoft REST API Guidelines*, GitHub। <https://github.com/microsoft/api-guidelines>
- Microsoft, “Web API design best practices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Ian Robinson, “Consumer-Driven Contracts: A Service Evolution Pattern”, martinfowler.com, 2006। <https://martinfowler.com/articles/consumerDrivenContracts.html>
- SmartBear, “Understanding the API-First Approach to Building Products”, Swagger blog। <https://swagger.io/blog/understanding-the-api-first-approach-to-building-products/>
- Stoplight, Spectral, एक open-source API linter। <https://github.com/stoplightio/spectral>

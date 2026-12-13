---
title: जेनेरिक सबडोमेन
slug: जेनेरिक-सबडोमेन
category: domain-driven-design
kind: pattern
summary: अपने व्यवसाय के उन हिस्सों की पहचान करें जिनकी आपकी स्थिति वाली हर कंपनी को ज़रूरत है लेकिन जिन पर कोई प्रतिस्पर्धा नहीं करता, और उन्हें सावधानी से मॉडल करने के बजाय ख़रीदें, अपनाएँ, या न्यूनतम रूप से बनाएँ।
aliases:
  - सामान्य उपडोमेन
  - जेनेरिक सबडोमेन
  - सामान्य डोमेन
  - Generic Subdomain
  - Generic Domain
tags:
  - strategic-design
  - distillation
  - build-versus-buy
  - domain-modeling
related:
  - कोर-डोमेन
  - सपोर्टिंग-सबडोमेन
  - बाउंडेड-कॉन्टेक्स्ट
  - एंटी-करप्शन-लेयर
  - कॉन्टेक्स्ट-मैप
  - कन्फ़ॉर्मिस्ट
  - सबडोमेन-के-अनुसार-विभाजन
  - अडैप्टर
---
# जेनेरिक सबडोमेन

## सारांश

एक generic subdomain व्यावसायिक समस्या का एक हिस्सा है जो वास्तविक और आवश्यक है लेकिन आपके लिए विशेष नहीं: प्रमाणीकरण, invoicing, email डिलीवरी, time zones, कर गणना, accounting ledgers। हर गंभीर कंपनी को एक चाहिए, और एक अच्छा समाधान पहले से मौजूद है। पैटर्न कहता है कि इन क्षेत्रों को स्पष्ट रूप से पहचानें, उन्हें अपने core मॉडल से बाहर रखें, और उन्हें जितना सस्ता हो सके प्राप्त करें, आमतौर पर एक मौजूदा समाधान ख़रीदकर या अपनाकर, ताकि आपके सर्वश्रेष्ठ लोग अपना समय [कोर डोमेन](../कोर-डोमेन/) पर लगा सकें।

## अन्य नाम

सामान्य डोमेन (Generic Domain)। Eric Evans *Domain-Driven Design* में एक distillation पैटर्न के नाम के रूप में बहुवचन में “Generic Subdomains” लिखते हैं। बाद के लेखक कभी-कभी इसे “generic domain” या बस “commodity” क्षमता तक छोटा करते हैं।

## उद्देश्य

एक सिस्टम के सुसंगत, आवश्यक, लेकिन अभिन्नताकारी हिस्सों को core से अलग करें, ताकि वे डिज़ाइन ध्यान का उपभोग करना बंद करें और तैयार उत्पादों, open-source libraries, प्रकाशित मॉडलों, या एक पतले in-house कार्यान्वयन से संतुष्ट हो सकें।

## समस्या

एक startup की कल्पना करें जो घरेलू-देखभाल नर्सों को निर्धारित करता है। इसकी प्रतिस्पर्धी बढ़त एक matching engine है जो कौशल, देखभाल की निरंतरता, यात्रा समय, और श्रम नियमों के अनुसार नर्सों को मरीज़ों से जोड़ता है। यही वह जगह है जहाँ यह जीतता या हारता है।

अठारह महीनों में, codebase एक अलग कहानी बताता है। टीम ने अपना login और password reset प्रवाह लिखा है, एक घरेलू बहु-कारक योजना के साथ। इसमें retry तर्क के साथ एक कस्टम SMS gateway wrapper, PDFs को स्वरूपित करने वाला एक हाथ से बना invoice जनरेटर, और एक in-house बिक्री-कर calculator है जिसे कोई तब अपडेट करता है जब कोई ग्राहक शिकायत करता है। इनमें से हर एक “यह बस कुछ घंटों का काम है” के रूप में शुरू हुआ। हर एक में अब bugs, on-call pages, और एक backlog है। सबसे अनुभवी engineer अपना आधा सप्ताह invoice जनरेटर पर बिताती है क्योंकि उसने इसे लिखा और कोई और इसके rounding नियम नहीं समझता।

इस बीच matching engine, कंपनी के अस्तित्व का कारण, दूसरे कामों के बीच एक junior developer द्वारा बनाए रखा जाता है। किसी एक दिन किसी ने बुरा निर्णय नहीं लिया। टीम ने बस कभी उस चीज़ के बीच रेखा नहीं खींची जो व्यवसाय को विशिष्ट बनाती है और जो हर व्यवसाय को करना होता है।

## संदर्भ और प्रभावी कारक

- **ध्यान सबसे दुर्लभ संसाधन है।** गहरी [domain modeling](https://en.wikipedia.org/wiki/Domain-driven_design) महँगी है। आप इसे कुछ जगहों पर वहन कर सकते हैं, हर जगह नहीं।
- **commodity समस्याएँ अभी भी कठिन हैं।** प्रमाणीकरण, कर, और calendaring किनारे के मामलों से भरे हैं। “Generic” का मतलब “भिन्नताकारी नहीं” है, “आसान” नहीं।
- **अच्छे समाधान मौजूद हैं।** vendors और open-source projects ने पहले से वर्षों के किनारे के मामले समाहित कर लिए हैं जिन्हें आप एक-एक घटना करके फिर से खोजेंगे।
- **बाहरी समाधान अपना मॉडल लाते हैं।** एक billing उत्पाद का “ग्राहक” और “सदस्यता” का अपना विचार है। इसे अपनाने का मतलब उस मॉडल के साथ रहना या उसका अनुवाद करना है।
- **vendor निर्भरता एक लागत है।** मूल्य बदलाव, outages, और deprecations अब आपकी समस्या भी हैं।
- **वर्गीकरण समय के साथ बदलता है।** एक क्षमता जो आज generic है कल रणनीतिक बन सकती है, और इसका उल्टा।

## समाधान

अपने व्यवसाय के subdomains की पहचान करें और हर एक को वर्गीकृत करें। एक generic subdomain वह है जो मायने रखने के लिए पर्याप्त जटिल, व्यवसाय के संचालन के लिए आवश्यक, और सार में वैसा ही है जैसा दूसरी कंपनियों को चाहिए। एक बार आपने इसे नाम दिया, तो इसे core से अलग तरह से मानें:

1. **इसे प्राप्त करने का सबसे सस्ता पर्याप्त तरीक़ा चुनें।** Evans चार विकल्पों पर चर्चा करते हैं: एक तैयार समाधान, एक प्रकाशित डिज़ाइन या मॉडल (ISO 4217 मुद्रा कोड या एक accounting पैटर्न जैसा एक मानक), एक outsourced कार्यान्वयन, और एक in-house कार्यान्वयन। केवल तब in-house बनाएँ जब दूसरे वास्तव में विफल हों।
2. **इसे अपने [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) में रखें।** इसकी अवधारणाओं को अपने core मॉडल से बाहर रखें। core को “मरीज़ के अभिभावक को सूचित करें” के बारे में बात करनी चाहिए, SMS segment लंबाइयों के बारे में नहीं।
3. **जान-बूझकर एकीकृत करें।** अपने [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) में संबंध तय करें। एक बड़े vendor के साथ, आप आमतौर पर downstream हैं। या तो एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) के रूप में इसका मॉडल अपनाएँ या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) से अपने core की रक्षा करें।
4. **इसे तदनुसार staff करें।** अपने सबसे मज़बूत domain modelers को इस पर न लगाएँ। सक्षम, व्यावहारिक engineering पर्याप्त है।

प्रतिभागी हैं:

- **Core domain**: भिन्नताकारी क्षमता जो generic वाली का उपभोग करती है।
- **Generic subdomain**: commodity क्षमता, अक्सर एक उत्पाद या library द्वारा साकार।
- **Port**: core के स्वामित्व वाला एक interface, core की भाषा में व्यक्त।
- **Adapter या anti-corruption layer**: कोड जो port को बाहरी समाधान के मॉडल पर map करता है।

## संरचना

```mermaid
flowchart LR
    subgraph Core["Core domain: nurse matching"]
        M[Matching service]
        P[[PatientNotifier port]]
    end
    subgraph Generic["Generic subdomains"]
        A[Identity provider]
        S[Messaging vendor]
        T[Tax service]
    end
    M --> P
    P -. implemented by .-> AD[Notifier adapter]
    AD --> S
    M -->|token check| A
    M -->|invoice tax lines| T
```

matching सर्विस एक छोटे port की स्वामी है जो core की भाषा बोलता है। एक adapter messaging vendor को बुलाकर और परिणामों का वापस अनुवाद करके port लागू करता है। identity provider और कर सर्विस समान रूप से पतली सीमाओं के ज़रिए पहुँचे जाते हैं। core में कुछ भी vendor types import नहीं करता, इसलिए matching तर्क को छुए बिना एक vendor बदला जा सकता है।

## उदाहरण

nurse-scheduling कंपनी तय करती है कि मरीज़ सूचनाएँ generic हैं। यह अपना gateway बनाए रखने के बजाय एक messaging सर्विस ख़रीदती है। core अपने शब्दों में परिभाषित करता है कि उसे क्या चाहिए।

```typescript
// Core domain: the port, in the language of care coordination.
export type NotificationOutcome =
  | { kind: "delivered"; reference: string }
  | { kind: "rejected"; reason: "invalid-recipient" | "opted-out" }
  | { kind: "deferred"; retryAfterMs: number };

export interface VisitReminder {
  visitId: string;
  recipientPhone: string; // E.164, for example +14155550123
  patientFirstName: string;
  nurseName: string;
  startsAt: Date;
  timeZone: string;       // IANA zone, for example America/Chicago
}

export interface PatientNotifier {
  remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome>;
}
```

adapter एकमात्र जगह है जो vendor के बारे में जानती है। इसके types और status codes यहीं रहते हैं।

```typescript
// Generic subdomain boundary: translation to a vendor's model.
interface VendorSendResponse {
  sid: string;
  status: "queued" | "failed";
  errorCode?: number;
}

interface VendorMessagingClient {
  send(params: { to: string; from: string; body: string }): Promise<VendorSendResponse>;
}

class VendorRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("vendor rate limit");
  }
}

// Vendor-specific codes we care about; everything else is a hard failure.
const INVALID_NUMBER = 21211;
const RECIPIENT_UNSUBSCRIBED = 21610;

export class VendorPatientNotifier implements PatientNotifier {
  constructor(
    private readonly client: VendorMessagingClient,
    private readonly senderNumber: string,
  ) {}

  async remindOfVisit(reminder: VisitReminder): Promise<NotificationOutcome> {
    const when = new Intl.DateTimeFormat("en-US", {
      timeZone: reminder.timeZone,
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
    }).format(reminder.startsAt);

    const body =
      `Hi ${reminder.patientFirstName}, ${reminder.nurseName} will visit you ${when}. ` +
      "Reply C to confirm.";

    try {
      const response = await this.client.send({
        to: reminder.recipientPhone,
        from: this.senderNumber,
        body,
      });
      if (response.status === "queued") return { kind: "delivered", reference: response.sid };
      if (response.errorCode === INVALID_NUMBER) return { kind: "rejected", reason: "invalid-recipient" };
      if (response.errorCode === RECIPIENT_UNSUBSCRIBED) return { kind: "rejected", reason: "opted-out" };
      throw new Error(`Messaging vendor failed with code ${response.errorCode ?? "unknown"}`);
    } catch (error) {
      if (error instanceof VendorRateLimitError) {
        return { kind: "deferred", retryAfterMs: error.retryAfterSeconds * 1_000 };
      }
      throw error;
    }
  }
}
```

core port का उपयोग करता है और अपने निर्णयों पर केंद्रित रहता है, जैसे जब एक अभिभावक ने opt out किया हो तो क्या करना है।

```typescript
interface ScheduledVisit {
  id: string;
  patient: { firstName: string; contactPhone: string; timeZone: string };
  nurse: { displayName: string };
  startsAt: Date;
}

interface CareTeamAlerts {
  flagUnreachablePatient(visitId: string, reason: string): Promise<void>;
}

export class VisitReminderService {
  constructor(
    private readonly notifier: PatientNotifier,
    private readonly alerts: CareTeamAlerts,
  ) {}

  async sendReminder(visit: ScheduledVisit): Promise<void> {
    const outcome = await this.notifier.remindOfVisit({
      visitId: visit.id,
      recipientPhone: visit.patient.contactPhone,
      patientFirstName: visit.patient.firstName,
      nurseName: visit.nurse.displayName,
      startsAt: visit.startsAt,
      timeZone: visit.patient.timeZone,
    });

    switch (outcome.kind) {
      case "delivered":
        return;
      case "rejected":
        // A care decision, not a messaging one: a human calls the patient.
        await this.alerts.flagUnreachablePatient(visit.id, outcome.reason);
        return;
      case "deferred":
        throw new Error(`Reminder for ${visit.id} deferred by ${outcome.retryAfterMs} ms`);
    }
  }
}
```

देखें क्या नहीं बनाया गया: SMS के लिए कोई संदेश कतार नहीं, कोई carrier routing नहीं, कोई डिलीवरी रसीद डेटाबेस नहीं। वे vendor की समस्याएँ हैं। कंपनी ने लगभग 60 पंक्तियों का अनुवाद लिखा, और दिलचस्प नियम (अप्राप्य मरीज़ों को एक मनुष्य तक escalate करें) core में रहता है जहाँ यह होना चाहिए।

## कब उपयोग करें

- क्षमता आवश्यक है लेकिन ग्राहक कभी इसके कारण आपको नहीं चुनेंगे: login, password reset, payroll, invoicing, email, PDF rendering, पता सत्यापन।
- एक परिपक्व उत्पाद, library, या प्रकाशित मानक पहले से आपके पैमाने के लिए इसे पर्याप्त अच्छी तरह हल करता है।
- आपकी टीम एक ऐसी क्षमता पर वरिष्ठ डिज़ाइन समय बिता रही है जिसका आपके प्रतिस्पर्धी लाभ से कोई लेना-देना नहीं।
- आप एक सिस्टम विघटित कर रहे हैं और आपको तय करना है कि कहाँ निवेश करना है; subdomains को वर्गीकृत करना [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) का पहला कदम है।
- नियम या मानक (कर नियम, accounting, cryptography) एक घरेलू समाधान को जोखिम भरा बनाते हैं।

## कब उपयोग न करें

- “generic” क्षमता वास्तव में वह है जिससे आप प्रतिस्पर्धा करते हैं। एक भुगतान कंपनी के लिए, भुगतान प्रसंस्करण core है। एक कर-software कंपनी के लिए, कर गणना core है।
- कोई पर्याप्त समाधान मौजूद नहीं, या हर उपलब्ध एक आपके core मॉडल को इतनी बुरी तरह मोड़ता है कि अनुवाद की लागत बनाने से अधिक है। तब यह संभवतः एक [सपोर्टिंग सबडोमेन](../सपोर्टिंग-सबडोमेन/) है, और आप इसे सरलता से बनाते हैं।
- क्षमता तुच्छ है (एक तिथि को स्वरूपित करना, एक पाँच-पंक्ति सत्यापन)। इसके लिए एक vendor या एक अलग संदर्भ लाना जितना हटाता है उससे अधिक ओवरहेड जोड़ता है।
- आप यह जानने के लिए prototype बना रहे हैं कि क्या व्यवसाय काम करता भी है। सबसे तेज़ रास्ता लें, और एक बार जब आप जान लें कि core क्या है तब वर्गीकृत करें।
- डेटा निवास, सुरक्षा, या अनुबंधीय नियम एक बाहरी provider का उपयोग वर्जित करते हैं और आप उन्हें self-hosted open source से संतुष्ट नहीं कर सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आपके सर्वश्रेष्ठ लोगों को core domain के लिए मुक्त करता है | आप किसी और का मॉडल और उसकी विचित्रताएँ अपनाते हैं |
| एक vendor या समुदाय से वर्षों के किनारे के मामले और सुधार विरासत में पाता है | vendor lock-in, मूल्य बदलाव, और deprecations आपका जोखिम बनते हैं |
| आमतौर पर बनाने से तेज़ डिलीवरी | एकीकरण और अनुवाद कोड अभी भी लिखा और परखा जाना है |
| स्पष्ट सीमा commodity अवधारणाओं को core मॉडल से बाहर रखती है | अनुकूलन सीमित है, और अनुकूलन का दबाव रेंग सकता है |
| अक्सर एक घरेलू version से अधिक सुरक्षित और अनुपालक | provider पर एक outage अब आपके लिए एक outage है |

केंद्रीय तनाव नियंत्रण और फ़ोकस के बीच है। बनाना आपको एक ऐसी क्षमता पर पूर्ण नियंत्रण देता है जो आपको भिन्न नहीं बनाती, उस ध्यान की क़ीमत पर जो आप उस चीज़ पर लगा सकते थे जो बनाती है। ख़रीदना आपको नियंत्रण की क़ीमत पर फ़ोकस देता है। पैटर्न इसे फ़ोकस के पक्ष में हल करता है, और बच निकलने का रास्ता सीमा है: क्योंकि core अपनी भाषा में एक port से बात करता है, आप core को फिर से लिखे बिना provider बदल सकते हैं, या क्षमता को in-house भी ला सकते हैं। उस सीमा को ईमानदार रखें और lock-in जोखिम प्रबंधनीय रहता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **व्यवसाय के साथ वर्गीकृत करें, अकेले नहीं।** पूछें “क्या एक ग्राहक इसके कारण हमें एक प्रतिस्पर्धी पर चुनेगा?” product और व्यावसायिक लोग इसका उत्तर engineers से बेहतर देते हैं। core domain charts, जो व्यावसायिक भिन्नता को मॉडल जटिलता के विरुद्ध plot करते हैं, एक उपयोगी workshop उपकरण हैं।
- **Generic महत्वहीन के समान नहीं।** एक identity provider outage आपका पूरा व्यवसाय रोक देता है। generic समाधान उसी सावधानी से चुनें जो आप किसी भी महत्वपूर्ण निर्भरता को देते हैं, और जहाँ उचित हो दूरस्थ कॉलों को [टाइमआउट](../टाइमआउट/) और [रीट्राई](../रीट्राई/) में लपेटें।
- **अनुकूलन रेंगने का विरोध करें।** एक तैयार समाधान का मूल्य आपके जोड़े हर fork और plugin के साथ गिरता है। अगर आप अनुकूलित करते रहते हैं, तो आप भेष में एक supporting या यहाँ तक कि core subdomain देख रहे हो सकते हैं।
- **किनारे पर अनुवाद करें।** vendor पहचानकर्ता, त्रुटि कोड, और enums को adapter के अंदर रखें। एक छोटी सतह के लिए एक [अडैप्टर](../अडैप्टर/) पर्याप्त है; एक पूर्ण anti-corruption layer तब फल देती है जब vendor मॉडल बड़ा या भ्रमित करने वाला हो।
- **port को परखें, vendor को नहीं।** vendor के sandbox के विरुद्ध adapter के लिए contract tests लिखें, और core tests में port का एक नक़ली कार्यान्वयन उपयोग करें।
- **वर्गीकरण पर फिर से विचार करें।** रणनीति बदलने पर इसकी समीक्षा करें। एक generic subdomain core बन सकता है (एक खुदरा विक्रेता जो अपनी logistics को एक उत्पाद में बदलता है), और एक पूर्व core बाज़ार द्वारा commodity बनाए जाने पर generic बन सकता है।

## ज्ञात उपयोग

- पहचान: Keycloak, Auth0, Okta, और Microsoft Entra ID जैसे उत्पाद टीमों को प्रमाणीकरण और single sign-on को generic मानने देते हैं।
- भुगतान: Stripe, Adyen, और समान processors अधिकांश व्यापारियों को card प्रसंस्करण को generic मानने देते हैं।
- संदेश: लेनदेन संबंधी email और SMS सर्विसें (उदाहरण के लिए Amazon SES, SendGrid, Twilio) डिलीवरी, bounce संभालना, और carrier नियम कवर करती हैं।
- लेखांकन और ERP: कई कंपनियाँ स्वयं ledgers मॉडल करने के बजाय packaged [commercial off-the-shelf](https://en.wikipedia.org/wiki/Commercial_off-the-shelf) accounting सिस्टम अपनाती हैं।
- समय क्षेत्र और calendars: IANA time zone डेटाबेस एक प्रकाशित मॉडल है जिसे लगभग हर सिस्टम फिर से गढ़ने के बजाय अपनाता है।

## संबंधित पैटर्न

- [कोर डोमेन](../कोर-डोमेन/): भिन्नताकारी हिस्सा जिससे generic subdomains को उसकी रक्षा के लिए अलग किया जाता है।
- [सपोर्टिंग सबडोमेन](../सपोर्टिंग-सबडोमेन/): आपके व्यवसाय के लिए विशिष्ट लेकिन भिन्नताकारी नहीं; आप इसे सरलता से बनाते हैं, क्योंकि कोई इसे नहीं बेचता।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जो एक generic subdomain के मॉडल को core में रिसने से रोकती है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): अनुवाद परत जो core को एक vendor के मॉडल से बचाती है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): सस्ता विकल्प जब vendor का मॉडल जैसा है वैसा स्वीकार्य हो।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ आप core और हर generic subdomain के बीच संबंध दर्ज करते हैं।
- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): सर्विसों को आकार देने के लिए subdomain वर्गीकरण का उपयोग करता है।
- [अडैप्टर](../अडैप्टर/): object-स्तरीय तंत्र जो एक vendor API के ऊपर एक core port लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 15, “Distillation”। पैटर्न का स्रोत। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 2, “Domains, Subdomains, and Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021, अध्याय 1, “Analyzing Business Domains”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, “Core Domain Charts”, GitHub। <https://github.com/ddd-crew/core-domain-charts>
- Martin Fowler, “DomainDrivenDesign”, martinfowler.com, 2020। <https://martinfowler.com/bliki/DomainDrivenDesign.html>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>

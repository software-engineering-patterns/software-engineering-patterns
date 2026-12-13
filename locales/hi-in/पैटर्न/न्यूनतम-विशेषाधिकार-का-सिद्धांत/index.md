---
title: न्यूनतम विशेषाधिकार का सिद्धांत
slug: न्यूनतम-विशेषाधिकार-का-सिद्धांत
category: security
kind: pattern
summary: हर उपयोगकर्ता, प्रक्रिया, और घटक को केवल वे अनुमतियाँ दें जो उसे अपने वर्तमान काम के लिए चाहिए, और केवल उतने समय के लिए जितनी उसे ज़रूरत है।
aliases:
  - न्यूनतम विशेषाधिकार का सिद्धांत
  - लीस्ट प्रिविलेज
  - न्यूनतम अधिकार का सिद्धांत
  - Principle of Least Privilege
  - Least Privilege
  - Principle of Least Authority
  - Principle of Minimal Privilege
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - डिफ़ेंस-इन-डेप्थ
  - विशेषाधिकार-का-पृथक्करण
  - प्रिविलेज-सेपरेशन
  - कैपेबिलिटी-आधारित-सुरक्षा
  - रोल-आधारित-एक्सेस-कंट्रोल
  - सीक्रेट-मैनेजमेंट
  - न्यूनतम-साझा-तंत्र
  - सैंडबॉक्स
---
# न्यूनतम विशेषाधिकार का सिद्धांत

## सारांश

न्यूनतम विशेषाधिकार का सिद्धांत कहता है कि हर program और हर उपयोगकर्ता को हाथ में काम पूरा करने के लिए आवश्यक विशेषाधिकारों के सबसे छोटे समूह के साथ कार्य करना चाहिए। जब कुछ ग़लत होता है, एक bug, एक चुराए credential, या एक दुर्भावनापूर्ण अंदरूनी व्यक्ति के ज़रिए, तो नुक़सान उस पहचान को जो करने की अनुमति थी उससे सीमित होता है। Least privilege पहला समझौता नहीं रोकता; यह समझौते का मूल्य घटाता है।

## अन्य नाम

लीस्ट प्रिविलेज (Least Privilege), न्यूनतम अधिकार का सिद्धांत (Principle of Least Authority, POLA, capability-security समुदाय में सामान्य), न्यूनतम विशेषाधिकार का सिद्धांत (Principle of Minimal Privilege)।

## उद्देश्य

उस नुक़सान को सीमित करें जो कोई भी दुर्घटना, त्रुटि, या समझौता पहुँचा सकता है, और विशेषाधिकार प्राप्त घटकों के बीच उन अंतःक्रियाओं की संख्या घटाएँ जिनका आपको audit करना है।

## समस्या

एक online store एक रात्रि job चलाता है जो कल के invoices को accounting सिस्टम में export करता है। जब यह लिखा गया, तो इसे काम करवाने का सबसे तेज़ तरीक़ा मुख्य application के डेटाबेस credentials और cloud खाते की administrator keys का पुनः उपयोग था, जो पहले से deployment वातावरण में थीं। job ने काम किया, और किसी ने इसे फिर नहीं देखा।

दो वर्ष बाद, export job की एक निर्भरता एक supply-chain हमले में समझौता होती है। दुर्भावनापूर्ण कोड job के अंदर, job के credentials के साथ चलता है। यह हर ग्राहक का password hash पढ़ सकता है, उत्पाद मूल्य बदल सकता है, backups हटा सकता है, और पहुँच बनाए रखने के लिए नए cloud उपयोगकर्ता बना सकता है। export job को एक table पढ़नी और एक bucket में एक file लिखनी थी। इस पर पूरी कंपनी का भरोसा किया गया था।

यह एक हानिकारक breach का सबसे सामान्य आकार है: पहला पैर जमाना छोटा है, और अत्यधिक विशेषाधिकार इसे बड़ा बना देता है। Saltzer और Schroeder ने 1975 में इसे सीधे कहा: हर program और हर उपयोगकर्ता को काम पूरा करने के लिए आवश्यक विशेषाधिकारों के न्यूनतम समूह का उपयोग करके कार्य करना चाहिए। export job ने उस सिद्धांत का तीन तरह से उल्लंघन किया: इसके पास उन संसाधनों पर अनुमतियाँ थीं जिनका इसने कभी उपयोग नहीं किया (दूसरी tables), पहुँच के वे प्रकार जिनकी इसे कभी ज़रूरत नहीं थी (लिखना, हटाना), और इसके चलने से कहीं अधिक समय तक पहुँच (पाँच-मिनट के job के लिए स्थायी keys)।

## संदर्भ और प्रभावी कारक

- **व्यापक अनुमतियाँ सुविधाजनक हैं।** admin पहुँच देना आज त्रुटि को दूर कर देता है। सटीक अनुमतियाँ निकालने में समय और ज्ञान लगता है।
- **आवश्यकताएँ बदलती हैं।** एक संकीर्ण दायरे वाला job एक सुविधा पाता है, production में “access denied” से टकराता है, और कोई इसे समायोजित करने के बजाय अनुदान को चौड़ा कर देता है।
- **अनुमतियाँ जमा होती हैं।** लोग टीमें बदलते हैं और पुरानी पहुँच रखते हैं। सर्विसें नए अनुदान पाती हैं और कभी पुराने नहीं खोतीं।
- **बहुत संकीर्ण भी एक विफलता है।** एक सिस्टम जो वैध कार्य को रोकता है लोगों को व्यापक अपवाद माँगना या credentials साझा करना सिखाता है।
- **सूक्ष्मता की लागत है।** सूक्ष्म roles और प्रति-संसाधन अनुदानों को प्रबंधनीय रहने के लिए tooling, समीक्षाओं, और नामकरण अनुशासन की ज़रूरत होती है।
- **स्थिर अनुदान अपने उद्देश्य से अधिक जीते हैं।** महीने में एक बार ज़रूरी एक अनुमति पूरे महीने सक्रिय नहीं होनी चाहिए।

## समाधान

हर विशेषाधिकार को उचित ठहराए जाने वाले एक दायित्व के रूप में मानें, और विशेषाधिकार को तीन आयामों में घटाएँ:

- **दायरा**: कौन से संसाधन। एक विशिष्ट table, bucket prefix, कतार, या tenant, “सभी” नहीं।
- **अधिकार**: कौन से operations। लिखे बिना पढ़ना, हटाए बिना जोड़ना, कॉन्फ़िगर किए बिना invoke करना।
- **समय**: कितनी देर। एक कार्य के लिए जारी और उसके साथ समाप्त होने वाले अल्पकालिक credentials, दीर्घकालिक keys के बजाय।

फिर सिद्धांत को हर उस स्तर पर लागू करें जहाँ पहचानें मौजूद हैं:

- **लोग**: role-आधारित अनुदान, दुर्लभ कार्यों के लिए just-in-time उन्नयन, नियमित पहुँच समीक्षाएँ।
- **सर्विसें और jobs**: प्रति workload एक पहचान, हर एक अपनी संकीर्ण policy के साथ।
- **प्रक्रियाएँ**: startup के बाद operating system विशेषाधिकार छोड़ें, एक non-root उपयोगकर्ता के रूप में चलाएँ, [seccomp](https://en.wikipedia.org/wiki/Seccomp) जैसे उपकरणों से system calls प्रतिबंधित करें।
- **कोड**: ऐसे objects पास करें जो केवल वह कर सकें जो callee को चाहिए। invoices स्वरूपित करने वाले एक फ़ंक्शन को एक invoice reader मिलना चाहिए, डेटाबेस कनेक्शन नहीं।

प्रतिभागी हैं:

- **विषय**: उपयोगकर्ता, सर्विस, प्रक्रिया, या फ़ंक्शन जो कार्य करता है।
- **विशेषाधिकार**: एक संसाधन पर एक operation करने का एक अधिकार।
- **अनुदान प्राधिकरण**: वह घटक जो विशेषाधिकार जारी करता है, जैसे एक identity provider, एक token सर्विस, या एक policy store।
- **प्रवर्तन बिंदु**: वह घटक जो हर पहुँच पर विशेषाधिकार जाँचता है ([पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/) देखें)।

## संरचना

```mermaid
sequenceDiagram
    participant Job as Invoice export job
    participant STS as Token service
    participant DB as Database
    participant Bucket as Export bucket
    Job->>STS: request grant for task "export-invoices:2026-12-10"
    STS-->>Job: token: SELECT invoices, PUT exports/2026-12-10/*, expires in 15 min
    Job->>DB: SELECT from invoices (token)
    DB-->>Job: rows
    Job->>Bucket: PUT exports/2026-12-10/invoices.csv (token)
    Job->>DB: SELECT from customers (token)
    DB-->>Job: denied
```

job कोई स्थायी credentials नहीं रखता। जब यह शुरू होता है, तो यह token सर्विस से एक कार्य से जुड़ा एक अनुदान माँगता है। अनुदान एक table, एक storage prefix, और एक छोटी समाप्ति नामित करता है। हर संसाधन हर कॉल पर अनुदान जाँचता है, इसलिए एक समझौता की निर्भरता जो `customers` table पढ़ने, या कल token का उपयोग जारी रखने की कोशिश करती है, अस्वीकार की जाती है।

## उदाहरण

नीचे का TypeScript दो स्तरों पर least privilege दिखाता है। पहला, एक छोटी अनुदान सर्विस कार्य-सीमित, समाप्त होने वाले अनुदान बनाती है, और संसाधन उन्हें लागू करते हैं। दूसरा, export तर्क स्वयं संकीर्ण interfaces प्राप्त करता है, ताकि प्रक्रिया के अंदर का कोड भी उस तक न पहुँच सके जिसकी उसे ज़रूरत नहीं।

```typescript
type Action = "read" | "write" | "delete";

interface Permission { action: Action; resource: string } // resource may end with "*" as a prefix match

interface Grant {
  subject: string;
  task: string;
  permissions: readonly Permission[];
  expiresAt: number; // epoch ms
}

class PermissionDenied extends Error {
  constructor(subject: string, action: Action, resource: string) {
    super(`${subject} may not ${action} ${resource}`);
    this.name = "PermissionDenied";
  }
}

// Policy: the most any task of this kind may ever receive.
const TASK_POLICIES: Record<string, (date: string) => Permission[]> = {
  "export-invoices": (date) => [
    { action: "read", resource: "db:invoices" },
    { action: "write", resource: `bucket:exports/${date}/*` },
  ],
};

export class GrantService {
  constructor(private readonly now: () => number = Date.now) {}

  issue(subject: string, taskKind: string, date: string, ttlMs = 15 * 60_000): Grant {
    const policy = TASK_POLICIES[taskKind];
    if (!policy) throw new Error(`no policy for task kind ${taskKind}`); // unknown means nothing
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("invalid date");
    return { subject, task: `${taskKind}:${date}`, permissions: policy(date), expiresAt: this.now() + ttlMs };
  }
}

export function authorize(grant: Grant, action: Action, resource: string, now = Date.now()): void {
  const ok =
    now < grant.expiresAt &&
    grant.permissions.some(
      (p) =>
        p.action === action &&
        (p.resource.endsWith("*") ? resource.startsWith(p.resource.slice(0, -1)) : resource === p.resource),
    );
  if (!ok) throw new PermissionDenied(grant.subject, action, resource);
}
```

संसाधन हर कॉल पर अनुदान जाँचते हैं। export कोड कभी सीधे डेटाबेस या bucket नहीं देखता; यह दो संकीर्ण क्षमताएँ प्राप्त करता है।

```typescript
interface Invoice { id: string; customerId: string; totalCents: number; issuedOn: string }

// Narrow capabilities: this is everything the export logic can do.
interface InvoiceReader { invoicesIssuedOn(date: string): Promise<Invoice[]> }
interface ExportWriter { put(fileName: string, body: string): Promise<void> }

interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }
interface ObjectStore { putObject(key: string, body: string): Promise<void> }

function invoiceReader(grant: Grant, sql: SqlClient): InvoiceReader {
  return {
    async invoicesIssuedOn(date) {
      authorize(grant, "read", "db:invoices");
      return sql.query<Invoice>(
        'SELECT id, customer_id AS "customerId", total_cents AS "totalCents", issued_on AS "issuedOn" FROM invoices WHERE issued_on = $1',
        [date],
      );
    },
  };
}

function exportWriter(grant: Grant, store: ObjectStore, date: string): ExportWriter {
  return {
    async put(fileName, body) {
      const key = `exports/${date}/${fileName}`;
      authorize(grant, "write", `bucket:${key}`);
      await store.putObject(key, body);
    },
  };
}

// The business logic depends only on the capabilities it was handed.
export async function exportInvoices(date: string, reader: InvoiceReader, writer: ExportWriter): Promise<number> {
  const invoices = await reader.invoicesIssuedOn(date);
  const csv = ["id,customer_id,total_cents,issued_on", ...invoices.map((i) => `${i.id},${i.customerId},${i.totalCents},${i.issuedOn}`)].join("\n");
  await writer.put("invoices.csv", csv);
  return invoices.length;
}

// Usage in the job's entry point.
declare const sql: SqlClient;
declare const store: ObjectStore;

const date = "2026-12-10";
const grant = new GrantService().issue("job:invoice-export", "export-invoices", date);
const count = await exportInvoices(date, invoiceReader(grant, sql), exportWriter(grant, store, date));
console.log(`exported ${count} invoices`);
```

production में, अनुदान आपके identity provider या cloud token सर्विस से एक हस्ताक्षरित token होगा, और डेटाबेस और bucket इसे स्वयं लागू करेंगे, एक table पर `SELECT` वाले एक डेटाबेस role और एक prefix तक सीमित एक storage policy का उपयोग करते हुए। in-process `authorize` कॉलें तब एक दूसरी, सस्ती जाँच बन जाती हैं, जो [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) का एक छोटा उदाहरण है। संकीर्ण interfaces अपने आप में मायने रखते हैं: एक समीक्षक `exportInvoices` के signature से देख सकता है कि यह ग्राहकों को नहीं छू सकता या कुछ भी हटा नहीं सकता।

## कब उपयोग करें

- हमेशा, production पहचानों के लिए एक डिफ़ॉल्ट रुख़ के रूप में: सर्विसें, jobs, CI pipelines, लोग, और उपकरण।
- जब आप third-party कोड चलाते हैं: निर्भरताएँ, plugins, build scripts, tool पहुँच वाले AI agents।
- जब credentials लीक हो सकते हैं, जो हर credential है: हर एक के पीछे सबसे छोटी संभव विस्फोट त्रिज्या रखें।
- multi-tenant सिस्टमों में, जहाँ एक tenant का समझौता दूसरों तक नहीं पहुँचना चाहिए।
- आंतरिक APIs डिज़ाइन करते समय, ताकि कॉलर पूरे उपसिस्टमों के बजाय संकीर्ण क्षमताएँ प्राप्त करें।

## कब उपयोग न करें

- एक prototype या बिना वास्तविक डेटा वाले एक फेंकने योग्य वातावरण में पूर्ण सूक्ष्मता का पीछा न करें। समझदार सीमाएँ (कोई production पहुँच नहीं) तय करें और आगे बढ़ें।
- विशेषाधिकारों को इतना बारीक न बाँटें कि operators घटना प्रतिक्रिया न कर सकें। क्षमता को पूरी तरह हटाने के बजाय एक नियंत्रित, audited break-glass पथ दें।
- इसे प्रमाणीकरण या इनपुट सत्यापन के प्रतिस्थापन के रूप में न मानें। Least privilege नुक़सान सीमित करता है; यह पहले exploit को नहीं रोकता।
- “न्यूनतम” को “सबसे कम roles” से भ्रमित न करें। एक व्यापक role सरल है और सिद्धांत का उल्लंघन करता है; कई छोटे, असमीक्षित roles इसे काग़ज़ पर संतुष्ट करते हैं और कोई उनका audit नहीं कर सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| bugs, लीक, और समझौतों की विस्फोट त्रिज्या सीमित करता है | एक workload को चाहिए सटीक अनुमतियाँ खोजने में प्रयास लगता है |
| विशेषाधिकार प्राप्त कोड को audit के लिए पर्याप्त छोटा बनाता है | बहुत संकीर्ण अनुदान production विफलताएँ और अधिक-अनुदान का दबाव पैदा करते हैं |
| अल्पकालिक अनुदान चुराए credentials का मूल्य घटाते हैं | token जारी करना एक निर्भरता और थोड़ी latency जोड़ता है |
| संकीर्ण interfaces प्रलेखित करते हैं कि कोड क्या कर सकता है | प्रबंधित और समीक्षित करने के लिए अधिक roles, policies, और पहचानें |
| अनुपालन और पहुँच समीक्षाओं का समर्थन करता है | break-glass और आपातकालीन पहुँच को सावधान डिज़ाइन चाहिए |

केंद्रीय तनाव सुरक्षा और घर्षण के बीच है। अनुदान जितने कसे, समझौते का मूल्य उतना कम, और वैध कार्य उतनी ही बार दीवार से टकराता है। घर्षण एक छोटी लागत नहीं: हर “access denied” जो एक release रोकता है टीम को अगली बार व्यापक पहुँच माँगना सिखाता है। इसे इच्छाशक्ति के बजाय tooling से हल करें। देखी गई पहुँच से policies उत्पन्न करें (कई cloud providers access analyzers देते हैं), एक संकीर्ण अनुदान माँगना एक व्यापक माँगने से आसान बनाएँ, स्वचालित समाप्ति के साथ just-in-time उन्नयन उपयोग करें, और एक समय-सारणी पर अप्रयुक्त अनुमतियों की समीक्षा करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शून्य से शुरू करें।** नई पहचानों को कुछ नहीं मिलता, फिर वे विशिष्ट अनुदान पाती हैं। यह अनुमतियों पर लागू [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) है।
- **प्रति workload एक पहचान।** साझा सर्विस खाते विशेषाधिकारों को सीमित करना या क्रियाओं का श्रेय देना असंभव बनाते हैं।
- **अल्पकालिक credentials पसंद करें।** workload identity federation, समाप्ति वाले हस्ताक्षरित tokens, और गतिशील डेटाबेस credentials environment variables में संग्रहीत स्थिर keys से बेहतर हैं। [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **अप्रयुक्त अनुमतियाँ हटाएँ।** अनुदानों के लिए अंतिम-उपयोग timestamps ट्रैक करें और जो एक समीक्षा अवधि में उपयोग नहीं हुआ उसे हटाएँ।
- **विशेषाधिकार जल्दी छोड़ें।** एक प्रक्रिया जिसे एक port bind करने के लिए root चाहिए उसे bind करना चाहिए और फिर एक अविशेषाधिकार उपयोगकर्ता पर स्विच करना चाहिए, जैसा OpenSSH का privilege separation करता है ([प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/) देखें)।
- **confused deputy पर नज़र रखें।** एक कम विशेषाधिकार वाले कॉलर की ओर से कार्य करने वाली एक विशेषाधिकार प्राप्त सर्विस को कॉलर का प्राधिकार जाँचना चाहिए, अपना नहीं। [confused deputy problem](https://en.wikipedia.org/wiki/Confused_deputy_problem) deputy के अंदर एक least-privilege विफलता है।
- **इसे पड़ोसियों से अलग करें।** [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/) पहुँच देने से पहले एक से अधिक शर्तें (दो keys) माँगता है। [न्यूनतम साझा तंत्र](../न्यूनतम-साझा-तंत्र/) उपयोगकर्ताओं के बीच साझा तंत्रों को न्यूनतम करता है। [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/) least privilege लागू करने का एक तरीक़ा है, प्राधिकार को कुछ ऐसा बनाकर जिसे आप रखते और पास करते हैं, कुछ ऐसा नहीं जिसे देखा जाता है।

## ज्ञात उपयोग

- एडब्ल्यूएस IAM, Google Cloud IAM, और Azure role-based access control सभी अपने आधिकारिक सर्वोत्तम-प्रथा मार्गदर्शन में least privilege का नाम लेते हैं, और ऐसे उपकरण देते हैं जो अप्रयुक्त अनुमतियों की रिपोर्ट करते हैं।
- कुबेरनेटीज़ role-based access control (RBAC) आपको अलग-अलग सर्विस खातों से संकीर्ण roles bind करने देता है, और इसकी अच्छी-प्रथा guide स्पष्ट रूप से least privilege की सलाह देती है।
- ओपनएसएसएच और Postfix स्वयं को अलग विशेषाधिकारों वाली प्रक्रियाओं में विभाजित करते हैं ताकि network-सामने वाले हिस्से बहुत कम प्राधिकार के साथ चलें।
- ओपनबीएसडी का `pledge` system call एक program को अपने बाक़ी जीवन के लिए system call समूहों के केवल एक बताए समूह का उपयोग करने का वादा करने देता है।
- डेनो scripts को बिना file, network, या environment पहुँच के चलाता है जब तक आप हर एक को flags से न दें, और Node.js एक समान opt-in अनुमति मॉडल देता है।

## संबंधित पैटर्न

- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): least privilege हर परत और घटक को एक छोटा इनाम बनाता है, ताकि एक breach अगली परत को अनलॉक न करे।
- [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/): पहुँच देने से पहले कई स्वतंत्र शर्तें माँगता है; संकीर्ण अनुदानों का पूरक।
- [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/): एक program को अलग विशेषाधिकार स्तरों वाले हिस्सों में विभाजित करता है, ताकि अधिकांश कोड कम प्राधिकार के साथ चले।
- [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/): एक मॉडल जहाँ एक reference रखना ही अनुमति है, जो कोड में least privilege को स्वाभाविक बनाता है।
- [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/): पैमाने पर लोगों के लिए least-privilege अनुदान प्रबंधित करने का एक सामान्य तरीक़ा।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): वे अल्पकालिक credentials जारी और rotate करता है जिन पर least privilege निर्भर है।
- [न्यूनतम साझा तंत्र](../न्यूनतम-साझा-तंत्र/): साझा तंत्र घटाता है, एक सहोदर Saltzer और Schroeder सिद्धांत।
- [सैंडबॉक्स](../सैंडबॉक्स/): उस कोड पर least privilege लागू करता है जिस पर आप भरोसा नहीं करते।

## संदर्भ और आगे पढ़ने के लिए

- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, *Proceedings of the IEEE*, 63(9), 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Norm Hardy, “The Confused Deputy (or why capabilities might have been invented)”, *ACM SIGOPS Operating Systems Review*, 22(4), 1988।
- Niels Provos, Markus Friedl, और Peter Honeyman, “Preventing Privilege Escalation”, 12th USENIX Security Symposium, 2003। <https://www.usenix.org/legacy/events/sec03/tech/full_papers/provos_et_al/provos_et_al.pdf>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea, और Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020, अध्याय 5, “Design for Least Privilege”। <https://google.github.io/building-secure-and-reliable-systems/>
- Amazon Web Services, “Security best practices in IAM”, AWS Identity and Access Management User Guide। <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Microsoft, “Best practices for Azure RBAC”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/role-based-access-control/best-practices>
- Kubernetes, “Role Based Access Control Good Practices”। <https://kubernetes.io/docs/concepts/security/rbac-good-practices/>
- MITRE, “CWE-250: Execution with Unnecessary Privileges”। <https://cwe.mitre.org/data/definitions/250.html>
- Matt Bishop, *Computer Security: Art and Science*, दूसरा संस्करण, Addison-Wesley, 2018।
- Wikipedia, “Principle of least privilege”। <https://en.wikipedia.org/wiki/Principle_of_least_privilege>

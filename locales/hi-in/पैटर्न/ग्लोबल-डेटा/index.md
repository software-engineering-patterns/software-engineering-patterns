---
title: ग्लोबल डेटा
slug: ग्लोबल-डेटा
category: code-smells
kind: code-smell
summary: data जिसे program में कहीं भी कोई भी कोड पढ़ और बदल सकता है, इसलिए आप नहीं बता सकते कि किसने इसे संशोधित किया, कब, या क्यों।
aliases:
  - वैश्विक डेटा
  - ग्लोबल वेरिएबल
  - वैश्विक स्थिति
  - Global Data
  - Global Variables
  - Global State
tags:
  - coupling
  - state
  - refactoring
  - testability
related:
  - वेरिएबल-एनकैप्सुलेट-करें
  - परिवर्तनशील-डेटा
  - सिंगलटन
  - डिपेंडेंसी-इंजेक्शन
  - थ्रेड-लोकल-स्टोरेज
  - सर्विस-लोकेटर
  - क्वेरी-को-पैरामीटर-से-बदलें
  - लंबी-पैरामीटर-सूची
---
# ग्लोबल डेटा

## सारांश

Global Data कहीं से भी पहुँचने योग्य स्थिति है: एक [global variable](https://en.wikipedia.org/wiki/Global_variable), एक परिवर्तनशील module-स्तरीय export, एक class static field, या एक [सिंगलटन](../सिंगलटन/) जो लिखने योग्य fields उजागर करता है। कोड की कोई भी पंक्ति इसे बदल सकती है, और भाषा में कुछ भी आपको यह खोजने में मदद नहीं करता कि किस पंक्ति ने ऐसा किया। *Refactoring* में, Fowler और Beck वैश्विक data को सबसे तीखी smells में से एक के रूप में वर्णित करते हैं, और चेतावनियाँ पुरानी हैं: William Wulf और Mary Shaw ने 1973 में “Global Variable Considered Harmful” प्रकाशित किया। Fowler का दृष्टिकोण खुराक के बारे में है: थोड़ा वैश्विक data थोड़ा नुकसान करता है, लेकिन नुकसान मात्रा से कहीं तेज़ी से बढ़ता है।

## लक्षण

- module-स्तरीय `let` घोषणाएँ, या exported objects जिनकी properties runtime पर फिर से असाइन होती हैं।
- classes पर static परिवर्तनशील fields, जैसे `static current: User`।
- एक `config`, `context`, `state`, या `store` object जो हर जगह import होता है और कई स्थानों से लिखा जाता है।
- functions जिनके परिणाम किसी ऐसी चीज़ पर निर्भर करते हैं जो उनकी parameter सूची में नहीं है। signature पढ़ने से आपको पता नहीं चलता कि उन्हें क्या चाहिए।
- परीक्षण जो अकेले पास होते हैं लेकिन एक साथ या अलग क्रम में चलने पर विफल होते हैं, क्योंकि एक परीक्षण ने global को बदली स्थिति में छोड़ा।
- परीक्षणों में setup कोड जो `beforeEach` में एक दर्जन globals reset करता है।
- concurrency bugs जो केवल भार में दिखते हैं: दो अनुरोध एक दूसरे के “current” मान को overwrite करते हैं।
- एक variable पर “Find all references” असंबंधित modules में दर्जनों files लौटाता है।

## यह नुकसानदेह क्यों है

मूल समस्या यह है कि वैश्विक data कारण और प्रभाव के बीच की कड़ी तोड़ता है। जब एक function एक मान को parameter के रूप में प्राप्त करता है, आप यह देखने के लिए call stack का पालन कर सकते हैं कि यह कहाँ से आया। जब यह एक global पढ़ता है, तो मान किसी भी module में, किसी भी path पर, पहले चले किसी भी कोड द्वारा set किया गया हो सकता है। debugging पुरातत्व बन जाती है।

- **छिपा coupling।** एक global का हर पाठक और लेखक हर दूसरे से coupled है, और coupling signatures में अदृश्य है। आप एक module के बारे में अलगाव में तर्क नहीं कर सकते।
- **क्रम निर्भरता।** कोड केवल तभी काम करता है जब global को initialize करने के लिए कुछ अन्य कोड पहले चला। startup को फिर से क्रमित करें, या function को एक नए entry point से call करें, और यह टूट जाता है।
- **concurrency ख़तरे।** multithreaded runtimes में, असमकालिक globals [race conditions](https://en.wikipedia.org/wiki/Race_condition) पैदा करते हैं। single-threaded JavaScript प्रतिरक्षित नहीं है: एक `await` नियंत्रण छोड़ता है, और एक अन्य अनुरोध पहले के फिर से शुरू होने से पहले global बदल सकता है।
- **परीक्षण दर्द।** परीक्षण global साझा करते हैं, इसलिए वे एक दूसरे में लीक होते हैं। परीक्षणों को समानांतर में चलाना असंभव या flaky हो जाता है, और हर परीक्षण को वह स्थिति reset करना याद रखना होता है जिसे उसने स्पष्ट रूप से नहीं छुआ।
- **बदलाव का प्रतिरोध।** क्योंकि कोई भी एक global पर निर्भर हो सकता है, इसे हटाने या फिर से आकार देने का मतलब पूरे codebase का ऑडिट करना है।

स्थिरांक अलग हैं। एक global जो startup के बाद कभी नहीं बदलता, जैसे एक जमा configuration object या एक lookup table, बहुत कम जोखिम रखता है, यही कारण है कि [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) smell इस कहानी का दूसरा आधा है। वैश्विक और परिवर्तनशील एक साथ ख़तरनाक संयोजन है।

## कारण

- **सुविधा।** एक मान जिसकी कई functions को ज़रूरत है, जैसे वर्तमान user, tenant, locale, या database connection, को इधर-उधर पास करने की तुलना में वैश्विक रूप से छिपाना आसान है।
- **लंबी parameter सूचियों से बचना।** हर परत से वही पाँच मान पिरोते-पिरोते थके developers उन्हें इसके बजाय कहीं वैश्विक रख देते हैं। यह एक smell, [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/), को एक बदतर से बदलता है।
- **सर्विस registries के रूप में उपयोग किए singletons।** [सिंगलटन](../सिंगलटन/) pattern एक instance की गारंटी देता है; व्यवहार में यह अक्सर परिवर्तनशील स्थिति के साथ एक वैश्विक पहुँच बिंदु बन जाता है।
- **framework और भाषा defaults।** module सिस्टम शीर्ष-स्तरीय स्थिति बनाना बेहद आसान बनाते हैं। कुछ पुराने frameworks ने static “current context” objects को प्रोत्साहित किया।
- **scripts से बढ़ा कोड।** कुछ शीर्ष-स्तरीय variables वाली एक छोटी script एक सर्विस बन जाती है, और variables रह जाते हैं।

## उदाहरण

एक multitenant invoicing सर्विस वर्तमान tenant को एक module-स्तरीय variable में संग्रहीत करती है। एक middleware इसे हर अनुरोध की शुरुआत में set करता है, और repositories अपनी queries को scope करने के लिए इसे पढ़ती हैं।

```typescript
// tenant.ts
export let currentTenantId: string | null = null;

export function setCurrentTenant(tenantId: string): void {
  currentTenantId = tenantId;
}

// invoice-repository.ts
import { currentTenantId } from "./tenant";

export async function listOpenInvoices(db: Db): Promise<Invoice[]> {
  return db.query<Invoice>(
    "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
    [currentTenantId],
  );
}

// handler.ts
export async function handleListInvoices(request: Request, db: Db): Promise<Response> {
  setCurrentTenant(request.headers.get("x-tenant-id") ?? "");
  await auditLog.record("invoices.list", request); // awaits network I/O
  const invoices = await listOpenInvoices(db);
  return Response.json(invoices);
}
```

हल्के traffic में यह काम करता है। वास्तविक traffic में, यह ग्राहकों के बीच data लीक करता है। अनुरोध A tenant को `acme` पर set करता है और audit log write की प्रतीक्षा करता है। जब यह प्रतीक्षा करता है, अनुरोध B आता है और tenant को `globex` पर set करता है। अनुरोध A फिर से शुरू होता है और Globex के invoices सूचीबद्ध करता है। Node.js JavaScript को एक thread पर चलाता है, लेकिन हर `await` एक बिंदु है जहाँ अन्य अनुरोध चलते हैं, इसलिए एक module-स्तरीय “current” मान हर चल रहे अनुरोध द्वारा साझा किया जाता है।

सबसे सुरक्षित सुधार निर्भरता को स्पष्ट बनाना है: repository tenant को एक parameter के रूप में लेती है, इसलिए इसका signature बताता है कि इसे क्या चाहिए और कोई अनुरोध दूसरे का मान नहीं देख सकता। यह एक वैश्विक read पर लागू [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/) है।

```typescript
// invoice-repository.ts
export type TenantId = string & { readonly __brand: "TenantId" };

export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  listOpen(tenantId: TenantId): Promise<Invoice[]> {
    return this.db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
      [tenantId],
    );
  }
}

// handler.ts
export function makeListInvoicesHandler(invoices: InvoiceRepository, audit: AuditLog) {
  return async (request: Request): Promise<Response> => {
    const tenantId = parseTenantId(request.headers.get("x-tenant-id"));
    if (!tenantId) return new Response("Missing tenant", { status: 400 });

    await audit.record("invoices.list", tenantId);
    return Response.json(await invoices.listOpen(tenantId));
  };
}

function parseTenantId(raw: string | null): TenantId | null {
  return raw && /^[a-z0-9-]{3,40}$/.test(raw) ? (raw as TenantId) : null;
}
```

database connection, जो पहले ढीले ढंग से इधर-उधर पास किया जाता था, अब constructor के ज़रिए आता है, जो अपने सबसे सरल रूप में [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) है। परीक्षण एक नकली `Db` के साथ एक `InvoiceRepository` बनाते हैं और उन्हें किसी वैश्विक setup की ज़रूरत नहीं।

कुछ संदर्भ वास्तव में cross-cutting है: एक request ID जिसे हर log पंक्ति को ले जाना चाहिए, या एक trace संदर्भ। उनके लिए, Node.js `AsyncLocalStorage` प्रदान करता है, जो प्रति asynchronous call श्रृंखला एक अलग मान रखता है। इसे लपेटें ताकि बाक़ी कोड एक variable नहीं, एक read-only accessor देखे, जो [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/) refactoring है।

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext {
  readonly requestId: string;
  readonly tenantId: TenantId;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runInRequestContext<T>(context: RequestContext, work: () => Promise<T>): Promise<T> {
  return storage.run(context, work);
}

export function currentRequestId(): string {
  return storage.getStore()?.requestId ?? "no-request";
}
```

यह asynchronous कोड के लिए अनुकूलित [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/) pattern है। यह अभी भी परिवेशी स्थिति है, इसलिए इसे diagnostics के लिए रखें। tenant scoping जैसे business तर्क को tenant को एक parameter के रूप में लेते रहना चाहिए, जहाँ एक पाठक और एक type checker इसे देख सकें।

## मददगार रीफ़ैक्टरिंग

- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): वैश्विक data के लिए Fowler की पहली चाल। सीधी पहुँच को functions से बदलें, ताकि आप हर पाठक और लेखक को खोज सकें, validation जोड़ सकें, writes को असंभव बना सकें, या उन्हें log कर सकें जब आप पता लगाते हैं कि कौन किस पर निर्भर है।
- [क्वेरी को पैरामीटर से बदलें](../क्वेरी-को-पैरामीटर-से-बदलें/): एक function के एक global के छिपे read को एक स्पष्ट parameter में बदलें।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) और [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/): data और इसका उपयोग करने वाले कोड को एक module या class में ले जाएँ, ताकि scope वैश्विक से स्थानीय तक सिकुड़ जाए।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): एक global साझा करने वाले functions को एक class में समूहित करें जो data को एक private field के रूप में स्वामित्व में रखती है।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): अगर मान को केवल startup पर एक बार set करने की ज़रूरत है, तो बाद में इसे बदलने की क्षमता हटा दें।

## कब उपयोग करें

वैश्विक data सहना उचित है जब:

- यह स्टार्टअप के बाद वास्तव में स्थिर है: एक बार लोड किया जमा कॉन्फ़िगरेशन, एक लुकअप टेबल, एक संकलित रेगुलर एक्सप्रेशन। इसे `as const`, `readonly`, या `Object.freeze` के साथ स्पष्ट करें।
- यह एक प्रोसेस-व्यापी संसाधन है जिसका वास्तव में एक इंस्टेंस है और कॉलर्स को दिखने वाली कोई परिवर्तनशील स्थिति नहीं, जैसे एक लॉगर या एक मेट्रिक्स रजिस्ट्री, और परीक्षण इसे बदल सकते हैं।
- यह एक छोटी, अल्पकालिक स्क्रिप्ट या कमांड-लाइन टूल है जहाँ पूरा प्रोग्राम आपके दिमाग़ में फ़िट होता है।
- एक प्लेटफ़ॉर्म परिपाटी इसकी माँग करती है, जैसे एनवायरनमेंट वेरिएबल, जो स्वभाव से वैश्विक हैं। उन्हें किनारे पर एक बार पढ़ें और मानों को अंदर की ओर पास करें।
- यह एक जानबूझकर, एनकैप्सुलेटेड प्रति-अनुरोध संदर्भ है ([थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/) या इसका एसिंक्रोनस समतुल्य) जो ट्रेसिंग जैसी क्रॉस-कटिंग चिंताओं के लिए उपयोग किया जाता है।

## कब उपयोग न करें

global को हटाएँ या encapsulate करें जब:

- यह परिवर्तनशील है और एक से अधिक स्थानों से लिखा जाता है।
- यह एक server में प्रति-अनुरोध, प्रति-user, या प्रति-tenant मान रखता है जो समवर्ती अनुरोध संभालता है।
- परीक्षण इसके ज़रिए एक दूसरे के साथ हस्तक्षेप करते हैं, या इसके कारण समानांतर में नहीं चल सकते।
- शुद्धता initialization क्रम पर निर्भर करती है।
- यह एक सुरक्षा सीमा है, जैसे वर्तमान user, tenant, या permission set।
- आप खोजे बिना नहीं बता सकते कि कौन से modules इसमें लिखते हैं।

## संबंधित पैटर्न

- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वैश्विक data जो कभी नहीं बदलता ज़्यादातर हानिरहित है; ख़तरा वैश्विक scope को परिवर्तन के साथ मिलाने से आता है।
- [सिंगलटन](../सिंगलटन/): एक pattern जो अक्सर अपने चारों ओर एक class के साथ वैश्विक data बन जाता है।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/) और [रजिस्ट्री](../रजिस्ट्री/): सर्विसों के लिए वैश्विक lookup बिंदु; वे हल्के रूप में वही छिपी-निर्भरता लागत रखते हैं।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): सामान्य विकल्प, सहयोगियों को स्पष्ट रूप से अंदर पास करना।
- [थ्रेड-लोकल स्टोरेज](../थ्रेड-लोकल-स्टोरेज/): scoped परिवेशी स्थिति, उन globals के लिए एक नियंत्रित प्रतिस्थापन जो प्रति thread या प्रति अनुरोध होने चाहिए।
- [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/): वह smell जिसके लिए लोग अक्सर वैश्विक data का व्यापार करते हैं; एक parameter object या एक class दोनों को हल करती है।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): किसी भी व्यापक रूप से उपयोग किए data को वश में करने का पहला कदम।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- W. Wulf और Mary Shaw, “Global Variable Considered Harmful”, *ACM SIGPLAN Notices*, 1973।
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। <https://martinfowler.com/articles/injection.html>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। कोड को परीक्षण के अंतर्गत लाने के लिए वैश्विक और static स्थिति पर निर्भरताओं को तोड़ने को कवर करता है।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004।
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking” (`AsyncLocalStorage`)। <https://nodejs.org/api/async_context.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Wikipedia, “Global variable”। <https://en.wikipedia.org/wiki/Global_variable>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>

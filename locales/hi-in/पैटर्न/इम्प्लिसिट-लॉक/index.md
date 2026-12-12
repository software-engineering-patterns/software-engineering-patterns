---
title: इम्प्लिसिट लॉक
slug: इम्प्लिसिट-लॉक
category: enterprise-application
kind: pattern
summary: फ़्रेमवर्क या एक layer supertype को ऑफ़लाइन locks स्वचालित रूप से प्राप्त, जाँच, और छोड़ने दें, ताकि एप्लिकेशन डेवलपर lock करना भूल न सकें।
aliases:
  - इम्प्लिसिट लॉक
  - अंतर्निहित lock
  - स्वचालित locking
  - Implicit Lock
  - Automatic Locking
  - Framework-Managed Locking
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - frameworks
related:
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - कोर्स-ग्रेन्ड-लॉक
  - लेयर-सुपरटाइप
  - डेटा-मैपर
  - यूनिट-ऑफ़-वर्क
  - डेकोरेटर
  - स्कोप्ड-लॉकिंग
---
# इम्प्लिसिट लॉक

## सारांश

एक Implicit Lock locking का काम एप्लिकेशन कोड से बाहर फ़्रेमवर्क में ले जाता है: mappers, unit of work, या ट्रांज़ैक्शन आवरण। डेवलपर सामान्य “इसे लोड करो, उसे बदलो, सहेजो” कोड लिखते हैं, और इन्फ़्रास्ट्रक्चर एक [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) की वर्ज़न जाँचें जोड़ता है या एक [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) के locks प्राप्त करता और छोड़ता है। एक locking योजना उतनी ही अच्छी है जितना उसका सबसे कमज़ोर कोड रास्ता, और Implicit Lock सुनिश्चित करता है कि कोई कोड रास्ता उसे न छोड़े।

## अन्य नाम

स्वचालित locking (automatic locking), फ़्रेमवर्क-प्रबंधित locking। अधिकांश object-relational mappers इसका आशावादी आधा हिस्सा लागू करते हैं जब आप एक वर्ज़न विशेषता घोषित करते हैं।

## उद्देश्य

ऑफ़लाइन समवर्तिता नियंत्रण को विश्वसनीय बनाएँ, फ़्रेमवर्क या एक आम supertype से हर प्रासंगिक ऑपरेशन पर locks लागू करवाकर, हर डेवलपर पर हर कोड रास्ते पर याद रखने का भरोसा करने के बजाय।

## समस्या

एक ऑर्डर पूर्ति टीम ने शिपमेंट योजनाओं के लिए [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) अपनाया, जिन्हें गोदाम योजनाकार लंबे समय तक संपादित करते हैं। lock manager काम करता है। परेशानी उसे उपयोग करने वाला कोड है। “योजना संपादित करो” स्क्रीन lock प्राप्त करती है। “वाहक फिर से सौंपो” endpoint, छह महीने बाद एक अलग डेवलपर द्वारा लिखा गया, योजना को सीधे mapper के ज़रिए लोड करता है और सहेजता है, कभी lock manager को नहीं छूता। शिपमेंट समेकित करने वाला एक batch जॉब भी यही करता है। छोड़ने का रास्ता भी नाज़ुक है: प्राप्त करने और छोड़ने के बीच एक exception lock को timeout होने तक लटका छोड़ देता है, और योजनाकार सपोर्ट को कॉल करके पूछते हैं कि एक योजना पूरी दोपहर “Dana द्वारा locked” क्यों है।

आशावादी पक्ष में वही कमज़ोरी है। `AND version = $n` clause के बिना एक हाथ से लिखा `UPDATE` statement, एक बग ठीक करने के लिए जल्दबाज़ी में जोड़ा गया, उस lost-update छेद को फिर से खोल देता है जिसे बाकी कोडबेस ने सावधानी से बंद किया था।

PoEAA में इस पैटर्न के लिए तर्क सरल है: एक locking योजना जो डेवलपरों के lock करना याद रखने पर निर्भर है, वह छेदों वाली योजना है, और वे छेद दुर्लभ, दोहराने में कठिन डेटा भ्रष्टाचार बग पैदा करते हैं जिन्हें कोई ट्रेस नहीं कर सकता। समस्या lock डिज़ाइन नहीं; यह है कि lock लागू करना वैकल्पिक है।

## संदर्भ और प्रभावी कारक

- **locking को काम करने के लिए सार्वभौमिक होना चाहिए।** एक असुरक्षित रास्ता updates खोने या दो लेखकों को अंदर आने देने के लिए पर्याप्त है।
- **डेवलपर भूल जाते हैं।** विशेष रूप से नए endpoints, batch jobs, और दबाव में लिखे बग सुधारों में।
- **locking कोड boilerplate है।** प्राप्त करना, जाँचना, छोड़ना, और विफलता संभालना हर जगह एक जैसे दिखते हैं, जो ठीक वही है जिसके लिए फ़्रेमवर्क हैं।
- **कुछ निर्णय एप्लिकेशन के पास रहते हैं।** क्या lock करना है, कौन सा lock टाइप, और एक टकराव कैसे प्रस्तुत करना है, ये बिज़नेस चुनाव हैं।
- **छिपा व्यवहार आश्चर्यचकित कर सकता है।** कोड में दिखे बिना प्रकट होने वाले locks उन डेवलपरों को भ्रमित कर सकते हैं जिन्होंने उनकी अपेक्षा नहीं की।
- **छोड़ना गारंटीड होना चाहिए।** locks commit, rollback, और बीच के हर exception पर छोड़े जाने चाहिए।

## समाधान

locking लॉजिक वहाँ रखें जहाँ से हर प्रासंगिक ऑपरेशन पहले से गुज़रता है, और उसे वहाँ अपरिहार्य बनाएँ।

**आशावादी** locking के लिए, वह जगह mapper परत है। mappers के लिए एक [लेयर सुपरटाइप](../लेयर-सुपरटाइप/) (या ORM का metadata) हर `UPDATE` और `DELETE` में वर्ज़न जोड़ता है, उसे बढ़ाता है, और जब कोई पंक्ति मेल नहीं खाती तो एक समवर्तिता exception उठाता है। [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) अतिरिक्त रूप से उन ऑब्जेक्ट के वर्ज़न जाँच सकता है जो पढ़े गए लेकिन बदले नहीं। एप्लिकेशन कोड कभी वर्ज़न जाँच नहीं लिखता।

**pessimistic** locking के लिए, mappers को लपेटें ताकि संपादन के लिए एक ऑब्जेक्ट लोड करना पहले lock प्राप्त करे। Fowler का उदाहरण एक `LockingMapper` है जो एक नियमित mapper को decorate करता है और सौंपने से पहले अपनी `find` मेथड में एक अनन्य पठन lock प्राप्त करता है। इसे एक बिज़नेस ट्रांज़ैक्शन आवरण के साथ जोड़ें जो बिज़नेस ट्रांज़ैक्शन समाप्त होने पर session के रखे हर lock को छोड़ता है, परिणाम जो भी हो। तब आम मामले को कोई locking कोड नहीं चाहिए।

जो स्पष्ट रहता है वह डिज़ाइन है: कौन से ऑब्जेक्ट lock योग्य हैं, क्या एक टाइप आशावादी, pessimistic, या [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) अर्थ उपयोग करता है, और टकराव उपयोगकर्ता तक कैसे पहुँचते हैं। Implicit Lock यांत्रिकी को स्वचालित करता है, नीति को नहीं। अंतर्निहित का मतलब अदृश्य नहीं, हालाँकि: डेवलपरों को अभी भी जानना है कि एक find “किसी और द्वारा locked” throw कर सकता है और उसे संभालना होगा।

प्रतिभागी:

- **Locking mapper**: डेटा पहुँच के चारों ओर एक [डेकोरेटर](../डेकोरेटर/) या supertype जो हर ऑपरेशन पर locks प्राप्त या जाँचता है।
- **Lock manager**: pessimistic locking द्वारा उपयोग किया ऑफ़लाइन lock संग्रहण।
- **बिज़नेस ट्रांज़ैक्शन आवरण**: बिज़नेस ट्रांज़ैक्शन शुरू करता है, और पूरा होने पर session के स्वामित्व वाले सभी locks छोड़ता है।
- **वर्ज़न-जागरूक supertype**: आशावादी locking के लिए updates और deletes में वर्ज़न जाँचें जोड़ता है।
- **एप्लिकेशन कोड**: ऑब्जेक्ट को सामान्य रूप से लोड और सहेजता है, और lock exceptions संभालता है।

## संरचना

```mermaid
classDiagram
    class Mapper~T~ {
        <<interface>>
        +find(id) Promise~T~
        +update(entity) Promise~void~
    }
    class ShipmentPlanMapper {
        +find(id)
        +update(entity)
    }
    class LockingMapper~T~ {
        -inner Mapper~T~
        -locks LockManager
        -session Session
        +find(id)
        +update(entity)
    }
    class LockManager {
        +acquire(type, id, owner)
        +assertHeld(type, id, owner)
        +releaseAll(owner)
    }
    class BusinessTransaction {
        +run(work)
    }
    Mapper <|.. ShipmentPlanMapper
    Mapper <|.. LockingMapper
    LockingMapper o-- Mapper : decorates
    LockingMapper --> LockManager
    BusinessTransaction --> LockManager : releaseAll on finish
```

एप्लिकेशन एक registry से “शिपमेंट योजना mapper” माँगता है और असली वाले के चारों ओर लिपटा एक `LockingMapper` प्राप्त करता है। हर `find` लोड करने से पहले lock प्राप्त करता है; हर `update` सत्यापित करता है कि यह अभी भी रखा है। `BusinessTransaction.run` छोड़ने की गारंटी देता है।

## उदाहरण

एक mapper decorator द्वारा अंतर्निहित रूप से लागू pessimistic ऑफ़लाइन locks वाली एक शिपमेंट योजना सर्विस, और एक mapper supertype द्वारा अंतर्निहित रूप से लागू एक आशावादी वर्ज़न जाँच।

```typescript
// locking.ts
export interface Session { id: string; userName: string }

export interface LockManager {
  acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void>;
  assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void>;
  releaseAll(ownerId: string): Promise<void>;
}

export interface Mapper<T extends { id: string }> {
  readonly entityType: string;
  find(id: string): Promise<T>;
  update(entity: T): Promise<void>;
}

/** Decorates any mapper so that loading acquires the lock and saving verifies it. */
export class LockingMapper<T extends { id: string }> implements Mapper<T> {
  constructor(
    private readonly inner: Mapper<T>,
    private readonly locks: LockManager,
    private readonly session: Session,
  ) {}

  get entityType(): string {
    return this.inner.entityType;
  }

  async find(id: string): Promise<T> {
    await this.locks.acquire(this.entityType, id, this.session.id, this.session.userName); // lock before load
    return this.inner.find(id);
  }

  async update(entity: T): Promise<void> {
    await this.locks.assertHeld(this.entityType, entity.id, this.session.id);
    await this.inner.update(entity);
  }
}

/** Runs one business transaction; locks are always released at the end. */
export class BusinessTransaction {
  constructor(private readonly locks: LockManager, private readonly session: Session) {}

  async run<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } finally {
      await this.locks.releaseAll(this.session.id);
    }
  }
}
```

आशावादी पक्ष एक mapper supertype में रहता है। subclasses कॉलम वर्णित करती हैं; supertype वर्ज़न जाँच लिखता है ताकि कोई subclass उसे भूल न सके।

```typescript
// versioned-mapper.ts
import { Mapper } from "./locking.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export class ConcurrencyConflict extends Error {}

export abstract class VersionedMapper<T extends { id: string; version: number }> implements Mapper<T> {
  abstract readonly entityType: string;
  protected abstract readonly table: string;
  protected abstract columns(entity: T): Record<string, unknown>;
  protected abstract fromRow(row: Record<string, unknown>): T;

  constructor(protected readonly db: Db) {}

  async find(id: string): Promise<T> {
    const { rows } = await this.db.query<Record<string, unknown>>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    if (!rows[0]) throw new Error(`${this.entityType} ${id} not found`);
    return this.fromRow(rows[0]);
  }

  async update(entity: T): Promise<void> {
    const cols = Object.entries(this.columns(entity));
    const assignments = cols.map(([name], i) => `${name} = $${i + 1}`).join(", ");
    const n = cols.length;
    const res = await this.db.query(
      `UPDATE ${this.table} SET ${assignments}, version = version + 1 WHERE id = $${n + 1} AND version = $${n + 2}`,
      [...cols.map(([, v]) => v), entity.id, entity.version],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict(`${this.entityType} ${entity.id} was changed by someone else`);
    entity.version += 1;
  }
}

// shipment-plan-mapper.ts
import { VersionedMapper } from "./versioned-mapper.js";

export interface ShipmentPlan { id: string; version: number; carrier: string; departureDate: string; palletCount: number }

export class ShipmentPlanMapper extends VersionedMapper<ShipmentPlan> {
  readonly entityType = "shipment_plan";
  protected readonly table = "shipment_plans";

  protected columns(p: ShipmentPlan) {
    return { carrier: p.carrier, departure_date: p.departureDate, pallet_count: p.palletCount };
  }

  protected fromRow(r: Record<string, unknown>): ShipmentPlan {
    return {
      id: String(r.id),
      version: Number(r.version),
      carrier: String(r.carrier),
      departureDate: String(r.departure_date),
      palletCount: Number(r.pallet_count),
    };
  }
}
```

wiring प्रति अनुरोध एक बार होती है, और एप्लिकेशन कोड में कोई locking कॉल नहीं:

```typescript
// request-scope.ts
import { BusinessTransaction, LockingMapper, LockManager, Mapper, Session } from "./locking.js";
import { Db } from "./versioned-mapper.js";
import { ShipmentPlan, ShipmentPlanMapper } from "./shipment-plan-mapper.js";

export function createRequestScope(db: Db, locks: LockManager, session: Session) {
  const plans: Mapper<ShipmentPlan> = new LockingMapper(new ShipmentPlanMapper(db), locks, session);
  return { plans, tx: new BusinessTransaction(locks, session) };
}

// reassign-carrier.ts: the endpoint that used to skip locking
export async function reassignCarrier(
  scope: ReturnType<typeof createRequestScope>,
  planId: string,
  carrier: string,
): Promise<ShipmentPlan> {
  return scope.tx.run(async () => {
    const plan = await scope.plans.find(planId); // lock acquired here, implicitly
    plan.carrier = carrier;
    await scope.plans.update(plan); // lock verified and version checked, implicitly
    return plan;
  }); // all locks released here, even on error
}
```

नए endpoint और batch जॉब को मूल संपादन स्क्रीन जैसी ही सुरक्षा मिलती है, क्योंकि एक `ShipmentPlan` तक पहुँचने का एकमात्र तरीका एक ऐसे mapper से है जो lock करता है। अगर कोई दूसरा योजनाकार योजना रखता है, तो `find` lock manager की “locked by” त्रुटि throw करता है, और HTTP परत उसे धारक के नाम के साथ एक 409 response में बदल देती है।

## कब उपयोग करें

- आप कहीं भी ऑफ़लाइन locking उपयोग करते हैं, और एक से अधिक डेवलपर या कोड रास्ता locked डेटा को छूता है।
- आपके एप्लिकेशन में एक स्पष्ट डेटा पहुँच परत (mappers, repositories, एक ORM) है जिससे होकर सभी loads और saves गुज़रते हैं।
- locks विश्वसनीय रूप से छोड़े जाने चाहिए, exceptions और timeouts पर भी।
- आप एक फ़्रेमवर्क या प्लेटफ़ॉर्म बना रहे हैं जिस पर दूसरी टीमें बिज़नेस कोड लिखती हैं।
- एक ऑडिट या घटना ने पहले ही एक ऐसा कोड रास्ता पाया है जिसने locking को दरकिनार किया।

## कब उपयोग न करें

- locking निर्णय प्रति उपयोग मामले इतने भिन्न हैं कि एक सामान्य आवरण को हर कॉल के लिए एक फ़्लैग चाहिए होगा। क्रियाविधि साझा रखें लेकिन उसे स्पष्ट रूप से कॉल करें।
- कुछ पठन को lock नहीं करना चाहिए (रिपोर्ट, खोज परिणाम, dashboards) और आपकी डेटा पहुँच परत उन्हें संपादनों से अलग नहीं बता सकती। संपादन के लिए हर पठन को lock करना बिना कारण उपयोगकर्ताओं को रोकेगा; पहले अलग केवल-पठन mappers या क्वेरी रास्ते दें।
- कोई अकेला डेटा पहुँच रास्ता नहीं (कई जगहों में कच्चा SQL, एक ही टेबल लिखने वाली कई सर्विस)। पहले उसे ठीक करें, वरना अंतर्निहित lock सिस्टम का केवल हिस्सा कवर करेगा।
- एक डेवलपर और एक संपादन स्क्रीन वाला एक छोटा एप्लिकेशन, जहाँ एक स्पष्ट lock कॉल इन्फ़्रास्ट्रक्चर से अधिक स्पष्ट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई कोड रास्ता lock करना नहीं भूल सकता। | locking कम दृश्यमान हो जाता है, जो डेवलपरों को आश्चर्यचकित कर सकता है। |
| locks हर परिणाम पर विश्वसनीय रूप से छोड़े जाते हैं। | सामान्य आवरण ज़रूरत से अधिक lock कर सकते हैं, जैसे केवल-पठन views पर। |
| दोहराव वाला locking boilerplate हटाता है। | सारी डेटा पहुँच को फ़्रेमवर्क से होकर जाना होगा। |
| नीति एक बार परिभाषित होती है और समान रूप से लागू होती है। | “यह locked क्यों है?” debug करने का मतलब फ़्रेमवर्क समझना है। |
| नए endpoints और jobs डिफ़ॉल्ट रूप से सुरक्षित हैं। | यह तय नहीं करता कि क्या lock करना है; ख़राब lock डिज़ाइन उतनी ही निष्ठा से स्वचालित होता है। |

केंद्रीय तनाव डिफ़ॉल्ट सुरक्षा बनाम दृश्यता है। locking को अंतर्निहित बनाना मानवीय भुलक्कड़पन से आने वाले छेद बंद करता है, जो व्यवहार में सबसे आम छेद हैं। क़ीमत यह है कि locking अब उन जगहों पर होता है जिन्हें बिज़नेस कोड का पाठक नहीं देख सकता, इसलिए एक रिपोर्ट के लिए एक loop में `find` कॉल करने वाला डेवलपर यह पाकर आश्चर्यचकित हो सकता है कि वह दो सौ locks रखता है। अच्छे कार्यान्वयन क्रियाविधि को अंतर्निहित और नीति को स्पष्ट रखते हैं: lock योग्य टाइप घोषित हैं, केवल-पठन रास्ते स्पष्ट रूप से अलग हैं, और lock exceptions डेटा पहुँच इंटरफ़ेस पर प्रलेखित हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संपादन के लिए लोड करना देखने के लिए लोड करने से अलग करें।** `findForEdit` (locking) और `findForView` (बिना locking), या अलग mappers दें, ताकि रिपोर्ट locks न लें।
- **हमेशा `finally` में छोड़ें।** बिज़नेस ट्रांज़ैक्शन आवरण सही जगह है, काफ़ी हद तक जैसे [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/) इन-प्रोसेस locks को दायरे से बाहर निकलने से जोड़ता है। session समाप्ति और logout पर भी छोड़ें।
- **हर बार लोड से पहले lock करें।** एक decorator जो पहले सौंपता है और बाद में lock करता है, उस race को फिर से लाता है जिसे रोकने के लिए pessimistic locking मौजूद है।
- **समूह locks भी अंतर्निहित रूप से लागू करें।** एक [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/) के साथ, locking mapper को किसी भी सदस्य को उसके root तक हल करना और root को lock करना चाहिए, ताकि कॉलरों को कभी समूह सीमाएँ न जाननी पड़ें।
- **Interceptors काम करते हैं।** मेथड interception वाले फ़्रेमवर्क में, repository मेथड के चारों ओर एक [इंटरसेप्टर](../इंटरसेप्टर/) या [aspect-oriented programming](https://en.wikipedia.org/wiki/Aspect-oriented_programming) advice lock लागू कर सकते हैं। नियम इतना सरल रखें कि लोग उसका अनुमान लगा सकें।
- **प्रति टाइप रणनीति चुनें।** entity टाइप को आशावादी, pessimistic, या बिना locking से मैप करने वाली एक registry नीति को एक जगह रखती है, [स्ट्रैटेजाइज़्ड लॉकिंग](../स्ट्रैटेजाइज़्ड-लॉकिंग/) के विचार के क़रीब।
- **दरकिनार को टेस्ट करें।** एक टेस्ट लिखें जो एक entity को संपादन के लिए लोड किए बिना सामान्य एप्लिकेशन रास्ते से अपडेट करने की कोशिश करे, और assert करें कि वह विफल होता है।

## ज्ञात उपयोग

- Jakarta Persistence (JPA) और Hibernate: एक `@Version` विशेषता घोषित करना प्रदाता से बिना एप्लिकेशन कोड के हर update और delete में वर्ज़न जाँचें जुड़वाता है।
- Entity Framework Core: concurrency tokens के रूप में कॉन्फ़िगर की गई properties `SaveChanges` में स्वचालित रूप से जाँची जाती हैं।
- Ruby on Rails: एक `lock_version` कॉलम जोड़ना उस model के हर save के लिए आशावादी locking सक्षम करता है।
- Hibernate और JPA एक क्वेरी या `find` को एक pessimistic lock मोड माँगने भी देते हैं, जिसे प्रदाता `SELECT ... FOR UPDATE` में बदलता है (एक ऑफ़लाइन के बजाय एक सिस्टम-ट्रांज़ैक्शन lock)।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): वर्ज़न-जाँच क्रियाविधि जिसे Implicit Lock सबसे अधिक स्वचालित करता है।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): lock-manager क्रियाविधि जिसे Implicit Lock mappers के चारों ओर लपेटता है।
- [कोर्स-ग्रेन्ड लॉक](../कोर्स-ग्रेन्ड-लॉक/): समूह locks अंतर्निहित रूप से लागू होने पर सही करना सबसे आसान है।
- [लेयर सुपरटाइप](../लेयर-सुपरटाइप/): एक आम आधार क्लास जहाँ वर्ज़न जाँचें एक बार लिखी जाती हैं।
- [डेटा मैपर](../डेटा-मैपर/): डेटा पहुँच परत जिसे एक locking decorator लपेटता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): commit पर अंतर्निहित वर्ज़न जाँचें चलाता है और बिज़नेस ट्रांज़ैक्शन सीमा चिह्नित करता है।
- [डेकोरेटर](../डेकोरेटर/): एक locking mapper के पीछे का संरचनात्मक पैटर्न।
- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): इन-प्रोसेस समकक्ष जो एक दायरा समाप्त होने पर छोड़ने की गारंटी देता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 16, “Offline Concurrency Patterns”, जहाँ David Rice Implicit Lock का वर्णन करते हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Implicit Lock”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/implicitLock.html>
- Jakarta EE, “Jakarta Persistence 3.1” विनिर्देश, वर्ज़न विशेषताएँ और lock modes कवर करते हुए। <https://jakarta.ee/specifications/persistence/3.1/>
- Hibernate ORM User Guide, “Locking”। <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, “Handling Concurrency Conflicts”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API, “ActiveRecord::Locking::Optimistic”। <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator परिभाषित करती है, एक locking mapper की संरचना।
- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Scoped Locking और Strategized Locking का वर्णन करती है।
- Wikipedia, “Optimistic concurrency control”। <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>

---
title: रो डेटा गेटवे
slug: रो-डेटा-गेटवे
category: enterprise-application
kind: pattern
summary: हर डेटाबेस पंक्ति को एक ऑब्जेक्ट के रूप में प्रस्तुत करें जिसके फ़ील्ड कॉलम को प्रतिबिंबित करते हैं और जो ख़ुद को insert, update और delete करना जानता है, एक अलग क्लास पर finders के साथ।
aliases:
  - रो डेटा गेटवे
  - पंक्ति डेटा गेटवे
  - Row Data Gateway
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - टेबल-डेटा-गेटवे
  - एक्टिव-रिकॉर्ड
  - डेटा-मैपर
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - आइडेंटिटी-मैप
  - गेटवे
  - डोमेन-मॉडल
---
# रो डेटा गेटवे

## सारांश

एक row data gateway एक ऑब्जेक्ट है जो एक डेटाबेस टेबल की ठीक एक [row](https://en.wikipedia.org/wiki/Row_%28database%29) का प्रतिनिधित्व करता है। इसके फ़ील्ड पंक्ति के कॉलम को प्रतिबिंबित करते हैं, और इसमें ख़ुद को `insert`, `update`, और `delete` करने की मेथड हैं। पंक्तियाँ खोजना एक अलग finder क्लास का काम है जो गेटवे ऑब्जेक्ट लौटाती है। गेटवे में कोई बिज़नेस लॉजिक नहीं: यह एक रिकॉर्ड पर एक टाइप्ड, ऑब्जेक्ट-आकार का हैंडल है, ताकि इसके ऊपर का कोड `row["email"]` के बजाय `member.email` के साथ काम कर सके और कभी SQL न लिखे।

## उद्देश्य

हर रिकॉर्ड को एक ऑब्जेक्ट इंटरफ़ेस दें जो SQL और कॉलम मैपिंग छिपाता है, ताकि प्रक्रियात्मक कोड अलग-अलग पंक्तियों को स्वाभाविक रूप से लोड, संशोधित और सहेज सके, जबकि डेटा एक्सेस को बिज़नेस लॉजिक से अलग रखे।

## समस्या

आप जिमों की एक श्रृंखला के लिए एक सदस्यता सिस्टम बनाए रख रहे हैं, [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) के रूप में लिखा। अधिकांश ऑपरेशन एक समय में एक रिकॉर्ड पर काम करते हैं: एक सदस्यता फ़्रीज़ करना, एक सदस्य का होम क्लब बदलना, एक अनुबंध नवीनीकृत करना, एक ईमेल पता अपडेट करना। हर स्क्रिप्ट इनलाइन SQL से एक पंक्ति लाती है, एक untyped परिणाम में फ़ील्ड को कुरेदती है, और उन कॉलम को सूचीबद्ध करते हुए एक `UPDATE` कथन लिखती है जिन्हें शामिल करना उसे याद रहा।

लागत छोटे, परेशान करने वाले बग में दिखती है। एक स्क्रिप्ट `home_club_id` अपडेट करती है लेकिन उसका `UPDATE` चुपचाप `frozen_until` रीसेट कर देता है क्योंकि वह एक पुराने पठन से हर कॉलम फिर से लिखता है। दूसरी `row.homeClubId` पढ़ती है जबकि ड्राइवर `home_club_id` लौटाता है, और मान तब तक `undefined` है जब तक एक ग्राहक शिकायत न करे। हर स्क्रिप्ट वही कॉलम सूचियाँ दोहराती है। एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) SQL को केंद्रीकृत करेगा, लेकिन स्क्रिप्ट “इस सदस्य” के संदर्भ में सोचती हैं, और `updateMember(id, fields)` को फ़ील्ड का एक थैला भेजना उस SQL से बहुत बेहतर नहीं लगता जिसे उसने बदला।

आप हर रिकॉर्ड के लिए एक ऑब्जेक्ट चाहते हैं जिसे आप लोड, बदल और सहेज सकें, एक पूरे [डोमेन मॉडल](../डोमेन-मॉडल/) की प्रतिबद्धता के बिना।

## संदर्भ और प्रभावी कारक

- **ऑपरेशन हर-रिकॉर्ड हैं।** अधिकांश लॉजिक एक पंक्ति लोड करता है, कुछ फ़ील्ड बदलता है, और उसे सहेजता है।
- **टाइपिंग और नामकरण मायने रखते हैं।** कोड को अच्छे नाम वाले, टाइप्ड फ़ील्ड देखने चाहिए, कॉलम अनुवाद एक बार किया गया।
- **SQL अलग होना चाहिए।** स्क्रिप्ट को `INSERT` और `UPDATE` कथन नहीं बनाने चाहिए।
- **बिज़नेस लॉजिक डेटा एक्सेस से बाहर रहना चाहिए।** persistence ऑब्जेक्ट में नियम मिलाना उसे टेस्ट करना और किसी भी पक्ष को बदलना कठिन बनाता है।
- **स्कीमा आकार तय करता है।** ऑब्जेक्ट टेबल को एक-से-एक प्रतिबिंबित करता है; मैप करने के लिए कोई अलग डोमेन संरचना नहीं।
- **दोहरी लोडिंग एक जोखिम है।** एक ही रिक्वेस्ट में एक ही पंक्ति के दो गेटवे एक-दूसरे के बदलाव अधिलेखित कर सकते हैं।

## समाधान

हर टेबल के लिए एक गेटवे क्लास बनाएँ जिसके इंस्टेंस हर एक एक पंक्ति का प्रतिनिधित्व करते हैं। हर इंस्टेंस में हर कॉलम के लिए एक फ़ील्ड है, पहले से एप्लिकेशन टाइप (तिथियाँ, संख्याएँ, booleans) में बदला हुआ, साथ में `insert()`, `update()`, और `delete()`। पंक्तियाँ खोजने वाली क्वेरी को `findById` और `findByClub` जैसी मेथड वाली एक अलग finder क्लास में रखें, हर एक गेटवे इंस्टेंस लौटाती है। बिज़नेस नियम कॉलरों में रहते हैं: transaction scripts या एक पतली [सर्विस लेयर](../सर्विस-लेयर/)।

प्रतिभागी ये हैं:

- **Row data gateway**: `MembershipGateway`, हर पंक्ति के लिए एक इंस्टेंस, कॉलम मान रखता है और ख़ुद को persist करता है।
- **Finder**: `MembershipFinder`, स्टेटलेस, `SELECT` कथन रखता है और परिणाम पंक्तियों से गेटवे बनाता है।
- **डेटाबेस कनेक्शन**: इंजेक्ट किया गया ताकि कॉलर ट्रांज़ैक्शन नियंत्रित करें।
- **कॉलर**: transaction scripts जो गेटवे लोड करती हैं, नियम लागू करती हैं, और `update()` कॉल करती हैं।

Fowler finders को गेटवे से अलग करते हैं ताकि finders को टेस्ट में इन-मेमोरी संस्करणों से बदला जा सके, और क्योंकि गेटवे क्लास पर स्थैतिक finder मेथड प्रतिस्थापन को अटपटा बनाती हैं।

यह निकट पड़ोसियों से कैसे भिन्न है:

- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): हर टेबल के लिए एक ऑब्जेक्ट, सादा डेटा लौटाता है; row data gateway आपको हर पंक्ति के लिए एक ऑब्जेक्ट देता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): यह भी हर पंक्ति के लिए एक ऑब्जेक्ट, लेकिन उस पर बिज़नेस लॉजिक के साथ। जिस क्षण आप `MembershipGateway` में `canFreeze()` जोड़ते हैं, यह एक active record बन जाता है।
- [डेटा मैपर](../डेटा-मैपर/): स्वतंत्र डोमेन ऑब्जेक्ट और डेटाबेस के बीच डेटा ले जाता है; एक row data gateway स्वयं डेटाबेस का आकार है।

## संरचना

```mermaid
classDiagram
    class MembershipFinder {
      +findById(id) MembershipGateway
      +findByMember(memberId) MembershipGateway[]
    }
    class MembershipGateway {
      +id
      +memberId
      +homeClubId
      +plan
      +status
      +frozenUntil
      +insert()
      +update()
      +delete()
    }
    class FreezeMembershipScript
    FreezeMembershipScript --> MembershipFinder : finds
    FreezeMembershipScript --> MembershipGateway : changes, saves
    MembershipFinder ..> MembershipGateway : creates
    MembershipGateway --> Database
    MembershipFinder --> Database
```

स्क्रिप्ट finder से एक गेटवे माँगती है, स्क्रिप्ट के अपने बिज़नेस नियमों के अनुसार उसके फ़ील्ड पढ़ती और बदलती है, और `update()` कॉल करती है। केवल finder और गेटवे टेबल और कॉलम नाम जानते हैं।

## उदाहरण

```typescript
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

type MembershipStatus = "active" | "frozen" | "canceled";

interface MembershipRecord {
  id: string;
  member_id: string;
  home_club_id: string;
  plan: string;
  status: MembershipStatus;
  frozen_until: Date | null;
  version: number;
}

export class StaleRowError extends Error {}

export class MembershipGateway {
  id: string;
  memberId: string;
  homeClubId: string;
  plan: string;
  status: MembershipStatus;
  frozenUntil: Date | null;
  private version: number;

  constructor(private readonly db: SqlClient, record: MembershipRecord) {
    this.id = record.id;
    this.memberId = record.member_id;
    this.homeClubId = record.home_club_id;
    this.plan = record.plan;
    this.status = record.status;
    this.frozenUntil = record.frozen_until;
    this.version = record.version;
  }

  async insert(): Promise<void> {
    await this.db.query(
      `INSERT INTO memberships (id, member_id, home_club_id, plan, status, frozen_until, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [this.id, this.memberId, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
  }

  /** Optimistic check: fails if someone else saved this row since we loaded it. */
  async update(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE memberships
          SET home_club_id = $2, plan = $3, status = $4, frozen_until = $5, version = version + 1
        WHERE id = $1 AND version = $6`,
      [this.id, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
    if (rowCount !== 1) throw new StaleRowError(`Membership ${this.id} was changed by someone else`);
    this.version++;
  }

  async delete(): Promise<void> {
    await this.db.query("DELETE FROM memberships WHERE id = $1", [this.id]);
  }
}

const SELECT = "SELECT id, member_id, home_club_id, plan, status, frozen_until, version FROM memberships";

export class MembershipFinder {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<MembershipGateway | null> {
    const { rows } = await this.db.query<MembershipRecord>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? new MembershipGateway(this.db, rows[0]) : null;
  }

  async findActiveByClub(clubId: string): Promise<MembershipGateway[]> {
    const { rows } = await this.db.query<MembershipRecord>(
      `${SELECT} WHERE home_club_id = $1 AND status = 'active' ORDER BY id`,
      [clubId],
    );
    return rows.map((r) => new MembershipGateway(this.db, r));
  }
}
```

बिज़नेस नियम उन transaction scripts में रहते हैं जो गेटवे का उपयोग करती हैं:

```typescript
export class RuleViolation extends Error {}

const MAX_FREEZE_DAYS = 90;

export async function freezeMembership(
  finder: MembershipFinder,
  membershipId: string,
  until: Date,
  today = new Date(),
): Promise<void> {
  const membership = await finder.findById(membershipId);
  if (!membership) throw new RuleViolation("Membership not found");
  if (membership.status !== "active") throw new RuleViolation(`Cannot freeze a ${membership.status} membership`);

  const days = Math.ceil((until.getTime() - today.getTime()) / 86_400_000);
  if (days < 7 || days > MAX_FREEZE_DAYS) throw new RuleViolation("Freeze must last 7 to 90 days");

  membership.status = "frozen";
  membership.frozenUntil = until;
  await membership.update(); // only this row, only these columns, with a version check
}

export async function closeClub(finder: MembershipFinder, closingClubId: string, newClubId: string): Promise<number> {
  const memberships = await finder.findActiveByClub(closingClubId);
  for (const membership of memberships) {
    membership.homeClubId = newClubId;
    await membership.update();
  }
  return memberships.length;
}
```

स्क्रिप्ट अब बिज़नेस प्रक्रिया की तरह पढ़ी जाती हैं: सदस्यता खोजो, नियम जाँचो, दो फ़ील्ड बदलो, सहेजो। गेटवे कॉलम नाम, टाइप रूपांतरण, और वर्ज़न जाँच संभालता है जो पहले वर्णित lost-update बग को रोकती है। अगर आप बाद में `freezeMembership` के नियमों को गेटवे पर ही ले जाते हैं, तो आप इसे एक [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) में बदल देंगे, जो एक वैध अगला क़दम है जब लॉजिक सरल और हर-पंक्ति हो।

## कब उपयोग करें

- आपका बिज़नेस लॉजिक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) के रूप में लिखा है और ज़्यादातर एक समय में एक रिकॉर्ड पर काम करता है।
- आप टाइप्ड, नामित फ़ील्ड और हर टेबल के लिए कॉलम मैपिंग और SQL की एक अकेली जगह चाहते हैं, हर-रिकॉर्ड-एक-ऑब्जेक्ट के अनुभव के साथ।
- आप बिज़नेस नियमों को persistence कोड से बाहर रखना चाहते हैं (वरना [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) सरल है)।
- डेटाबेस स्कीमा इसके लिए अच्छा फ़िट है कि कोड डेटा के बारे में कैसे सोचता है, इसलिए उसे प्रतिबिंबित करना बोझ नहीं।
- आप स्कीमा से डेटा एक्सेस कोड जनरेट कर रहे हैं और एक अनुमानित, यांत्रिक आकार चाहते हैं।

## कब उपयोग न करें

- आपका कोड पंक्तियों के समूहों पर काम करता है (कुल, आवंटन, बैच अपडेट); रिकॉर्ड सेट लौटाने वाला एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) बेहतर फ़िट है।
- आपके पास एक [डोमेन मॉडल](../डोमेन-मॉडल/) है जिसकी संरचना टेबल से अलग है। एक [डेटा मैपर](../डेटा-मैपर/) उपयोग करें; एक डोमेन मॉडल के नीचे row gateways उपयोग करने का मतलब हाथ से एक दूसरी मैपिंग परत लिखना है।
- हर रिकॉर्ड का लॉजिक सरल है और आप उसे persistence ऑब्जेक्ट पर रखकर ख़ुश हैं; [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) एक क्लास हटा देता है।
- प्रदर्शन-संवेदनशील थोक ऑपरेशन केवल हज़ारों एकल-पंक्ति अपडेट जारी करने के लिए हज़ारों ऑब्जेक्ट लोड करेंगे; इसके बजाय एक set-आधारित `UPDATE` लिखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टाइप्ड, नामित फ़ील्ड के साथ हर-रिकॉर्ड-एक-ऑब्जेक्ट इंटरफ़ेस | स्कीमा को प्रतिबिंबित करता है, इसलिए स्कीमा बदलाव कॉलरों तक फैलते हैं |
| हर टेबल के लिए SQL और कॉलम मैपिंग अलग | एक कॉलम चाहिए तब भी पूरी पंक्तियाँ लोड करता है |
| बिज़नेस लॉजिक को persistence से अलग रखता है | बनाए रखने के लिए हर टेबल के लिए दो क्लास (गेटवे और finder) |
| डेटाबेस मेटाडेटा से जनरेट करना आसान | थोक काम के लिए हर-पंक्ति सहेजना अक्षम है |
| आशावादी वर्ज़न जाँच के लिए स्वाभाविक जगह | एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) के बिना, एक ही पंक्ति दो बार लोड और असंगत रूप से अपडेट हो सकती है |

केंद्रीय तनाव ऑब्जेक्ट सुविधा और डेटाबेस आकार के बीच है। एक row data gateway प्रक्रियात्मक कोड को ऑब्जेक्ट का आराम देता है बिना यह दिखावा किए कि वे ऑब्जेक्ट एक डोमेन मॉडल हैं। यह स्क्रिप्ट-आधारित कोडबेस में इसकी ताक़त है और बाकी हर जगह इसकी कमज़ोरी: जिस क्षण आप ऑब्जेक्ट पर व्यवहार चाहते हैं, आप Active Record की ओर बहते हैं, और जिस क्षण आप चाहते हैं कि ऑब्जेक्ट का आकार टेबल से अलग हो, आपको एक Data Mapper चाहिए। इसे एक ऐसे स्कीमा के विरुद्ध एक-समय-में-एक-रिकॉर्ड स्क्रिप्ट के लिए सही टूल मानें जिसे प्रतिबिंबित करके आप ख़ुश हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **finders को अलग रखें।** एक अलग finder क्लास (या मॉड्यूल) को गेटवे पर स्थैतिक मेथड की तुलना में एक इन-मेमोरी नकली से बदलना आसान है।
- **सीमा पर टाइप बदलें।** तिथियाँ, दशमलव, enumerations, और booleans गेटवे बनने और सहेजे जाने पर बदले जाने चाहिए, कॉलरों में कभी नहीं।
- **आशावादी लॉकिंग उपयोग करें।** `update()` में जाँचा गया एक वर्ज़न कॉलम, जैसा उदाहरण में, lost updates रोकता है; [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) देखें।
- **एक identity map पर विचार करें।** अगर एक रिक्वेस्ट एक ही पंक्ति दो रास्तों से लोड कर सकती है, तो finder में एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) सुनिश्चित करता है कि दोनों रास्तों को एक ही गेटवे इंस्टेंस मिले।
- **अगर मायने रखे तो केवल वही अपडेट करें जो बदला।** dirty फ़ील्ड ट्रैक करना और केवल उन्हें अपडेट करना चौड़ी टेबल पर लेखन टकराव घटाता है।
- **उन्हें जनरेट करें।** row gateways यांत्रिक हैं, जो उन्हें स्कीमा से कोड जनरेशन के लिए एक अच्छा उम्मीदवार बनाता है।
- **लॉजिक जोड़ने का विरोध करें।** अगर आपको रिकॉर्ड पर व्यवहार चाहिए, तो नियमों को जमा होने देने के बजाय सचेत रूप से Active Record पर जाने का निर्णय लें।

## ज्ञात उपयोग

- Fowler की PoEAA एक person टेबल उदाहरण के साथ पैटर्न प्रस्तुत करती है और इसे Transaction Script के साथ सुझाती है।
- Java, .NET, और PHP के लिए कई कोड जनरेटर ने हर टेबल के लिए एक क्लास बनाई है जिसमें हर कॉलम के लिए फ़ील्ड और save और delete मेथड हैं, अलग finder या “peer” क्लास के साथ उपयोग की गई। PHP Propel लाइब्रेरी के शुरुआती संस्करणों ने इस तरह का ऑब्जेक्ट-और-peer विभाजन उपयोग किया।
- Zend Framework 1 ने `Zend_Db_Table_Row` को एक row gateway के रूप में, `Zend_Db_Table` को एक table gateway के रूप में जोड़कर, शिप किया।

## संबंधित पैटर्न

- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): हर पंक्ति के बजाय हर टेबल के लिए एक ऑब्जेक्ट; set-आधारित काम के लिए बेहतर।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): बिज़नेस लॉजिक जोड़ा गया एक row data gateway।
- [डेटा मैपर](../डेटा-मैपर/): सही विकल्प जब डोमेन ऑब्जेक्ट टेबल आकार से भिन्न हों।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): सामान्य कॉलर, बिज़नेस नियम रखते हुए।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): एक सत्र के भीतर हर पंक्ति के लिए एक गेटवे इंस्टेंस सुनिश्चित करता है।
- [गेटवे](../गेटवे/): एक बाहरी संसाधन को लपेटने का सामान्य पैटर्न।
- [डोमेन मॉडल](../डोमेन-मॉडल/): जब row gateways पर्याप्त न रहें।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 10, “Data Source Architectural Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Row Data Gateway”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/rowDataGateway.html>
- Martin Fowler, “Active Record”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, “Gateway”, martinfowler.com, 2021। <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003। Data Access Object और Transfer Object पैटर्न।
- Wikipedia, “Row data gateway”। <https://en.wikipedia.org/wiki/Row_data_gateway>
- Wikipedia, “Optimistic concurrency control”। <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
